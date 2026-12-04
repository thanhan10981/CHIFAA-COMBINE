begin;
set local lock_timeout='5s';

-- A sales point can create a child store. The child is immediately configured
-- as its own kiosk destination with a dedicated warehouse.
alter table public.stores add column if not exists parent_store_id uuid references public.stores(id);
create index if not exists stores_parent_kiosk_idx on public.stores(parent_store_id,active,id);

create or replace function public.create_child_store_kiosk(p_parent_store uuid,p_code text,p_name text,p_address text,p_contact text,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb; parent public.stores; store_id uuid; warehouse_id uuid; warehouse_code text; normalized_code text; normalized_name text;
begin
 if not private.can('stores','create') or not private.can('inventory','create') or not private.can('kiosk','view') then raise exception 'FORBIDDEN';end if;
 normalized_code=upper(btrim(coalesce(p_code,'')));normalized_name=btrim(coalesce(p_name,''));
 if p_parent_store is null or p_key is null or normalized_code !~ '^[A-Z0-9][A-Z0-9._-]{1,49}$' or length(normalized_name) not between 2 and 250 or length(coalesce(p_address,''))>250 or length(coalesce(p_contact,''))>250 then raise exception 'INVALID_CHILD_STORE';end if;
 cached=private.begin_request(p_key,'child_store:create',jsonb_build_object('parent_store_id',p_parent_store,'code',normalized_code,'name',normalized_name,'address',nullif(btrim(p_address),''),'contact',nullif(btrim(p_contact),'')));
 if cached is not null then return cached;end if;
 select * into strict parent from public.stores where id=p_parent_store and active for update;
 if exists(select 1 from public.stores where lower(code)=lower(normalized_code)) then raise exception 'STORE_CODE_EXISTS';end if;
 insert into public.stores(code,name,address,contact,active,parent_store_id,kiosk_stock_destination,created_by,updated_by)
 values(normalized_code,normalized_name,nullif(btrim(p_address),''),nullif(btrim(p_contact),''),true,parent.id,true,auth.uid(),auth.uid())
 returning id into store_id;
 warehouse_code='KS-'||upper(substr(replace(store_id::text,'-',''),1,20));
 insert into public.warehouses(code,name,kind,active,created_by,updated_by) values(warehouse_code,'Ki-ốt · '||normalized_name,'kiosk',true,auth.uid(),auth.uid()) returning id into warehouse_id;
 update public.stores set kiosk_stock_warehouse_id=warehouse_id where id=store_id;
 return private.finish_request(p_key,jsonb_build_object('store_id',store_id,'parent_store_id',parent.id,'warehouse_id',warehouse_id,'created',true));
end $$;
revoke all on function public.create_child_store_kiosk(uuid,text,text,text,text,uuid) from public,anon;
grant execute on function public.create_child_store_kiosk(uuid,text,text,text,text,uuid) to authenticated;

-- Scoped kiosk reports are projections over the same audited ledger, not new
-- copies of business data. Source returns follow their originating store;
-- stock, POS, issues and delivery receipts follow the store's dedicated stock.
create or replace function public.kiosk_store_report(p_store uuid,p_from date,p_to date,p_offset integer default 0,p_inventory_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; base jsonb; v_warehouse_id uuid;
begin
 if not private.can('kiosk','view') or not private.can('stores','view') then raise exception 'FORBIDDEN';end if;
 select kiosk_stock_warehouse_id into v_warehouse_id from public.stores where id=p_store and active and kiosk_stock_destination;
 if v_warehouse_id is null then raise exception 'STORE_KIOSK_REQUIRED';end if;
 base=public.kiosk_report(p_from,p_to,p_offset,p_inventory_offset);
 result=base||jsonb_build_object(
  'sources',coalesce((select jsonb_agg(x.value) from jsonb_array_elements(coalesce(base->'sources','[]'::jsonb)) x(value)
   where exists(select 1 from public.sales_lines l join public.sales_documents d on d.id=l.document_id where l.id=(x.value->>'id')::uuid and d.store_id=p_store)),'[]'::jsonb),
  'inventory',coalesce((select jsonb_agg(x.value) from jsonb_array_elements(coalesce(base->'inventory','[]'::jsonb)) x(value)
   join public.kiosk_return_lots r on r.id=(x.value->>'id')::uuid where r.warehouse_id=v_warehouse_id),'[]'::jsonb),
  'sales',coalesce((select jsonb_agg(x.value) from jsonb_array_elements(coalesce(base->'sales','[]'::jsonb)) x(value)
   join public.kiosk_sales k on k.id=(x.value->>'id')::uuid where k.warehouse_id=v_warehouse_id),'[]'::jsonb),
  'issues',coalesce((select jsonb_agg(x.value) from jsonb_array_elements(coalesce(base->'issues','[]'::jsonb)) x(value)
   join public.kiosk_stock_issues i on i.id=(x.value->>'id')::uuid join public.kiosk_return_lots r on r.id=i.lot_id where r.warehouse_id=v_warehouse_id),'[]'::jsonb),
  'delivery_sources',coalesce((select jsonb_agg(x.value) from jsonb_array_elements(coalesce(base->'delivery_sources','[]'::jsonb)) x(value)
   join public.deliveries d on d.id=(x.value->>'delivery_id')::uuid where d.store_id=p_store),'[]'::jsonb),
  'return_history',coalesce((select jsonb_agg(x.value) from jsonb_array_elements(coalesce(base->'return_history','[]'::jsonb)) x(value)
   join public.order_return_supports s on s.id=(x.value->>'support_id')::uuid join public.deliveries d on d.id=s.delivery_id where s.warehouse_id=v_warehouse_id),'[]'::jsonb)
 );
 return result;
end $$;
revoke all on function public.kiosk_store_report(uuid,date,date,integer,integer) from public,anon;
grant execute on function public.kiosk_store_report(uuid,date,date,integer,integer) to authenticated;

-- Scoped daily reconciliation, preserving the same output contract as the
-- shared kiosk report. Patch the source CTEs before creating the store RPC.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.kiosk_daily_product_summary(date)'::regprocedure) into definition;
 definition=regexp_replace(definition,'FUNCTION public\.kiosk_daily_product_summary\([^)]*\)','FUNCTION public.kiosk_store_daily_product_summary(p_store uuid,p_date date)','i');
 if definition not like '%kiosk_store_daily_product_summary%' then raise exception 'STORE_KIOSK_DAILY_SIGNATURE_MISMATCH';end if;

 old_fragment='where r.origin_kind=''delivery'' and r.status=''received'' and r.received_on=p_date';
 new_fragment=old_fragment||' and r.warehouse_id=(select s.kiosk_stock_warehouse_id from public.stores s where s.id=p_store)';
 if strpos(definition,new_fragment)=0 then if strpos(definition,old_fragment)=0 then raise exception 'STORE_KIOSK_DELIVERY_SOURCE_MISMATCH';end if;definition=replace(definition,old_fragment,new_fragment);end if;
 old_fragment='where r.origin_kind=''return'' and r.status=''received'' and r.received_on=p_date';
 new_fragment=old_fragment||' and r.warehouse_id=(select s.kiosk_stock_warehouse_id from public.stores s where s.id=p_store)';
 if strpos(definition,new_fragment)=0 then if strpos(definition,old_fragment)=0 then raise exception 'STORE_KIOSK_RETURN_SOURCE_MISMATCH';end if;definition=replace(definition,old_fragment,new_fragment);end if;
 old_fragment='where i.issue_on=p_date and (i.status=''posted'' or i.reversed_on>p_date)';
 new_fragment=old_fragment||' and w.id=(select s.kiosk_stock_warehouse_id from public.stores s where s.id=p_store)';
 if strpos(definition,new_fragment)=0 then if strpos(definition,old_fragment)=0 then raise exception 'STORE_KIOSK_ISSUE_SOURCE_MISMATCH';end if;definition=replace(definition,old_fragment,new_fragment);end if;
 old_fragment='where s.status=''posted'' and s.sold_on=p_date';
 new_fragment=old_fragment||' and w.id=(select st.kiosk_stock_warehouse_id from public.stores st where st.id=p_store)';
 if strpos(definition,new_fragment)=0 then if strpos(definition,old_fragment)=0 then raise exception 'STORE_KIOSK_SALE_SOURCE_MISMATCH';end if;definition=replace(definition,old_fragment,new_fragment);end if;
 old_fragment='join public.stores st on st.id=d.store_id and st.kiosk_stock_destination';
 new_fragment=old_fragment||' and st.id=p_store';
 if strpos(definition,new_fragment)=0 then if strpos(definition,old_fragment)=0 then raise exception 'STORE_KIOSK_DOCUMENT_SOURCE_MISMATCH';end if;definition=replace(definition,old_fragment,new_fragment);end if;
 old_fragment='where s.status=''posted'' and s.disposition=''destroyed'' and s.returned_on=p_date';
 -- Destroyed supports are scoped through their delivery's store; the stock
 -- association may be absent for legacy supports, so use the source delivery.
 new_fragment=old_fragment||' and exists(select 1 from public.deliveries kd where kd.id=s.delivery_id and kd.store_id=p_store)';
 if strpos(definition,new_fragment)=0 then if strpos(definition,old_fragment)=0 then raise exception 'STORE_KIOSK_DESTROYED_SOURCE_MISMATCH';end if;definition=replace(definition,old_fragment,new_fragment);end if;
 old_fragment='where p.published and not p.archived';
 new_fragment=old_fragment||' and (coalesce(d.first_received,0)<>0 or coalesce(d.additional_morning,0)<>0 or coalesce(d.additional_afternoon,0)<>0 or coalesce(d.additional_unknown,0)<>0 or coalesce(ret.quantity,0)<>0 or coalesce(issue.quantity,0)<>0 or coalesce(dest.quantity,0)<>0 or coalesce(s.quantity,0)<>0 or s.revenue is not null)';
 if strpos(definition,new_fragment)=0 then if strpos(definition,old_fragment)=0 then raise exception 'STORE_KIOSK_PRODUCT_ROWS_MISMATCH';end if;definition=replace(definition,old_fragment,new_fragment);end if;
 execute definition;
end $patch$;
revoke all on function public.kiosk_store_daily_product_summary(uuid,date) from public,anon;
grant execute on function public.kiosk_store_daily_product_summary(uuid,date) to authenticated;

create or replace function public.kiosk_store_return_quantity_totals(p_store uuid,p_from date,p_to date)
returns table(unit text,quantity text) language plpgsql stable security definer set search_path='' as $$
begin
 if not private.can('kiosk','view') or not private.can('stores','view') then raise exception 'FORBIDDEN';end if;
 if not exists(select 1 from public.stores where id=p_store and active and kiosk_stock_destination) then raise exception 'STORE_KIOSK_REQUIRED';end if;
 return query select p.sale_unit,sum(l.returned)::text from public.sales_documents d join public.sales_lines l on l.document_id=d.id join public.products p on p.id=l.product_id
  where d.store_id=p_store and d.status='posted' and l.returned>0 and d.sold_on between p_from and p_to group by p.sale_unit order by p.sale_unit;
end $$;
revoke all on function public.kiosk_store_return_quantity_totals(uuid,date,date) from public,anon;
grant execute on function public.kiosk_store_return_quantity_totals(uuid,date,date) to authenticated;

-- In order review, select the receiving store; PostgreSQL resolves its
-- dedicated kiosk warehouse and records the entered actual quantity there.
create or replace function public.record_order_return_event_for_store(p_delivery uuid,p_event_on date,p_disposition text,p_store uuid,p_lines jsonb,p_reason text,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare destination_warehouse uuid;
begin
 if p_disposition='returned' then
  select s.kiosk_stock_warehouse_id into destination_warehouse from public.stores s
   join public.warehouses w on w.id=s.kiosk_stock_warehouse_id and w.active and w.kind='kiosk'
   where s.id=p_store and s.active and s.kiosk_stock_destination;
  if destination_warehouse is null then raise exception 'STORE_KIOSK_REQUIRED';end if;
 elsif p_store is not null then raise exception 'INVALID_ORDER_RETURN';end if;
 return public.record_order_return_event(p_delivery,p_event_on,p_disposition,destination_warehouse,p_lines,p_reason,p_key);
end $$;
revoke all on function public.record_order_return_event_for_store(uuid,date,text,uuid,jsonb,text,uuid) from public,anon;
grant execute on function public.record_order_return_event_for_store(uuid,date,text,uuid,jsonb,text,uuid) to authenticated;

notify pgrst,'reload schema';
commit;
