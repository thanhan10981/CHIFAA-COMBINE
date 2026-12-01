begin;

-- Read-only, permission-aware detail for the Operations dashboard production tab.
-- Production, store sales, kiosk sales and production waste remain separate sources.
create or replace function public.operations_production_detail(p_date date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 result jsonb;
 can_production boolean;
 can_products boolean;
 can_sales boolean;
 can_kiosk boolean;
 month_start date;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN';end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE';end if;
 can_production=private.can('production','view');
 can_products=private.can('products','view');
 can_sales=private.can('sales','view');
 can_kiosk=private.can('kiosk','view');
 month_start=date_trunc('month',p_date::timestamp)::date;

 with production_by_day as(
  select l.product_id,sum(l.main_quantity+l.extra_quantity) produced,
         sum(l.rejected_quantity) rejected,count(*) source_count
  from public.production_batch_lines l
  join public.production_batches b on b.id=l.batch_id and b.status='posted'
  where can_production and b.produced_on=p_date
  group by l.product_id
 ),production_by_month as(
  select l.product_id,sum(l.main_quantity+l.extra_quantity) produced,
         sum(l.rejected_quantity) rejected,count(*) source_count
  from public.production_batch_lines l
  join public.production_batches b on b.id=l.batch_id and b.status='posted'
  where can_production and b.produced_on between month_start and p_date
  group by l.product_id
 ),waste_by_day as(
  select l.product_id,sum(w.quantity) quantity,count(*) source_count
  from public.production_waste w
  join public.production_batch_lines l on l.id=w.batch_line_id
  join public.production_batches b on b.id=l.batch_id and b.status='posted'
  where can_production and b.produced_on=p_date
  group by l.product_id
 ),waste_by_month as(
  select l.product_id,sum(w.quantity) quantity,count(*) source_count
  from public.production_waste w
  join public.production_batch_lines l on l.id=w.batch_line_id
  join public.production_batches b on b.id=l.batch_id and b.status='posted'
  where can_production and b.produced_on between month_start and p_date
  group by l.product_id
 ),sales_source as(
  select l.product_id,d.sold_on business_date,l.sold quantity
  from public.sales_lines l join public.sales_documents d on d.id=l.document_id
  where can_sales and can_kiosk and d.status='posted' and d.sold_on between month_start and p_date
  union all
  select i.product_id,s.sold_on,i.quantity
  from public.kiosk_sale_items i join public.kiosk_sales s on s.id=i.sale_id
  where can_sales and can_kiosk and s.status='posted' and s.sold_on between month_start and p_date
 ),sales_by_day as(
  select product_id,sum(quantity) quantity,count(*) source_count
  from sales_source where business_date=p_date group by product_id
 ),sales_by_month as(
  select product_id,sum(quantity) quantity,count(*) source_count
  from sales_source group by product_id
 ),products_report as(
  select p.id product_id,p.code,p.name,p.sale_unit,
   case when can_production and coalesce(pd.source_count,0)>0 then pd.produced::text end produced_today,
   case when can_production and coalesce(pd.source_count,0)>0 then pd.rejected::text end defects_today,
   case when can_production and coalesce(pd.source_count,0)>0 and pd.produced>0 then round(pd.rejected*100/pd.produced,2)::text end defect_rate_today,
   case when can_sales and can_kiosk and coalesce(sd.source_count,0)>0 then sd.quantity::text end sold_today,
   case when can_production and coalesce(wd.source_count,0)>0 then wd.quantity::text end cancelled_today,
   case when can_production then private.finished_goods_balance(p.id,p_date)::text end finished_goods_end_day,
   case when can_production and coalesce(pm.source_count,0)>0 then pm.produced::text end produced_month,
   case when can_production and coalesce(pm.source_count,0)>0 then pm.rejected::text end defects_month,
   case when can_production and coalesce(pm.source_count,0)>0 and pm.produced>0 then round(pm.rejected*100/pm.produced,2)::text end defect_rate_month,
   case when can_sales and can_kiosk and coalesce(sm.source_count,0)>0 then sm.quantity::text end sold_month,
   coalesce(pd.source_count,0)>0 has_production_today,
   coalesce(pm.source_count,0)>0 has_production_month,
   coalesce(sd.source_count,0)>0 has_sales_today,
   coalesce(sm.source_count,0)>0 has_sales_month,
   coalesce(wd.source_count,0)>0 has_waste_today,
   coalesce(wm.source_count,0)>0 has_waste_month,
   case when can_production then private.finished_goods_balance(p.id,p_date) end balance_value
  from public.products p
  left join production_by_day pd on pd.product_id=p.id
  left join production_by_month pm on pm.product_id=p.id
  left join waste_by_day wd on wd.product_id=p.id
  left join waste_by_month wm on wm.product_id=p.id
  left join sales_by_day sd on sd.product_id=p.id
  left join sales_by_month sm on sm.product_id=p.id
  where can_products and not p.archived
 )
 select jsonb_build_object(
  'date',p_date,'month_start',month_start,
  'available',jsonb_build_object('products',can_products,'production',can_production,
    'sales',can_sales and can_kiosk,'waste',can_production),
  'rows',coalesce((select jsonb_agg(jsonb_build_object(
    'product_id',r.product_id,'code',r.code,'name',r.name,'unit',r.sale_unit,
    'produced_today',r.produced_today,'defects_today',r.defects_today,
    'defect_rate_today',r.defect_rate_today,'sold_today',r.sold_today,
    'cancelled_today',r.cancelled_today,'finished_goods_end_day',r.finished_goods_end_day,
    'produced_month',r.produced_month,'defects_month',r.defects_month,
    'defect_rate_month',r.defect_rate_month,'sold_month',r.sold_month
   ) order by r.code,r.name) from products_report r
   where r.has_production_today or r.has_production_month or r.has_sales_today or r.has_sales_month
      or r.has_waste_today or r.has_waste_month or coalesce(r.balance_value,0)<>0),'[]'::jsonb)
 ) into result;
 return result;
end $$;

revoke all on function public.operations_production_detail(date) from public,anon;
grant execute on function public.operations_production_detail(date) to authenticated;
notify pgrst,'reload schema';
commit;
