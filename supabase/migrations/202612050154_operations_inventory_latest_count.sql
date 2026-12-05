begin;
set local lock_timeout='5s';

-- Operations inventory uses the most recent posted physical count per item.
-- Missing count lines remain unknown; they are never converted into zero stock.
create or replace function public.operations_inventory_overview(p_date date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 result jsonb;
 material_rows jsonb;
 groups_result jsonb;
 totals_result jsonb;
 material_value numeric;
 finished_value numeric;
 total_value numeric;
 material_complete boolean;
 finished_complete boolean;
 total_complete boolean;
 material_items bigint;
 finished_items bigint;
 finished_unvalued_items bigint;
 finished_negative_items bigint;
 finished_evidence jsonb;
 low_items bigint;
 total_minimum_count bigint;
 ingredient_warehouse_id uuid;
 ingredient_warehouse_count integer;
 can_materials boolean;
 can_inventory boolean;
 can_counts boolean;
 can_production boolean;
 can_products boolean;
 can_recipes boolean;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN';end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE';end if;
 can_materials=private.can('materials','view');
 can_inventory=private.can('inventory','view');
 can_counts=private.can('counts','view');
 can_production=private.can('production','view');
 can_products=private.can('products','view');
 can_recipes=private.can('recipes','view');

 select count(*)::integer into ingredient_warehouse_count
 from public.warehouses w where w.kind='ingredient' and w.active;
 if ingredient_warehouse_count=1 then
  select w.id into ingredient_warehouse_id from public.warehouses w where w.kind='ingredient' and w.active;
 end if;
 with material_base as(
  select case when m.category='packaging' then 'packaging' else 'materials' end group_key,
         m.minimum_quantity,
         m.id material_id,m.code,m.name,u.code unit_code,
         counted.quantity,
         counted.counted_on,
         counted.count_id,
         case when can_inventory and can_counts and ingredient_warehouse_id is not null then material_price.id end price_source_id,
         case when can_inventory and can_counts and ingredient_warehouse_id is not null and m.usage_unit_id is not null
           then private.confirmed_unit_cost(m.id,m.usage_unit_id,p_date) end unit_cost
  from public.materials m
  left join public.material_units u on u.id=m.usage_unit_id
  left join lateral(
   select c.id count_id,c.counted_on,l.counted_quantity quantity
   from public.stock_counts c
   join public.stock_count_lines l on l.count_id=c.id and l.material_id=m.id
   where can_inventory and can_counts and ingredient_warehouse_id is not null
    and c.warehouse_id=ingredient_warehouse_id and c.status='posted' and c.counted_on<=p_date
   order by c.counted_on desc,c.created_at desc,c.id desc limit 1
  ) counted on true
  left join lateral(select p.id from private.effective_material_price(m.id,p_date) p) material_price on true
  where can_materials and not m.archived
 ),material_summary as(
  select group_key,count(*)::bigint item_count,
         count(*) filter(where minimum_quantity is not null)::bigint minimum_count,
         case when count(*) filter(where minimum_quantity is not null)=0 then null
              when count(*) filter(where minimum_quantity is not null and quantity is null)>0 then null
              else count(*) filter(where minimum_quantity is not null and quantity<minimum_quantity)::bigint end below_minimum,
         count(*) filter(where quantity is null)::bigint unknown_quantity,
         count(*) filter(where quantity is not null and quantity<>0 and unit_cost is null)::bigint unvalued_items,
         max(counted_on) last_count_date,
         coalesce(jsonb_agg(jsonb_build_object(
           'kind','material_count','item_id',material_id,'code',code,'name',name,'unit',unit_code,
           'date',counted_on,'quantity',quantity::text,'unit_cost_vnd',unit_cost::text,
           'value_vnd',case when quantity=0 then '0' when quantity is not null and unit_cost is not null then round(quantity*unit_cost)::text end,
           'source_id',count_id,'price_source_id',price_source_id
         ) order by code),'[]'::jsonb) evidence,
         case when can_inventory and can_counts and ingredient_warehouse_id is not null
                and count(*) filter(where quantity is null or (quantity<>0 and unit_cost is null))=0
              then coalesce(sum(case when quantity=0 then 0::numeric
                                     when quantity is not null and unit_cost is not null then round(quantity*unit_cost) end),0) end inventory_value,
         can_materials and can_inventory and can_counts and ingredient_warehouse_id is not null
           and count(*) filter(where quantity is null or (quantity<>0 and unit_cost is null))=0 valuation_complete
  from material_base group by group_key
 ),material_totals as(
  select count(*) filter(where minimum_quantity is not null)::bigint minimum_count,
         case when count(*) filter(where minimum_quantity is not null)=0 then null
              when count(*) filter(where minimum_quantity is not null and quantity is null)>0 then null
              else count(*) filter(where minimum_quantity is not null and quantity<minimum_quantity)::bigint end below_minimum
  from material_base
 ),buckets as(select unnest(array['materials','packaging']) group_key),assembled as(
  select b.group_key,
         case when can_materials then coalesce(s.item_count,0) end item_count,
         case when can_inventory and can_counts and ingredient_warehouse_id is not null then s.below_minimum end below_minimum,
         case when can_inventory and can_counts and ingredient_warehouse_id is not null then coalesce(s.unknown_quantity,0) end unknown_quantity,
         case when can_inventory and can_counts and ingredient_warehouse_id is not null then coalesce(s.unvalued_items,0) end unvalued_items,
         case when can_materials then coalesce(s.minimum_count,0) end minimum_count,
         case when can_inventory and can_counts and ingredient_warehouse_id is not null
           then case when s.group_key is null then 0 else s.inventory_value end end inventory_value,
         case when can_materials and can_inventory and can_counts then coalesce(s.evidence,'[]'::jsonb) else '[]'::jsonb end evidence,
         case when can_materials then s.last_count_date end last_count_date,
         can_materials and can_inventory and can_counts and ingredient_warehouse_id is not null
           and coalesce(s.valuation_complete,true) valuation_complete
  from buckets b left join material_summary s using(group_key)
 )
 select coalesce(jsonb_agg(jsonb_build_object(
    'key',group_key,'label',case group_key when 'materials' then 'Nguyên liệu' else 'Bao bì' end,
    'item_count',item_count,'inventory_value_vnd',inventory_value::text,'share_percent',null,
    'below_minimum_count',below_minimum,'minimum_threshold_count',minimum_count,'last_count_date',last_count_date,
    'evidence',evidence,
    'unknown_quantity_count',unknown_quantity,'unvalued_item_count',unvalued_items,
    'valuation_complete',valuation_complete,'available',can_materials and can_inventory and can_counts and ingredient_warehouse_id is not null
  ) order by case group_key when 'materials' then 1 else 2 end),'[]'::jsonb),
  coalesce(sum(inventory_value),0),bool_and(valuation_complete),
  case when can_materials then coalesce(sum(item_count),0) end,
  (select below_minimum from material_totals),
  (select minimum_count from material_totals)
 into material_rows,material_value,material_complete,material_items,low_items,total_minimum_count from assembled;

 with product_base as(
  select p.id,p.code,p.name,p.sale_unit,
         case when can_production then private.finished_goods_balance(p.id,p_date)-coalesce(waste.quantity,0) end quantity,
         chosen.recipe_version_id,chosen.quantity_per_product
  from public.products p
  left join lateral(
   select l.recipe_version_id,l.output_quantity_per_product quantity_per_product
   from public.product_recipe_links l join public.recipe_versions v on v.id=l.recipe_version_id
   where l.product_id=p.id and l.effective_from<=p_date and v.status='published' and v.effective_from<=p_date
   order by l.effective_from desc,l.created_at desc limit 1
  ) explicit_link on true
  left join lateral(
   select v.id recipe_version_id,
          coalesce((select nullif(s.source_data->>'productQuantity','')::numeric
                    from private.catalog_sources s where s.entity='recipe:source' and s.entity_id=v.id
                    order by s.recorded_at desc limit 1),1::numeric) quantity_per_product
   from public.recipes r join public.recipe_versions v on v.recipe_id=r.id
   where r.code=p.code and r.kind='product' and not r.archived and v.status='published' and v.effective_from<=p_date
     and explicit_link.recipe_version_id is null
   order by v.effective_from desc,v.revision desc limit 1
  ) auto_link on true
  cross join lateral(select coalesce(explicit_link.recipe_version_id,auto_link.recipe_version_id) recipe_version_id,
    coalesce(explicit_link.quantity_per_product,auto_link.quantity_per_product) quantity_per_product) chosen
  left join lateral(
   select coalesce(sum(w.quantity),0) quantity
   from public.production_waste w
   join public.production_batch_lines l on l.id=w.batch_line_id and l.product_id=p.id
   join public.production_batches b on b.id=l.batch_id and b.status='posted'
   where coalesce(b.delivery_date,b.produced_on)<=p_date
  ) waste on true
  where can_products and not p.archived
 ),product_costs as(
  select p.*,
   case when can_recipes and can_materials and p.recipe_version_id is not null and p.quantity>0
     then public.recipe_cost(p.recipe_version_id,p.quantity_per_product,p_date) end recipe_cost
  from product_base p
 ),product_values as(
  select *,case when quantity=0 then 0::numeric
           when quantity>0 and coalesce((recipe_cost->>'complete')::boolean,false) then
           round(quantity*(recipe_cost->>'total_vnd')::numeric)
        end inventory_value
  from product_costs
 ),finished_summary as(
  select count(*)::bigint item_count,
         count(*) filter(where quantity>0)::bigint stocked_items,
         count(*) filter(where quantity<0)::bigint negative_stock_items,
         count(*) filter(where quantity>0 and inventory_value is null)::bigint unvalued_items,
         coalesce(jsonb_agg(jsonb_build_object(
           'kind','finished_good','item_id',id,'code',code,'name',name,'unit',sale_unit,
           'date',p_date,'quantity',quantity::text,
           'unit_cost_vnd',case when coalesce((recipe_cost->>'complete')::boolean,false) then (recipe_cost->>'total_vnd') end,
           'value_vnd',inventory_value::text,'source_id',recipe_version_id,'price_source_id',null
         ) order by code),'[]'::jsonb) evidence,
         case when can_production and can_products and can_recipes and can_materials
                and count(*) filter(where quantity is null or quantity<0 or inventory_value is null)=0
              then coalesce(sum(inventory_value),0) end inventory_value,
         can_production and can_products and can_recipes and can_materials
           and count(*) filter(where quantity is null or quantity<0 or inventory_value is null)=0 valuation_complete
  from product_values
 )
 select case when can_products then coalesce(s.item_count,0) end,
        s.inventory_value,s.valuation_complete,s.unvalued_items,s.negative_stock_items,s.evidence
 into finished_items,finished_value,finished_complete,finished_unvalued_items,finished_negative_items,finished_evidence
 from finished_summary s;

 total_complete=material_complete and finished_complete;
 if total_complete then total_value=material_value+finished_value;end if;

 select coalesce(jsonb_agg(
   jsonb_set(g,'{share_percent}',case when total_complete and total_value>0 and (g->>'inventory_value_vnd') is not null
     then to_jsonb(round((g->>'inventory_value_vnd')::numeric*100/total_value,1)::text) else 'null'::jsonb end)
   order by ord),'[]'::jsonb)
 into groups_result
 from (
  select value g,ordinality ord from jsonb_array_elements(material_rows) with ordinality
  union all
  select jsonb_build_object(
    'key','finished_goods','label','Thành phẩm',
    'item_count',finished_items,'inventory_value_vnd',finished_value::text,'share_percent',null,
    'below_minimum_count',null,'minimum_threshold_count',null,'last_count_date',null,'evidence',finished_evidence,
    'unknown_quantity_count',case when can_production then 0 else null end,
    'unvalued_item_count',case when can_production and can_products and can_recipes and can_materials then finished_unvalued_items else null end,
    'negative_stock_item_count',case when can_production and can_products then finished_negative_items else null end,
    'valuation_complete',finished_complete,
    'available',can_production and can_products
  ),3
 ) g;

 select jsonb_build_object(
   'item_count',case when can_materials and can_products then material_items+finished_items
                     when can_materials then material_items when can_products then finished_items end,
   'inventory_value_vnd',total_value::text,
   'share_percent',case when total_complete and total_value>0 then '100.0' end,
   'below_minimum_count',low_items,
   'minimum_threshold_count',case when can_materials then total_minimum_count end,
   'valuation_complete',total_complete
 ) into totals_result;

 result=jsonb_build_object(
  'date',p_date,
  'available',jsonb_build_object('materials',can_materials,'inventory',can_inventory,'counts',can_counts,
    'production',can_production,'products',can_products,'recipes',can_recipes,
    'valuation',can_inventory and can_counts and can_materials and can_production and can_products and can_recipes,
    'ingredient_warehouse',ingredient_warehouse_count=1),
  'warehouse_issue',case when ingredient_warehouse_count=1 then null else 'Cần đúng một kho nguyên liệu đang hoạt động để tính tồn vật tư.' end,
  'groups',groups_result,'totals',totals_result,
  'method',jsonb_build_object(
    'materials','Số đếm đã ghi nhận gần nhất theo từng mặt hàng × đơn giá vật tư đã xác minh tại ngày xem.',
    'finished_goods','Sản lượng tốt (đã trừ lỗi) + điều chỉnh − giao/bán − hao hụt sản xuất; định giá theo giá vốn công thức hiệu lực ngày xem.',
    'missing_value','Giữ trống giá trị và tỷ trọng nếu thiếu số đếm, đơn giá đã xác minh hoặc công thức đầy đủ.'
  ),'checked_at',now()
 );
 return result;
end $$;

revoke all on function public.operations_inventory_overview(date) from public,anon;
grant execute on function public.operations_inventory_overview(date) to authenticated;
notify pgrst,'reload schema';
commit;
