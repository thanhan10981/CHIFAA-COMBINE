begin;
set local lock_timeout='5s';

create function public.change_submitted_order_delivery_date(
 p_order uuid,p_expected_version bigint,p_delivery_date date,p_reason text,p_key uuid
) returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb; current_order public.customer_orders; result jsonb; previous_date date;
begin
 if not private.can('orders','approve') then raise exception 'FORBIDDEN';end if;
 if p_order is null or p_expected_version is null or p_delivery_date is null or not isfinite(p_delivery_date)
  or p_key is null or length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'INVALID_ORDER_DATE_CHANGE';end if;
 cached=private.begin_request(p_key,'order:delivery-date-change',jsonb_build_object(
  'order',p_order,'version',p_expected_version,'delivery_date',p_delivery_date,'reason',trim(p_reason)));
 if cached is not null then return cached;end if;
 select * into strict current_order from public.customer_orders where id=p_order for update;
 if current_order.version<>p_expected_version then raise exception 'VERSION_CONFLICT';end if;
 if current_order.status<>'submitted' then raise exception 'ORDER_DATE_CHANGE_REQUIRES_SUBMITTED';end if;
 if current_order.delivery_date=p_delivery_date then
  return private.finish_request(p_key,jsonb_build_object('order_id',p_order,'delivery_date',p_delivery_date::text,'version',current_order.version::text,'status',current_order.status,'unchanged',true));
 end if;
 previous_date=current_order.delivery_date;
 update public.customer_orders set delivery_date=p_delivery_date,updated_at=now() where id=p_order returning * into current_order;
 insert into public.order_status_history(order_id,from_status,to_status,note)
 values(p_order,'submitted','submitted','Đổi ngày giao từ '||previous_date::text||' sang '||p_delivery_date::text||'. Lý do: '||trim(p_reason));
 result=jsonb_build_object('order_id',p_order,'delivery_date',p_delivery_date::text,'version',current_order.version::text,'status',current_order.status);
 return private.finish_request(p_key,result);
end $$;
revoke all on function public.change_submitted_order_delivery_date(uuid,bigint,date,text,uuid) from public,anon;
grant execute on function public.change_submitted_order_delivery_date(uuid,bigint,date,text,uuid) to authenticated;

notify pgrst,'reload schema';
commit;
