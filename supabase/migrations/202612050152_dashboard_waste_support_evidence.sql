begin;
set local lock_timeout='5s';

-- Keep production waste, destroyed store goods, and recorded recovery costs
-- as separate evidence streams. Quantities stay grouped by product/unit.
create or replace function public.dashboard_waste_support_evidence(p_date date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 can_production boolean;
 can_returns boolean;
 can_stores boolean;
 can_products boolean;
 month_start date;
 result jsonb;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN'; end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE'; end if;

 can_production=private.can('production','view');
 can_returns=private.can('returns','view');
 can_stores=private.can('stores','view');
 can_products=private.can('products','view');
 month_start=date_trunc('month',p_date)::date;

 select jsonb_build_object(
  'date',p_date,'month_start',month_start,
  'available',jsonb_build_object(
   'production',can_production and can_products,
   'returns',can_returns and can_products and can_stores
  ),
  'store_support_vnd',case when can_returns and can_stores then coalesce((
   select sum(l.support_amount_vnd)::text
   from public.order_return_supports s
   join public.order_return_support_lines l on l.support_id=s.id
   where s.status='posted' and s.returned_on between month_start and p_date
  ),'0') else null end,
  'production_waste',case when can_production and can_products then coalesce((
   select jsonb_agg(jsonb_build_object(
    'product_id',x.product_id,'product',x.product,'unit',x.unit,'quantity',x.quantity::text
   ) order by x.product,x.unit)
   from (
    select p.id product_id,p.name product,p.sale_unit unit,sum(w.quantity) quantity
    from public.production_waste w
    join public.production_batch_lines l on l.id=w.batch_line_id
    join public.production_batches b on b.id=l.batch_id and b.status='posted'
    join public.products p on p.id=l.product_id
    where b.produced_on between month_start and p_date
    group by p.id,p.name,p.sale_unit
   ) x
  ),'[]'::jsonb) else '[]'::jsonb end,
  'store_destroyed',case when can_returns and can_products and can_stores then coalesce((
   select jsonb_agg(jsonb_build_object(
    'store_id',x.store_id,'store',x.store,'product_id',x.product_id,
    'product',x.product,'unit',x.unit,'quantity',x.quantity::text,
    'support_vnd',x.support_vnd::text
   ) order by x.store,x.product,x.unit)
   from (
    select d.store_id,st.name store,p.id product_id,p.name product,p.sale_unit unit,
     sum(l.quantity) quantity,sum(l.support_amount_vnd) support_vnd
    from public.order_return_supports s
    join public.deliveries d on d.id=s.delivery_id
    join public.stores st on st.id=d.store_id
    join public.order_return_support_lines l on l.support_id=s.id
    join public.delivery_items di on di.id=l.delivery_item_id
    join public.products p on p.id=di.product_id
    where s.status='posted' and s.disposition='destroyed'
     and s.returned_on between month_start and p_date
    group by d.store_id,st.name,p.id,p.name,p.sale_unit
   ) x
  ),'[]'::jsonb) else '[]'::jsonb end,
  'updated_at',now()
 ) into result;
 return result;
end $$;

revoke all on function public.dashboard_waste_support_evidence(date) from public,anon;
grant execute on function public.dashboard_waste_support_evidence(date) to authenticated;
notify pgrst,'reload schema';
commit;
