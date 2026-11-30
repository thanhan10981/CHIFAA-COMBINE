begin;
set local lock_timeout='5s';

create function public.order_customer_topping_summary(p_date date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.can('orders','view') then raise exception 'FORBIDDEN';end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE';end if;
 return coalesce((
  with per_store as(
   select t.topping_code,t.topping_name,t.topping_output_unit unit,o.store_id,sum(t.quantity) quantity
   from public.customer_order_item_toppings t
   join public.customer_order_items i on i.id=t.order_item_id
   join public.customer_orders o on o.id=i.order_id
   where o.delivery_date=p_date and o.status in('approved','scheduled','fulfilled')
   group by t.topping_code,t.topping_name,t.topping_output_unit,o.store_id
  ),grouped as(
   select p.topping_code,p.topping_name,p.unit,sum(p.quantity) total_quantity,
    coalesce((select jsonb_object_agg(s.store_id::text,s.quantity::text)
     from per_store s where s.topping_code=p.topping_code and s.topping_name=p.topping_name and s.unit=p.unit and s.store_id is not null),'{}'::jsonb) by_store
   from per_store p group by p.topping_code,p.topping_name,p.unit
  )
  select jsonb_agg(jsonb_build_object('code',g.topping_code,'name',g.topping_name,'unit',g.unit,
   'total_quantity',g.total_quantity::text,'by_store',g.by_store) order by g.topping_name,g.topping_code,g.unit)
  from grouped g
 ),'[]'::jsonb);
end $$;
revoke all on function public.order_customer_topping_summary(date) from public,anon;
grant execute on function public.order_customer_topping_summary(date) to authenticated;

notify pgrst,'reload schema';
commit;
