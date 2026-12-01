begin;

-- Mark internal POS orders without changing historical customer orders.
alter table public.customer_orders
 add column order_source text not null default 'portal'
 check(order_source in ('portal','kiosk_internal'));

create function public.kiosk_internal_order_catalog(p_store uuid,p_date date,p_offset integer default 0,p_limit integer default 100)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; products jsonb; total bigint; branch public.stores; base_rate numeric;
begin
 if not private.can('kiosk','view') or not private.can('orders','create') or not private.can('stores','view') or not private.can('products','view') then raise exception 'FORBIDDEN';end if;
 if p_store is null or p_date is null or not isfinite(p_date) or p_offset is null or p_offset<0 or p_limit is null or p_limit not between 1 and 100 then raise exception 'INVALID_FILTER';end if;
 select * into strict branch from public.stores where id=p_store and active;
 select case when enabled then common_rate else 0 end into base_rate from public.store_discount_policies where store_id=p_store and effective_from<=p_date order by effective_from desc limit 1;
 base_rate=coalesce(base_rate,0);
 select count(*) into total from public.products p where p.published and not p.archived and exists(select 1 from private.commercial_offer(p_store,p.id,p_date) o where o.price_vnd is not null);
 select coalesce(jsonb_agg(to_jsonb(page) order by page.code,page.product_id),'[]') into products from (
  select p.id product_id,p.code,p.name,p.sale_unit,p.image_path,o.price_vnd::text price_vnd,
   private.order_quantity_discount_eligible(p_store,p.id,p_date) discount_eligible
  from public.products p cross join lateral private.commercial_offer(p_store,p.id,p_date) o
  where p.published and not p.archived and o.price_vnd is not null
  order by p.code,p.id offset p_offset limit p_limit
 ) page;
 result=jsonb_build_object('store',jsonb_build_object('id',branch.id,'name',branch.name,'address',branch.address,'phone',branch.contact),
  'rows',products,'total',total::text,
  'quantity_discount_rule',jsonb_build_object('version',2,'threshold','50','base_rate',base_rate::text,'upgraded_rate','0.17'));
 return result;
end $$;
revoke all on function public.kiosk_internal_order_catalog(uuid,date,integer,integer) from public,anon;
grant execute on function public.kiosk_internal_order_catalog(uuid,date,integer,integer) to authenticated;

create function public.kiosk_submit_internal_order(p_store uuid,p_date date,p_shift text,p_items jsonb,p_note text,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb; branch public.stores; token text; response jsonb; contact jsonb;
begin
 if not private.can('kiosk','view') or not private.can('kiosk','approve') or not private.can('orders','create') or not private.can('stores','view') or not private.can('products','view') then raise exception 'FORBIDDEN';end if;
 if p_store is null or p_date is null or not isfinite(p_date) or p_key is null or p_shift is null or length(trim(p_shift)) not between 1 and 60 or length(coalesce(p_note,''))>2000 then raise exception 'INVALID_ORDER';end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 100 then raise exception 'INVALID_ORDER_ITEMS';end if;
 select * into strict branch from public.stores where id=p_store and active for share;
 if length(trim(coalesce(branch.address,'')))<5 then raise exception 'KIOSK_ORDER_ADDRESS_REQUIRED';end if;
 if regexp_replace(coalesce(branch.contact,''),'[[:space:]().-]','','g') !~ '^\+?[0-9]{8,15}$' then raise exception 'KIOSK_ORDER_PHONE_REQUIRED';end if;
 cached=private.begin_request(p_key,'kiosk:submit-internal-order',jsonb_build_object('store',p_store,'date',p_date,'shift',p_shift,'items',p_items,'note',p_note));if cached is not null then return cached;end if;
 token=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 insert into private.public_order_links(token_hash,store_id,created_by)
 values(encode(sha256(convert_to(token,'UTF8')),'hex'),p_store,auth.uid());
 contact=jsonb_build_object('name',branch.name,'phone',branch.contact,'address',branch.address);
 response=public.submit_public_order_with_toppings(p_date,p_shift,contact,p_items,p_note,token,'bank',p_key);
 update public.customer_orders set order_source='kiosk_internal' where id=(response->>'order_id')::uuid and store_id=p_store;
 update public.order_status_history set note='Đơn đặt nội bộ từ POS ki-ốt.' where order_id=(response->>'order_id')::uuid and to_status='submitted';
 update private.public_order_links set revoked_at=now() where token_hash=encode(sha256(convert_to(token,'UTF8')),'hex');
 return private.finish_request(p_key,response);
end $$;
revoke all on function public.kiosk_submit_internal_order(uuid,date,text,jsonb,text,uuid) from public,anon;
grant execute on function public.kiosk_submit_internal_order(uuid,date,text,jsonb,text,uuid) to authenticated;

create function public.kiosk_internal_order_history(p_limit integer default 50,p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; total bigint;
begin
 if not private.can('kiosk','view') or not private.can('orders','view') or not private.can('stores','view') then raise exception 'FORBIDDEN';end if;
 if p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset<0 or p_offset>1000000 then raise exception 'INVALID_FILTER';end if;
 select count(*) into total from public.customer_orders where order_source='kiosk_internal';
 select coalesce(jsonb_agg(to_jsonb(page) order by page.created_at desc,page.id),'[]') into result from (
  select o.id,o.created_at,to_char(o.created_at at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD') created_date,
   o.delivery_date::text delivery_date,o.shift,o.status,o.rejection_reason,o.note,o.guest_name,o.guest_phone,o.guest_address,
   s.name store_name,coalesce((select jsonb_agg(jsonb_build_object(
    'order_item_id',i.id,'product_code',i.product_code,'product_name',i.product_name,'sale_unit',i.sale_unit,
    'ordered_quantity',i.quantity::text,'price_vnd',i.price_vnd::text,'discount_rate',i.discount_rate::text)
    order by i.product_code,i.id) from public.customer_order_items i where i.order_id=o.id),'[]') items,
   coalesce((select jsonb_agg(jsonb_build_object('from_status',h.from_status,'to_status',h.to_status,'note',h.note,'created_at',h.created_at)
    order by h.created_at,h.id) from public.order_status_history h where h.order_id=o.id),'[]') status_history,
   bank.account_data bank_account
  from public.customer_orders o join public.stores s on s.id=o.store_id
  cross join lateral(select case when count(*)=1 then jsonb_build_object('bank_bin',max(a.bank_bin),'account_number',max(a.account_number),'account_holder',max(a.account_holder)) end account_data
   from public.bank_accounts a where a.kind='bank' and not a.archived and a.bank_bin~'^[0-9]{6}$' and a.account_number~'^[A-Za-z0-9]{6,19}$' and length(trim(a.account_holder)) between 5 and 70) bank
  where o.order_source='kiosk_internal' order by o.created_at desc,o.id limit p_limit offset p_offset
 ) page;
 return jsonb_build_object('orders',result,'total',total::text,'offset',p_offset,'limit',p_limit);
end $$;
revoke all on function public.kiosk_internal_order_history(integer,integer) from public,anon;
grant execute on function public.kiosk_internal_order_history(integer,integer) to authenticated;

-- Only orders submitted through the internal kiosk POS may be received into kiosk stock.
do $patch$
declare definition text;old_fragment text;new_fragment text;
begin
 select pg_get_functiondef('public.receive_kiosk_order_delivery(uuid,date,uuid,jsonb,text,uuid)'::regprocedure) into definition;
 old_fragment='if delivery.status<>''posted'' or delivery.order_id is null or p_date<delivery.delivery_date then raise exception ''ORDER_DELIVERY_REQUIRED'';end if;';
 new_fragment='if delivery.status<>''posted'' or delivery.order_id is null or p_date<delivery.delivery_date or not exists(select 1 from public.customer_orders o where o.id=delivery.order_id and o.order_source=''kiosk_internal'') then raise exception ''ORDER_DELIVERY_REQUIRED'';end if;';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_INTERNAL_RECEIPT_GUARD_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);
 select pg_get_functiondef('public.kiosk_report(date,date,integer,integer)'::regprocedure) into definition;
 old_fragment='where d.status=''posted'' and d.order_id is not null and d.delivery_date between p_from and p_to';
 new_fragment='where d.status=''posted'' and d.order_id is not null and exists(select 1 from public.customer_orders o where o.id=d.order_id and o.order_source=''kiosk_internal'') and d.delivery_date between p_from and p_to';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_INTERNAL_REPORT_GUARD_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);
end $patch$;

notify pgrst,'reload schema';
commit;
