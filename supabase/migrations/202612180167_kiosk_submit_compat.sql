-- KH-04/05/10/12. Older POS tabs omit the warehouse. Keep a single RPC
-- signature so PostgREST resolves both versions without an ambiguous overload.
begin;
create or replace function public.kiosk_submit_internal_order(
 p_store uuid,p_date date,p_shift text,p_items jsonb,p_note text,p_key uuid,
 p_warehouse uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 branch public.stores;
 source_id uuid=p_warehouse;
 payload jsonb;
 cached jsonb;
 token text;
 response jsonb;
begin
 if not private.can('kiosk','view') or not private.can('kiosk','approve')
    or not private.can('orders','create') or not private.can('stores','view')
    or not private.can('products','view') then raise exception 'FORBIDDEN';end if;
 if p_store is null or p_date is null or not isfinite(p_date) or p_key is null
    or p_shift is null or length(trim(p_shift)) not between 1 and 60
    or length(coalesce(p_note,''))>2000 then raise exception 'INVALID_ORDER';end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 100
    then raise exception 'INVALID_ORDER_ITEMS';end if;

 -- Keep the original fingerprint for retries from either version, even
 -- if the warehouse configuration has changed since the first submission.
 payload=jsonb_build_object('store',p_store,'date',p_date,'shift',p_shift,'items',p_items,'note',p_note);
 if p_warehouse is not null then payload=payload||jsonb_build_object('warehouse',p_warehouse);end if;
 cached=private.begin_request(p_key,'kiosk:submit-internal-order',payload);
 if cached is not null then return cached;end if;
 if source_id is null then
  select case when count(*)=1 then (array_agg(id))[1] end into source_id
  from public.warehouses where active and kind='kiosk';
 end if;
 perform 1 from public.warehouses where id=source_id and active and kind='kiosk' for share;
 if not found then raise exception 'KIOSK_SOURCE_REQUIRED';end if;
 select * into branch from public.stores where id=p_store and active for share;
 if not found then raise exception 'ACTIVE_STORE_REQUIRED';end if;
 if length(trim(coalesce(branch.address,'')))<5 then raise exception 'KIOSK_ORDER_ADDRESS_REQUIRED';end if;
 if regexp_replace(coalesce(branch.contact,''),'[[:space:]().-]','','g') !~ '^\+?[0-9]{8,15}$'
    then raise exception 'KIOSK_ORDER_PHONE_REQUIRED';end if;

 token=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 insert into private.public_order_links(token_hash,store_id,created_by)
 values(encode(sha256(convert_to(token,'UTF8')),'hex'),p_store,auth.uid());
 response=public.submit_public_order_with_toppings(p_date,p_shift,
  jsonb_build_object('name',branch.name,'phone',branch.contact,'address',branch.address),
  p_items,p_note,token,'bank',p_key);
 update public.customer_orders set order_source='kiosk_internal',kiosk_source_warehouse_id=source_id
 where id=(response->>'order_id')::uuid and store_id=p_store and status='submitted';
 if not found then raise exception 'ORDER_STORE_MISMATCH';end if;
 update public.order_status_history set note='Đơn đặt nội bộ từ POS ki-ốt.'
 where order_id=(response->>'order_id')::uuid and to_status='submitted';
 update private.public_order_links set revoked_at=now() where token_hash=encode(sha256(convert_to(token,'UTF8')),'hex');
 return private.finish_request(p_key,response);
end $$;
revoke all on function public.kiosk_submit_internal_order(uuid,date,text,jsonb,text,uuid,uuid) from public,anon;
grant execute on function public.kiosk_submit_internal_order(uuid,date,text,jsonb,text,uuid,uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
