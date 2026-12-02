begin;

-- Aggregate received returns for the full selected date range. Group by the
-- product's sale unit so portions, trees, and other units are never combined.
create function public.kiosk_return_quantity_totals(p_from date,p_to date)
returns table(unit text,quantity text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.can('kiosk','view') or not private.can('stores','view') or not private.can('products','view') then raise exception 'FORBIDDEN';end if;
 if p_from is null or p_to is null or p_from>p_to then raise exception 'INVALID_FILTER';end if;
 return query
 with received as (
  select p.sale_unit unit,r.quantity
  from public.kiosk_return_lots r join public.products p on p.id=r.product_id
  where r.status='received' and r.received_on between p_from and p_to
  union all
  select p.sale_unit unit,l.quantity
  from public.order_return_supports s
  join public.order_return_support_lines l on l.support_id=s.id
  join public.deliveries d on d.id=s.delivery_id
  join public.delivery_items di on di.id=l.delivery_item_id
  join public.products p on p.id=di.product_id
  where s.status='posted' and s.disposition='returned' and s.returned_on between p_from and p_to
 )
 select received.unit,sum(received.quantity)::text from received group by received.unit order by received.unit;
end $$;

revoke all on function public.kiosk_return_quantity_totals(date,date) from public,anon;
grant execute on function public.kiosk_return_quantity_totals(date,date) to authenticated;

notify pgrst,'reload schema';
commit;
