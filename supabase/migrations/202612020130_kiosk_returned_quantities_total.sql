begin;

-- Match the total to the quantities listed in the return table: source-line
-- returned quantities are dated by sale/source day, while supported returns
-- are dated by their return event. This includes every status shown in the
-- table, rather than only lots that have already reached the kiosk.
create or replace function public.kiosk_return_quantity_totals(p_from date,p_to date)
returns table(unit text,quantity text)
language plpgsql stable security definer set search_path='' as $$
begin
 if not private.can('kiosk','view') or not private.can('stores','view') or not private.can('products','view') then raise exception 'FORBIDDEN';end if;
 if p_from is null or p_to is null or p_from>p_to then raise exception 'INVALID_FILTER';end if;
 return query
 with listed_returns as (
  select p.sale_unit unit,l.returned quantity
  from public.sales_lines l
  join public.sales_documents d on d.id=l.document_id
  join public.products p on p.id=l.product_id
  where d.status='posted' and l.returned>0 and d.sold_on between p_from and p_to
  union all
  select p.sale_unit unit,l.quantity
  from public.order_return_supports s
  join public.order_return_support_lines l on l.support_id=s.id
  join public.deliveries d on d.id=s.delivery_id
  join public.delivery_items di on di.id=l.delivery_item_id
  join public.products p on p.id=di.product_id
  where s.disposition='returned' and s.returned_on between p_from and p_to
 )
 select listed_returns.unit,sum(listed_returns.quantity)::text
 from listed_returns group by listed_returns.unit order by listed_returns.unit;
end $$;

notify pgrst,'reload schema';
commit;
