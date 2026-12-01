begin;

-- A completed delivery can be physically received into a kiosk warehouse.
-- Keep the lot linked to its delivery and posted sales-line snapshot, but do
-- not classify it as a return or create additional sales/receivable entries.
alter table public.kiosk_return_lots
 add column origin_kind text not null default 'return' check(origin_kind in ('return','delivery')),
 add column delivery_item_id uuid references public.delivery_items(id);

drop index public.kiosk_return_legacy_source_active_idx;
create unique index kiosk_return_legacy_source_active_idx on public.kiosk_return_lots(source_line_id)
 where origin_kind='return' and status<>'reversed' and order_return_support_line_id is null;
create unique index kiosk_delivery_receipt_item_active_idx on public.kiosk_return_lots(delivery_item_id)
 where origin_kind='delivery' and delivery_item_id is not null and status<>'reversed';
alter table public.kiosk_return_lots add constraint kiosk_lot_delivery_origin_check check(
 (origin_kind='return' and delivery_item_id is null) or
 (origin_kind='delivery' and delivery_item_id is not null and order_return_support_line_id is null)
);

create function public.receive_kiosk_order_delivery(p_delivery uuid,p_date date,p_warehouse uuid,p_lines jsonb,p_note text,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb; delivery public.deliveries; item jsonb; item_id uuid; qty numeric; line_id uuid; doc_id uuid; created_ids jsonb='[]'; lot_id uuid;
begin
 if not private.can('kiosk','view') or not private.can('kiosk','approve') or not private.can('orders','view') or not private.can('deliveries','view') or not private.can('products','view') then raise exception 'FORBIDDEN';end if;
 if p_delivery is null or p_date is null or not isfinite(p_date) or p_warehouse is null or p_key is null or jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) not between 1 and 100 or length(trim(coalesce(p_note,''))) not between 5 and 2000 then raise exception 'INVALID_KIOSK_DELIVERY_RECEIPT';end if;
 if not exists(select 1 from public.warehouses where id=p_warehouse and active and kind='kiosk') then raise exception 'KIOSK_WAREHOUSE_REQUIRED';end if;
 if exists(select 1 from jsonb_array_elements(p_lines) x group by x->>'delivery_item_id' having count(*)>1) then raise exception 'DUPLICATE_DELIVERY_ITEM';end if;
 cached=private.begin_request(p_key,'kiosk:receive-order-delivery',jsonb_build_object('delivery',p_delivery,'date',p_date,'warehouse',p_warehouse,'lines',p_lines,'note',p_note));if cached is not null then return cached;end if;
 perform private.assert_open(p_date);
 select * into strict delivery from public.deliveries where id=p_delivery for update;
 if delivery.status<>'posted' or delivery.order_id is null or p_date<delivery.delivery_date then raise exception 'ORDER_DELIVERY_REQUIRED';end if;
 select id into strict doc_id from public.sales_documents where delivery_id=p_delivery and status='posted' for update;
 perform pg_advisory_xact_lock(hashtextextended('kiosk-delivery:'||p_delivery::text,0));
 for item in select value from jsonb_array_elements(p_lines) order by value->>'delivery_item_id' loop
  if coalesce(item->>'delivery_item_id','') !~ '^[0-9a-fA-F-]{36}$' or coalesce(item->>'quantity','') !~ '^(0|[1-9][0-9]{0,11})(\.[0-9]{1,6})?$' then raise exception 'INVALID_KIOSK_DELIVERY_LINE';end if;
  item_id=(item->>'delivery_item_id')::uuid;qty=(item->>'quantity')::numeric;
  if qty<=0 then raise exception 'INVALID_KIOSK_DELIVERY_LINE';end if;
  select di.product_id into strict line_id from public.delivery_items di where di.id=item_id and di.delivery_id=p_delivery and qty<=di.quantity for update;
  if exists(select 1 from public.kiosk_return_lots where delivery_item_id=item_id and status<>'reversed') then raise exception 'KIOSK_DELIVERY_ALREADY_RECEIVED';end if;
  select sl.id into strict line_id from public.sales_lines sl where sl.document_id=doc_id and sl.product_id=(select product_id from public.delivery_items where id=item_id) for update;
  insert into public.kiosk_return_lots(source_line_id,source_line_version,source_document_version,product_id,store_id,quantity,approved_on,received_on,warehouse_id,status,note,origin_kind,delivery_item_id)
   select sl.id,sl.version,sd.version,sl.product_id,sd.store_id,qty,delivery.delivery_date,p_date,p_warehouse,'received',trim(p_note),'delivery',item_id
   from public.sales_lines sl join public.sales_documents sd on sd.id=sl.document_id where sl.id=line_id returning id into lot_id;
  created_ids=created_ids||jsonb_build_array(lot_id);
 end loop;
 return private.finish_request(p_key,jsonb_build_object('status','received','delivery_id',p_delivery,'lot_ids',created_ids));
end $$;
revoke all on function public.receive_kiosk_order_delivery(uuid,date,uuid,jsonb,text,uuid) from public,anon;
grant execute on function public.receive_kiosk_order_delivery(uuid,date,uuid,jsonb,text,uuid) to authenticated;

create function public.kiosk_sale_offer(p_store uuid,p_product uuid,p_date date,p_quantity numeric)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare unit_price bigint; rate numeric; payable numeric;
begin
 if not private.can('kiosk','view') or not private.can('stores','view') or not private.can('products','view') or p_store is null or p_product is null or p_date is null or p_quantity is null or p_quantity<=0 or p_quantity='NaN'::numeric then raise exception 'INVALID_KIOSK_SALE_OFFER';end if;
 select offer.price_vnd into unit_price from private.commercial_offer(p_store,p_product,p_date) offer;
 if unit_price is null then raise exception 'KIOSK_PRICE_REQUIRED';end if;
 rate=private.store_order_discount_rate(p_store,p_product,p_date,p_quantity);
 payable=round(p_quantity*unit_price*(1-rate));
 return jsonb_build_object('price_vnd',unit_price::text,'discount_rate',rate::text,'quantity',p_quantity::text,'payable_vnd',payable::bigint::text);
end $$;
revoke all on function public.kiosk_sale_offer(uuid,uuid,date,numeric) from public,anon;
grant execute on function public.kiosk_sale_offer(uuid,uuid,date,numeric) to authenticated;

-- Make posted order deliveries available for explicit kiosk receipt in the
-- existing report window. Each line is receivable once, by actual quantity.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.kiosk_report(date,date,integer,integer)'::regprocedure) into definition;
 old_fragment='declare sources jsonb; inventory jsonb; history jsonb=''[]''; issue_history jsonb=''[]'';';
 new_fragment=old_fragment||' delivery_sources jsonb=''[]'';';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_DELIVERY_REPORT_DECLARATION_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 old_fragment=' if private.can(''audit'',''view'') then';
 new_fragment=$add$ select coalesce(jsonb_agg(to_jsonb(page)),'[]') into delivery_sources from (
  select d.id delivery_id,d.delivery_date,s.name store,
   jsonb_agg(jsonb_build_object('delivery_item_id',di.id,'product_id',di.product_id,'product',p.name,'delivered',di.quantity::text) order by di.id) items
  from public.deliveries d join public.sales_documents sd on sd.delivery_id=d.id and sd.status='posted'
  join public.stores s on s.id=sd.store_id join public.delivery_items di on di.delivery_id=d.id join public.products p on p.id=di.product_id
   and not exists(select 1 from public.kiosk_return_lots r where r.delivery_item_id=di.id and r.status<>'reversed')
  where d.status='posted' and d.order_id is not null and d.delivery_date between p_from and p_to
   and exists(select 1 from public.delivery_items x where x.delivery_id=d.id and not exists(select 1 from public.kiosk_return_lots r where r.delivery_item_id=x.id and r.status<>'reversed'))
  group by d.id,d.delivery_date,s.name order by d.delivery_date desc,d.id limit 50
 ) page;
 if private.can('audit','view') then$add$;
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_DELIVERY_REPORT_INSERT_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 old_fragment='''sources'',sources,''inventory'',inventory,''sales'',history,''issues'',issue_history,''valuation'',valuation,''checked_at'',now())';
 new_fragment='''sources'',sources,''inventory'',inventory,''sales'',history,''issues'',issue_history,''delivery_sources'',delivery_sources,''valuation'',valuation,''checked_at'',now())';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_DELIVERY_REPORT_RESULT_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);
end $patch$;

-- Expose the lot origin and let an admin reverse an unused delivery receipt
-- through the existing audited receive-reversal action.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.kiosk_report(date,date,integer,integer)'::regprocedure) into definition;
 old_fragment='select r.id,r.version,r.received_on,s.name store,p.name product,w.name warehouse,r.quantity::text received,';
 new_fragment='select r.id,r.version,r.received_on,r.origin_kind,r.product_id,s.name store,p.name product,w.name warehouse,r.quantity::text received,';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_DELIVERY_INVENTORY_ORIGIN_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);

 select pg_get_functiondef('public.kiosk_action(text,uuid,bigint,date,jsonb,uuid)'::regprocedure) into definition;
 old_fragment='update public.kiosk_return_lots set status=''approved'',received_on=null,warehouse_id=null,note=reason_text where id=lot.id;';
 new_fragment='if lot.origin_kind=''delivery'' then update public.kiosk_return_lots set status=''reversed'',received_on=null,warehouse_id=null,note=reason_text where id=lot.id; else update public.kiosk_return_lots set status=''approved'',received_on=null,warehouse_id=null,note=reason_text where id=lot.id; end if;';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_DELIVERY_RECEIPT_REVERSAL_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);
end $patch$;

-- Delivery-origin lots have a source sales-line with returned=0; permit them
-- to be sold from kiosk stock while retaining the legacy return guard.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.kiosk_action(text,uuid,bigint,date,jsonb,uuid)'::regprocedure) into definition;
 old_fragment='if document.status<>''posted'' or (source.returned<=0 and not exists(select 1 from public.kiosk_return_lots kr join public.order_return_support_lines rl on rl.id=kr.order_return_support_line_id join public.order_return_supports rs on rs.id=rl.support_id where kr.id=case when p_action=''undo_sale'' then (select lot_id from public.kiosk_sales where id=p_id) else p_id end and rs.status=''posted'' and rs.disposition=''returned'')) then raise exception ''KIOSK_SOURCE_UNAVAILABLE'';end if;';
 new_fragment='if document.status<>''posted'' or (source.returned<=0 and not exists(select 1 from public.kiosk_return_lots kr join public.order_return_support_lines rl on rl.id=kr.order_return_support_line_id join public.order_return_supports rs on rs.id=rl.support_id where kr.id=case when p_action=''undo_sale'' then (select lot_id from public.kiosk_sales where id=p_id) else p_id end and rs.status=''posted'' and rs.disposition=''returned'') and not exists(select 1 from public.kiosk_return_lots r where r.source_line_id=source.id and r.origin_kind=''delivery'' and r.status=''received'')) then raise exception ''KIOSK_SOURCE_UNAVAILABLE'';end if;';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_DELIVERY_SALE_GUARD_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);
end $patch$;

-- Kiosk sales use the selected destination store's configured price and
-- discount, with an invoice for the sold quantity only.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.kiosk_action(text,uuid,bigint,date,jsonb,uuid)'::regprocedure) into definition;
 old_fragment='source_id uuid; new_lot_id uuid; warehouse uuid; destination uuid; quantity numeric; used numeric; price bigint; cash bigint; bank bigint; revenue bigint;';
 new_fragment='source_id uuid; new_lot_id uuid; warehouse uuid; destination uuid; quantity numeric; used numeric; price bigint; discount numeric; cash bigint; bank bigint; revenue bigint;';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SALE_DISCOUNT_DECLARATION_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 old_fragment='coalesce(p_input->>''quantity'','''') !~ ''^[0-9]{1,14}([.][0-9]{1,6})?$'' or coalesce(p_input->>''price_vnd'','''') !~ ''^[0-9]{1,15}$'' or coalesce(p_input->>''cash_vnd'','''') !~ ''^[0-9]{1,15}$''';
 new_fragment='coalesce(p_input->>''quantity'','''') !~ ''^[0-9]{1,14}([.][0-9]{1,6})?$'' or coalesce(p_input->>''cash_vnd'','''') !~ ''^[0-9]{1,15}$''';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SALE_PRICE_INPUT_GUARD_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 old_fragment='quantity=(p_input->>''quantity'')::numeric;price=(p_input->>''price_vnd'')::bigint;cash=(p_input->>''cash_vnd'')::bigint;';
 new_fragment='quantity=(p_input->>''quantity'')::numeric;cash=(p_input->>''cash_vnd'')::bigint;';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SALE_PRICE_PARSE_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 old_fragment='if round(quantity*price)>9223372036854775807 then raise exception ''INVALID_KIOSK_SALE'';end if;';
 new_fragment='select offer.price_vnd,private.store_order_discount_rate(destination,lot.product_id,p_date,quantity) into price,discount from private.commercial_offer(destination,lot.product_id,p_date) offer; if price is null then raise exception ''KIOSK_PRICE_REQUIRED'';end if; if round(quantity*price*(1-discount))>9223372036854775807 then raise exception ''INVALID_KIOSK_SALE'';end if;';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SALE_REVENUE_FORMULA_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 old_fragment='revenue=round(quantity*price)::bigint;';
 new_fragment='revenue=round(quantity*price*(1-discount))::bigint;';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SALE_REVENUE_VALUE_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 old_fragment='values(document_id,lot.product_id,quantity,quantity,0,0,price,0,revenue);';
 new_fragment='values(document_id,lot.product_id,quantity,quantity,0,0,price,discount,revenue);';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SALE_INVOICE_DISCOUNT_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 old_fragment='''revenue_vnd'',revenue::text,''unpaid_vnd''';
 new_fragment='''revenue_vnd'',revenue::text,''price_vnd'',price::text,''discount_rate'',discount::text,''unpaid_vnd''';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_SALE_RESULT_DISCOUNT_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);
end $patch$;

notify pgrst,'reload schema';
commit;
