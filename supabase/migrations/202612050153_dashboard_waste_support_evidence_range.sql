begin;
set local lock_timeout='5s';

-- Keep waste/support evidence aligned with the exact period selected in reports.
create or replace function public.dashboard_waste_support_evidence_range(p_start date,p_end date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 can_production boolean;
 can_returns boolean;
 can_stores boolean;
 can_products boolean;
 result jsonb;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN'; end if;
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
  or p_end<p_start or p_end-p_start>366 then raise exception 'INVALID_DASHBOARD_PERIOD'; end if;

 can_production=private.can('production','view');
 can_returns=private.can('returns','view');
 can_stores=private.can('stores','view');
 can_products=private.can('products','view');

 select jsonb_build_object(
  'start',p_start,'end',p_end,
  'available',jsonb_build_object(
   'production',can_production and can_products,
   'returns',can_returns and can_products and can_stores
  ),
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
    where b.produced_on between p_start and p_end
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
     and s.returned_on between p_start and p_end
    group by d.store_id,st.name,p.id,p.name,p.sale_unit
   ) x
  ),'[]'::jsonb) else '[]'::jsonb end,
  'updated_at',now()
 ) into result;
 return result;
end $$;

revoke all on function public.dashboard_waste_support_evidence_range(date,date) from public,anon;
grant execute on function public.dashboard_waste_support_evidence_range(date,date) to authenticated;
notify pgrst,'reload schema';
commit;
