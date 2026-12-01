begin;

-- One permission-aware Food cost source shared by all three dashboards.
-- Cost is recalculated from the recipe and effective material prices on each
-- posted sale date. Only sold + store-borne quantity is costed because those
-- quantities are the ones saved into sales-line net revenue; returns are
-- exposed separately and are not counted as current revenue quantity.
create function public.food_cost_report(p_start date,p_end date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rows_result jsonb; totals_result jsonb; row_count integer; complete_count integer;
        sales_revenue numeric; estimated_cost numeric;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN';end if;
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
    or p_end<p_start or p_end-p_start>365 then raise exception 'INVALID_FOOD_COST_PERIOD';end if;
 if not private.can('sales','view') or not private.can('recipes','view') or not private.can('materials','view') then
  return jsonb_build_object('available',false,'rows','[]'::jsonb,'totals',null,
   'reason','FOOD_COST_PERMISSION_REQUIRED','period_start',p_start,'period_end',p_end);
 end if;

 with daily_sales as (
  select l.product_id,d.sold_on,
         sum(l.sold) sold_quantity,sum(l.returned) returned_quantity,
         sum(l.store_borne) store_borne_quantity,
         sum(l.sold+l.store_borne) cost_quantity,
         case when count(*)=count(l.net_revenue_vnd) then sum(l.net_revenue_vnd) end revenue_vnd,
         count(*)=count(l.net_revenue_vnd) revenue_complete
  from public.sales_documents d join public.sales_lines l on l.document_id=d.id
  where d.status='posted' and d.sold_on between p_start and p_end
  group by l.product_id,d.sold_on
 ), daily_costs as (
  select s.*,p.code,p.name,p.sale_unit,
         chosen.version_id,chosen.version_status,chosen.recipe_code,
         chosen.output_quantity_per_product,chosen.link_source,
         case when s.cost_quantity=0 then 'true'
              else cost.result->>'complete' end cost_complete_text,
         case when s.cost_quantity=0 then '0'
              when cost.result->>'complete'='true' then cost.result->>'total_vnd'
              else null end cost_vnd,
         coalesce(cost.result->>'issue',case
          when chosen.version_id is null then 'RECIPE_LINK_MISSING'
          when chosen.version_status<>'published' then 'RECIPE_NOT_PUBLISHED'
          when s.cost_quantity=0 then null
          else 'RECIPE_COST_INCOMPLETE' end) cost_issue
  from daily_sales s join public.products p on p.id=s.product_id
  left join lateral (
   select l.recipe_version_id version_id,v.status version_status,r.code recipe_code,
          l.output_quantity_per_product, 'explicit_link'::text link_source
   from public.product_recipe_links l
   join public.recipe_versions v on v.id=l.recipe_version_id
   join public.recipes r on r.id=v.recipe_id
   where l.product_id=s.product_id and l.effective_from<=s.sold_on
   order by l.effective_from desc,l.created_at desc limit 1
  ) explicit on true
  left join lateral (
   select v.id version_id,v.status version_status,r.code recipe_code,
          coalesce((select nullif(cs.source_data->>'productQuantity','')::numeric
                    from private.catalog_sources cs
                    where cs.entity='recipe:source' and cs.entity_id=v.id
                    order by cs.recorded_at desc limit 1),1::numeric) output_quantity_per_product,
          'same_product_code_auto_link'::text link_source
   from public.recipes r join public.recipe_versions v on v.recipe_id=r.id
   where r.code=p.code and r.kind='product' and not r.archived
     and v.status='published' and v.effective_from<=s.sold_on
   order by v.effective_from desc,v.revision desc limit 1
  ) automatic on explicit.version_id is null
  cross join lateral (select coalesce(explicit.version_id,automatic.version_id) version_id,
   coalesce(explicit.version_status,automatic.version_status) version_status,
   coalesce(explicit.recipe_code,automatic.recipe_code) recipe_code,
   coalesce(explicit.output_quantity_per_product,automatic.output_quantity_per_product) output_quantity_per_product,
   coalesce(explicit.link_source,automatic.link_source,'no_recipe_link') link_source) chosen
  left join lateral (
   select public.recipe_cost(chosen.version_id,
       chosen.output_quantity_per_product*s.cost_quantity,s.sold_on) result
   where s.cost_quantity>0 and chosen.version_id is not null
     and chosen.version_status='published'
  ) cost on true
 ), product_totals as (
  select product_id,max(code) code,max(name) name,max(sale_unit) sale_unit,
         sum(sold_quantity) sold_quantity,sum(returned_quantity) returned_quantity,
         sum(store_borne_quantity) store_borne_quantity,sum(cost_quantity) cost_quantity,
         case when bool_and(revenue_complete) then sum(revenue_vnd) end revenue_vnd,
         bool_and(revenue_complete) revenue_complete,
         case when bool_and(cost_complete_text='true') then sum(cost_vnd::numeric) end cost_vnd,
         bool_and(cost_complete_text='true') cost_complete,
         count(*) filter(where cost_complete_text is distinct from 'true') incomplete_days,
         jsonb_agg(jsonb_build_object('date',sold_on,'recipe_version_id',version_id,
           'link_source',link_source,'cost_quantity',cost_quantity::text,
           'revenue_vnd',revenue_vnd::text,'cost_vnd',cost_vnd,
           'cost_complete',cost_complete_text='true','cost_issue',cost_issue)
           order by sold_on) daily_details
  from daily_costs group by product_id
 )
 select count(*)::integer,count(*) filter(where t.cost_complete and t.revenue_complete)::integer,
        case when count(*)>0 and count(*)=count(*) filter(where t.revenue_complete)
             then sum(t.revenue_vnd) end,
        case when count(*)>0 and count(*)=count(*) filter(where t.cost_complete)
             then sum(t.cost_vnd) end,
        coalesce(jsonb_agg(jsonb_build_object(
          'product_id',t.product_id,
          'code',case when private.can('products','view') then t.code end,
          'name',case when private.can('products','view') then t.name end,
          'sale_unit',case when private.can('products','view') then t.sale_unit end,
          'sold_quantity',t.sold_quantity::text,'returned_quantity',t.returned_quantity::text,
          'store_borne_quantity',t.store_borne_quantity::text,
          'cost_quantity',t.cost_quantity::text,
          'revenue_vnd',t.revenue_vnd::text,'revenue_complete',t.revenue_complete,
          'food_cost_vnd',t.cost_vnd::text,'cost_complete',t.cost_complete,
          'food_cost_per_quantity_vnd',case when t.cost_complete and t.cost_quantity>0
            then (t.cost_vnd/t.cost_quantity)::text end,
          'realized_price_per_quantity_vnd',case when t.revenue_complete and t.cost_quantity>0
            then (t.revenue_vnd/t.cost_quantity)::text end,
          'food_cost_rate',case when t.cost_complete and t.revenue_complete and t.revenue_vnd>0
            then (t.cost_vnd/t.revenue_vnd)::text end,
          'gross_profit_vnd',case when t.cost_complete and t.revenue_complete
            then (t.revenue_vnd-t.cost_vnd)::text end,
          'incomplete_days',t.incomplete_days,'days',t.daily_details)
          order by t.code,t.product_id),'[]'::jsonb)
  into row_count,complete_count,sales_revenue,estimated_cost,rows_result
 from product_totals t;

 if row_count>0 and complete_count=row_count and sales_revenue is not null and estimated_cost is not null then
  totals_result=jsonb_build_object('revenue_vnd',sales_revenue::text,
   'food_cost_vnd',estimated_cost::text,'gross_profit_vnd',(sales_revenue-estimated_cost)::text,
   'food_cost_rate',case when sales_revenue>0 then (estimated_cost/sales_revenue)::text end,
   'complete',true);
 else
  totals_result=jsonb_build_object('revenue_vnd',sales_revenue::text,'food_cost_vnd',estimated_cost::text,
   'gross_profit_vnd',null,'food_cost_rate',null,'complete',false,
   'complete_product_count',complete_count,'product_count',row_count);
 end if;
 return jsonb_build_object('available',true,'period_start',p_start,'period_end',p_end,
  'basis','recipe_and_effective_material_prices_on_each_posted_sale_date',
  'rows',rows_result,'totals',totals_result,'updated_at',now());
end $$;
revoke all on function public.food_cost_report(date,date) from public,anon;
grant execute on function public.food_cost_report(date,date) to authenticated;

notify pgrst,'reload schema';
commit;
