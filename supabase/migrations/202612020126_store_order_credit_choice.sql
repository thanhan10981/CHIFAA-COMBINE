begin;

alter table public.customer_orders
 add column store_credit_requested boolean not null default false;

create function public.review_order_with_credit(
 p_order uuid,p_expected_version bigint,p_store uuid,p_approve boolean,
 p_store_credit boolean,p_reason text,p_key uuid
) returns jsonb
language plpgsql security definer set search_path='' as $$
declare cached jsonb; current_order public.customer_orders; result jsonb; review_key uuid;
begin
 if not private.can('orders','approve') then raise exception 'FORBIDDEN';end if;
 if p_approve is null or p_store_credit is null or p_key is null then raise exception 'INVALID_APPROVAL';end if;
 cached=private.begin_request(p_key,'order:review-credit',jsonb_build_object(
  'order',p_order,'version',p_expected_version,'store',p_store,'approve',p_approve,
  'store_credit',p_store_credit,'reason',p_reason
 ));
 if cached is not null then return cached;end if;
 select * into strict current_order from public.customer_orders where id=p_order for update;
 if p_expected_version is null or current_order.version<>p_expected_version then raise exception 'VERSION_CONFLICT';end if;
 if current_order.status<>'submitted' then raise exception 'INVALID_ORDER_STATUS';end if;
 review_key=md5(p_key::text||':base-review')::uuid;
 if current_order.guest_name is not null then
  result=public.review_public_order(p_order,p_expected_version,p_store,p_approve,p_reason,review_key);
 else
  if p_approve and p_store is not null and p_store is distinct from current_order.store_id then raise exception 'ORDER_STORE_MISMATCH';end if;
  result=public.review_order(p_order,p_expected_version,p_approve,p_reason,review_key);
 end if;
 if p_approve then
  update public.customer_orders set store_credit_requested=p_store_credit where id=p_order;
  result=result||jsonb_build_object('store_credit_requested',p_store_credit,'store_id',coalesce(p_store,current_order.store_id));
 end if;
 return private.finish_request(p_key,result);
end $$;

revoke all on function public.review_order_with_credit(uuid,bigint,uuid,boolean,boolean,text,uuid) from public,anon;
grant execute on function public.review_order_with_credit(uuid,bigint,uuid,boolean,boolean,text,uuid) to authenticated;

do $migration$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.order_delivery_detail(uuid)'::regprocedure) into definition;
 old_fragment=$old$'order_status',current_order.status,$old$;
 new_fragment=old_fragment||$new$'store_credit_requested',current_order.store_credit_requested,'store_name',
  (select name from public.stores where id=current_order.store_id),$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'STORE_CREDIT_DETAIL_PATCH_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);

 select pg_get_functiondef('public.fulfill_order_delivery_settle(uuid,bigint,text,uuid,bigint,uuid)'::regprocedure) into definition;
 old_fragment=$old$if p_method not in ('cash','bank','receivable') or p_paid_vnd is null or p_paid_vnd<0 or p_key is null then raise exception 'INVALID_DELIVERY_SETTLEMENT';end if;$old$;
 new_fragment=$new$if p_method not in ('cash','bank','receivable') or p_paid_vnd is null or p_paid_vnd<0 or p_key is null then raise exception 'INVALID_DELIVERY_SETTLEMENT';end if;
 select * into strict current_order from public.customer_orders where id=p_order;
 if current_order.store_credit_requested and p_method<>'receivable' then raise exception 'STORE_CREDIT_REQUIRED';end if;$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'STORE_CREDIT_SETTLEMENT_PATCH_MISMATCH';end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;
end $migration$;

notify pgrst,'reload schema';
commit;
