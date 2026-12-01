begin;

-- Store performance uses posted sales, dated order adjustments, recipe cost,
-- kiosk POS and explicitly recorded destroyed-return events only.
create or replace function public.operations_store_performance(p_date date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 result jsonb;
 can_sales boolean;
 can_stores boolean;
 can_products boolean;
 can_recipes boolean;
 can_materials boolean;
 can_kiosk boolean;
 can_returns boolean;
 month_start date;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN';end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE';end if;
 can_sales=private.can('sales','view');
 can_stores=private.can('stores','view');
 can_products=private.can('products','view');
 can_recipes=private.can('recipes','view');
 can_materials=private.can('materials','view');
 can_kiosk=private.can('kiosk','view');
 can_returns=private.can('returns','view');
 month_start=date_trunc('month',p_date::timestamp)::date;

 with sales_source as(
  select d.store_id,d.sold_on business_date,l.product_id,
         sum(l.sold) sold_quantity,sum(l.sold+l.store_borne) cost_quantity,
         case when count(*)=count(l.net_revenue_vnd) then sum(l.net_revenue_vnd) end revenue_vnd,
         count(*)=count(l.net_revenue_vnd) revenue_complete
  from public.sales_documents d join public.sales_lines l on l.document_id=d.id
  where can_sales and d.status='posted' and d.sold_on between month_start and p_date
  group by d.store_id,d.sold_on,l.product_id
  union all
  select s.id,k.sold_on,i.product_id,sum(i.quantity),sum(i.quantity),
         sum(round(i.quantity*i.price_vnd)::bigint)::numeric,true
  from public.kiosk_sales k
  join public.warehouses w on w.id=k.warehouse_id
  join public.stores s on s.kiosk_stock_warehouse_id=w.id and s.active and s.kiosk_stock_destination
  join public.kiosk_sale_items i on i.sale_id=k.id
  where can_kiosk and k.status='posted' and k.sold_on between month_start and p_date
  group by s.id,k.sold_on,i.product_id
 ),sales_by_product_day as(
  select store_id,business_date,product_id,sum(sold_quantity) sold_quantity,
         sum(cost_quantity) cost_quantity,
         case when bool_and(revenue_complete) then sum(revenue_vnd) end revenue_vnd,
         bool_and(revenue_complete) revenue_complete
  from sales_source group by store_id,business_date,product_id
 ),cost_inputs as(
  select s.*,p.code,p.name,chosen.version_id,chosen.version_status,
         chosen.output_quantity_per_product
  from sales_by_product_day s join public.products p on p.id=s.product_id
  left join lateral(
   select l.recipe_version_id version_id,v.status version_status,
          l.output_quantity_per_product
   from public.product_recipe_links l
   join public.recipe_versions v on v.id=l.recipe_version_id
   where l.product_id=s.product_id and l.effective_from<=s.business_date
   order by l.effective_from desc,l.created_at desc limit 1
  ) explicit on true
  left join lateral(
   select v.id version_id,v.status version_status,
          coalesce((select nullif(cs.source_data->>'productQuantity','')::numeric
                    from private.catalog_sources cs where cs.entity='recipe:source' and cs.entity_id=v.id
                    order by cs.recorded_at desc limit 1),1::numeric) output_quantity_per_product
   from public.recipes r join public.recipe_versions v on v.recipe_id=r.id
   where r.code=p.code and r.kind='product' and not r.archived and v.status='published'
     and v.effective_from<=s.business_date and explicit.version_id is null
   order by v.effective_from desc,v.revision desc limit 1
  ) automatic on true
  cross join lateral(select coalesce(explicit.version_id,automatic.version_id) version_id,
    coalesce(explicit.version_status,automatic.version_status) version_status,
    coalesce(explicit.output_quantity_per_product,automatic.output_quantity_per_product) output_quantity_per_product) chosen
 ),costed as(
  select c.*,
         case when c.cost_quantity=0 then 0::numeric
              when can_recipes and can_materials and c.version_id is not null and c.version_status='published'
                and (cost.result->>'complete')::boolean then (cost.result->>'total_vnd')::numeric end cost_vnd,
         c.cost_quantity=0 or (can_recipes and can_materials and c.version_id is not null
              and c.version_status='published' and coalesce((cost.result->>'complete')::boolean,false)) cost_complete
  from cost_inputs c
  left join lateral(select case when c.cost_quantity>0 and c.version_id is not null
      and c.version_status='published' and c.output_quantity_per_product is not null
      then public.recipe_cost(c.version_id,c.output_quantity_per_product*c.cost_quantity,c.business_date) end result) cost on true
 ),sales_by_store as(
  select store_id,
   count(*) filter(where business_date=p_date)::bigint today_source_count,
   case when bool_and(revenue_complete) filter(where business_date=p_date)
     then sum(revenue_vnd) filter(where business_date=p_date) end today_revenue,
   count(*)::bigint month_source_count,
   case when bool_and(revenue_complete) then sum(revenue_vnd) end month_revenue,
   sum(sold_quantity) month_sold,
   count(*) filter(where cost_quantity>0 and not cost_complete)::bigint uncosted_lines,
   case when bool_and(cost_complete) then sum(cost_vnd) end cost_vnd
  from costed group by store_id
 ),adjustments_by_store as(
  select store_id,
   count(*) filter(where business_date=p_date)::bigint today_adjustment_count,
   count(*)::bigint month_adjustment_count,
   sum(amount_vnd) filter(where business_date=p_date) today_adjustment,
   sum(amount_vnd) month_adjustment
  from public.order_revenue_adjustments
  where can_returns and business_date between month_start and p_date
  group by store_id
 ),destroyed_by_store as(
  select d.store_id,
   sum(l.quantity) quantity,
   sum(l.support_amount_vnd) value_vnd
  from public.order_return_supports s
  join public.deliveries d on d.id=s.delivery_id
  join public.order_return_support_lines l on l.support_id=s.id
  where can_returns and s.status='posted' and s.disposition='destroyed'
    and s.returned_on between month_start and p_date
  group by d.store_id
 ),assembled as(
  select s.id store_id,s.code,s.name,
   coalesce(x.today_source_count,0)+coalesce(a.today_adjustment_count,0) today_activity_count,
   coalesce(x.month_source_count,0)+coalesce(a.month_adjustment_count,0) month_activity_count,
   x.month_source_count,
   case when x.today_source_count>0 then x.today_revenue+coalesce(a.today_adjustment,0)
        when a.today_adjustment_count>0 then a.today_adjustment end today_revenue,
   case when x.month_source_count>0 then x.month_revenue+coalesce(a.month_adjustment,0)
        when a.month_adjustment_count>0 then a.month_adjustment end month_revenue,
   case when x.month_source_count>0 then x.month_sold end month_sold,
   case when can_returns then h.quantity end cancelled_quantity,
   case when can_returns then h.value_vnd end cancelled_value,
   case when x.month_source_count>0 and x.uncosted_lines=0 and can_recipes and can_materials
      then x.cost_vnd end cost_vnd
  from public.stores s
  left join sales_by_store x on x.store_id=s.id
  left join adjustments_by_store a on a.store_id=s.id
  left join destroyed_by_store h on h.store_id=s.id
  where s.active
 ),ranked as(
  select a.*,case when a.month_revenue is not null then rank() over(order by a.month_revenue desc nulls last) end store_rank
  from assembled a
 ),totals as(
  select jsonb_build_object(
   'net_revenue_today_vnd',case when count(*) filter(where today_activity_count>0 and today_revenue is null)=0
     then sum(today_revenue) filter(where today_activity_count>0) end::text,
   'net_revenue_month_vnd',case when count(*) filter(where month_activity_count>0 and month_revenue is null)=0
     then sum(month_revenue) filter(where month_activity_count>0) end::text,
   'sold_quantity_month',sum(month_sold)::text,
   'cancelled_quantity_month',sum(cancelled_quantity)::text,
   'cancellation_rate_percent',case when sum(cancelled_quantity) is not null and sum(month_sold+cancelled_quantity)>0
     then round(sum(cancelled_quantity)*100/sum(month_sold+cancelled_quantity),2)::text end,
   'cost_of_goods_sold_vnd',case when count(*) filter(where month_source_count>0 and cost_vnd is null)=0
     then sum(cost_vnd) filter(where month_source_count>0) end::text,
   'cancelled_value_vnd',sum(cancelled_value)::text,
   'gross_profit_vnd',case when count(*) filter(where month_source_count>0 and (month_revenue is null or cost_vnd is null))=0
     then sum(month_revenue-cost_vnd) filter(where month_source_count>0) end::text,
   'gross_margin_percent',case when sum(month_revenue)>0
      and count(*) filter(where month_source_count>0 and (month_revenue is null or cost_vnd is null))=0
     then round(sum(month_revenue-cost_vnd)*100/sum(month_revenue),2)::text end
  ) totals_json from ranked
 )
 select jsonb_build_object(
  'date',p_date,'month_start',month_start,
  'available',jsonb_build_object('sales',can_sales,'stores',can_stores,'products',can_products,
    'recipes',can_recipes,'materials',can_materials,'kiosk',can_kiosk,'returns',can_returns,
    'all_sales_sources',can_sales and can_kiosk,'costs',can_recipes and can_materials),
  'rows',case when can_sales and can_stores then coalesce((
   select jsonb_agg(jsonb_build_object(
    'store_id',a.store_id,'code',a.code,'name',a.name,
    'net_revenue_today_vnd',a.today_revenue::text,
    'net_revenue_month_vnd',a.month_revenue::text,
    'sold_quantity_month',a.month_sold::text,
    'cancelled_quantity_month',a.cancelled_quantity::text,
    'cancellation_rate_percent',case when a.cancelled_quantity is not null and a.month_sold+a.cancelled_quantity>0
      then round(a.cancelled_quantity*100/(a.month_sold+a.cancelled_quantity),2)::text end,
    'cost_of_goods_sold_vnd',a.cost_vnd::text,
    'cancelled_value_vnd',a.cancelled_value::text,
    'gross_profit_vnd',case when a.month_revenue is not null and a.cost_vnd is not null
      then (a.month_revenue-a.cost_vnd)::text end,
    'gross_margin_percent',case when a.month_revenue>0 and a.cost_vnd is not null
      then round((a.month_revenue-a.cost_vnd)*100/a.month_revenue,2)::text end,
    'rank',a.store_rank
   ) order by a.month_revenue desc nulls last,a.code,a.name) from ranked a
  ),'[]'::jsonb) else '[]'::jsonb end,
  'totals',(select totals_json from totals),
  'method',jsonb_build_object(
   'net_revenue','Doanh thu thuần phiếu bán cộng điều chỉnh doanh thu theo ngày; POS ki-ốt cộng theo kho đích đã cấu hình.',
   'cost','Giá vốn theo công thức món và đơn giá vật tư đã xác minh, hiệu lực từng ngày bán; tính lượng bán + điểm bán chịu.',
   'cancellation','Chỉ tính sự kiện hàng hủy tại điểm bán đã ghi nhận và chưa đảo; tỷ lệ = lượng hủy / (lượng bán + lượng hủy), giá trị hủy lấy số tiền trên chứng từ hỗ trợ.',
   'ranking','Xếp hạng theo doanh thu thuần tháng giảm dần; điểm bán chưa có doanh thu không xếp hạng.',
   'missing','Thiếu quyền, chứng từ doanh thu, công thức hoặc giá vật tư thì giữ trống thay vì 0.'
  ),'checked_at',now()
 ) into result;
 return result;
end $$;

revoke all on function public.operations_store_performance(date) from public,anon;
grant execute on function public.operations_store_performance(date) to authenticated;
notify pgrst,'reload schema';
commit;
