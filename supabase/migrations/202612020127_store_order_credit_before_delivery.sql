begin;

create function public.set_store_order_credit(
 p_order uuid,p_expected_version bigint,p_store_credit boolean,p_key uuid
) returns jsonb
language plpgsql security definer set search_path='' as $$
declare cached jsonb; current_order public.customer_orders;
begin
 if not private.can('orders','approve') then raise exception 'FORBIDDEN';end if;
 if p_order is null or p_expected_version is null or p_store_credit is null or p_key is null then raise exception 'INVALID_REQUEST';end if;
 cached=private.begin_request(p_key,'order:set-store-credit',jsonb_build_object(
  'order',p_order,'version',p_expected_version,'store_credit',p_store_credit
 ));
 if cached is not null then return cached;end if;
 select * into strict current_order from public.customer_orders where id=p_order for update;
 if current_order.version<>p_expected_version then raise exception 'VERSION_CONFLICT';end if;
 if current_order.status not in ('approved','scheduled') then raise exception 'INVALID_ORDER_STATUS';end if;
 if current_order.store_id is null then raise exception 'ORDER_STORE_REQUIRED';end if;
 if exists(select 1 from public.deliveries where order_id=p_order)
  or exists(select 1 from public.sales_documents where delivery_id in(select id from public.deliveries where order_id=p_order)) then
  raise exception 'ORDER_ALREADY_DELIVERED';
 end if;
 update public.customer_orders set store_credit_requested=p_store_credit where id=p_order returning * into current_order;
 return private.finish_request(p_key,jsonb_build_object(
  'order_id',p_order,'store_id',current_order.store_id,'store_credit_requested',current_order.store_credit_requested,
  'version',current_order.version::text
 ));
end $$;

revoke all on function public.set_store_order_credit(uuid,bigint,boolean,uuid) from public,anon;
grant execute on function public.set_store_order_credit(uuid,bigint,boolean,uuid) to authenticated;

notify pgrst,'reload schema';
commit;
