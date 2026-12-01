-- Read-only input audit for Food cost. Run in Supabase SQL Editor; not a
-- migration. Edit the three dates to the month/date shown in the dashboard.
-- Return both result grids. This script reads tables only; it does not call
-- permission-checked RPCs or change business data.
with params as (
  select date '2026-11-01' as period_start,
         date '2026-11-30' as period_end,
         date '2026-11-30' as cost_date
), posted_sales as (
  select l.product_id,
         sum(l.sold) as sold_quantity,
         sum(l.returned) as returned_quantity,
         sum(l.store_borne) as store_borne_quantity,
         count(*) as sales_line_count,
         count(l.net_revenue_vnd) as priced_line_count,
         sum(l.net_revenue_vnd) as net_revenue_vnd
  from public.sales_documents d
  join public.sales_lines l on l.document_id=d.id
  cross join params x
  where d.status='posted' and d.sold_on between x.period_start and x.period_end
  group by l.product_id
), product_links as (
  select p.id product_id,p.code product_code,p.name product_name,p.sale_unit,
         coalesce(s.sold_quantity,0) sold_quantity,
         coalesce(s.returned_quantity,0) returned_quantity,
         coalesce(s.store_borne_quantity,0) store_borne_quantity,
         s.net_revenue_vnd,
         coalesce(s.sales_line_count=s.priced_line_count,false) revenue_complete,
         explicit.link_id,explicit.link_effective_from,
         coalesce(explicit.version_id,auto.version_id) recipe_version_id,
         coalesce(explicit.quantity,auto.quantity) output_quantity_per_product,
         coalesce(explicit.recipe_code,auto.recipe_code) recipe_code,
         coalesce(explicit.recipe_name,auto.recipe_name) recipe_name,
         coalesce(explicit.recipe_status,auto.recipe_status) recipe_status,
         coalesce(explicit.recipe_effective_from,auto.recipe_effective_from) recipe_effective_from,
         coalesce(explicit.recipe_output_quantity,auto.recipe_output_quantity) recipe_output_quantity,
         case when explicit.version_id is not null then 'explicit_link'
              when auto.version_id is not null then 'same_product_code_auto_link'
              else 'no_recipe_link' end link_source
  from public.products p
  left join posted_sales s on s.product_id=p.id
  cross join params x
  left join lateral (
    select l.id link_id,l.effective_from link_effective_from,
           l.recipe_version_id version_id,l.output_quantity_per_product quantity,
           r.code recipe_code,r.name recipe_name,v.status recipe_status,
           v.effective_from recipe_effective_from,v.output_quantity recipe_output_quantity
    from public.product_recipe_links l
    join public.recipe_versions v on v.id=l.recipe_version_id
    join public.recipes r on r.id=v.recipe_id
    where l.product_id=p.id and l.effective_from<=x.cost_date
    order by l.effective_from desc,l.created_at desc limit 1
  ) explicit on true
  left join lateral (
    select v.id version_id,
           coalesce((select nullif(cs.source_data->>'productQuantity','')::numeric
                     from private.catalog_sources cs
                     where cs.entity='recipe:source' and cs.entity_id=v.id
                     order by cs.recorded_at desc limit 1),1::numeric) quantity,
           r.code recipe_code,r.name recipe_name,v.status recipe_status,
           v.effective_from recipe_effective_from,v.output_quantity recipe_output_quantity
    from public.recipes r
    join public.recipe_versions v on v.recipe_id=r.id
    where r.code=p.code and r.kind='product' and not r.archived
      and v.status='published' and v.effective_from<=x.cost_date
    order by v.effective_from desc,v.revision desc limit 1
  ) auto on explicit.version_id is null
  where coalesce(s.sales_line_count,0)>0
     or (p.published and not p.archived)
)
select product_code,product_name,sale_unit,
       sold_quantity,returned_quantity,store_borne_quantity,
       net_revenue_vnd,revenue_complete,
       link_source,link_id,link_effective_from,
       recipe_code,recipe_name,recipe_version_id,recipe_status,
       recipe_effective_from,recipe_output_quantity,
       output_quantity_per_product
from product_links
order by product_code;

-- Ingredients and effective price/conversion evidence for every selected
-- product recipe, including nested sub-recipes.
with recursive params as (
  select date '2026-11-30' as cost_date
), linked_products as (
  select p.id product_id,p.code product_code,p.name product_name,
         coalesce(explicit.version_id,auto.version_id) root_version_id,
         coalesce(explicit.quantity,auto.quantity) output_quantity_per_product
  from public.products p cross join params x
  left join lateral (
    select l.recipe_version_id version_id,l.output_quantity_per_product quantity
    from public.product_recipe_links l
    where l.product_id=p.id and l.effective_from<=x.cost_date
    order by l.effective_from desc,l.created_at desc limit 1
  ) explicit on true
  left join lateral (
    select v.id version_id,
           coalesce((select nullif(cs.source_data->>'productQuantity','')::numeric
                     from private.catalog_sources cs
                     where cs.entity='recipe:source' and cs.entity_id=v.id
                     order by cs.recorded_at desc limit 1),1::numeric) quantity
    from public.recipes r join public.recipe_versions v on v.recipe_id=r.id
    where r.code=p.code and r.kind='product' and not r.archived
      and v.status='published' and v.effective_from<=x.cost_date
    order by v.effective_from desc,v.revision desc limit 1
  ) auto on explicit.version_id is null
), recipe_tree(product_id,product_code,product_name,root_version_id,version_id,depth,path) as (
  select p.product_id,p.product_code,p.product_name,p.root_version_id,
         p.root_version_id,0,array[p.root_version_id]::uuid[]
  from linked_products p where p.root_version_id is not null
  union all
  select t.product_id,t.product_code,t.product_name,t.root_version_id,
         i.child_version_id,t.depth+1,t.path||i.child_version_id
  from recipe_tree t
  join public.recipe_items i on i.recipe_version_id=t.version_id
  where i.child_version_id is not null and not i.child_version_id=any(t.path)
), ingredient_rows as (
  select t.product_code,t.product_name,t.root_version_id,t.depth,
         root.status root_status,root.effective_from root_effective_from,
         root.output_quantity root_batch_quantity,
         ri.recipe_version_id,ri.id recipe_item_id,ri.quantity recipe_quantity,
         iu.code recipe_unit,ri.material_id,ri.child_version_id,
         m.code material_code,m.name material_name,m.usage_unit_id,
         usage_unit.code usage_unit,
         resolution.id resolution_id,resolution.effective_from price_effective_from,
         resolution.amount price_amount,resolution.verification price_verification,
         resolution.basis_unit_id price_basis_unit_id,
         basis_unit.code price_basis_unit,resolution.issue price_issue,
         resolution.formula_verified,resolution.formula_quantity,
         formula_unit.code formula_unit,resolution.package_verified,
         resolution.package_quantity,package_unit.code package_unit,
         content_unit.code package_content_unit,
         legacy.id legacy_price_id,legacy.amount legacy_price_amount,
         legacy.verification legacy_price_verification,
         legacy.basis_unit_id legacy_basis_unit_id,
         legacy_basis.code legacy_basis_unit
  from recipe_tree t
  join public.recipe_versions root on root.id=t.root_version_id
  join public.recipe_items ri on ri.recipe_version_id=t.version_id
  left join public.material_units iu on iu.id=ri.unit_id
  left join public.materials m on m.id=ri.material_id
  left join public.material_units usage_unit on usage_unit.id=m.usage_unit_id
  cross join params x
  left join lateral (
    select mr.* from public.material_resolutions mr
    where mr.material_id=m.id and mr.effective_from<=x.cost_date
    order by mr.effective_from desc,mr.revision desc limit 1
  ) resolution on ri.material_id is not null
  left join public.material_units basis_unit on basis_unit.id=resolution.basis_unit_id
  left join public.material_units formula_unit on formula_unit.id=resolution.formula_unit_id
  left join public.material_units package_unit on package_unit.id=resolution.package_unit_id
  left join public.material_units content_unit on content_unit.id=resolution.package_content_unit_id
  left join lateral (
    select mp.* from public.material_prices mp
    where mp.material_id=m.id and mp.effective_from<=x.cost_date
      and (mp.effective_to is null or mp.effective_to>=x.cost_date)
      and resolution.id is null
    order by mp.effective_from desc,mp.id desc limit 1
  ) legacy on true
  left join public.material_units legacy_basis on legacy_basis.id=legacy.basis_unit_id
  where ri.material_id is not null
)
select product_code,product_name,root_version_id,root_status,root_effective_from,
       root_batch_quantity,recipe_version_id,recipe_item_id,depth,
       recipe_quantity,recipe_unit,material_code,material_name,usage_unit,
       coalesce(price_amount,legacy_price_amount) as effective_price_amount,
       coalesce(price_verification,legacy_price_verification) as price_verification,
       coalesce(price_basis_unit,legacy_basis_unit) as price_basis_unit,
       price_effective_from,price_issue,
       formula_verified,formula_quantity,formula_unit,
       package_verified,package_quantity,package_unit,package_content_unit
from ingredient_rows
order by product_code,depth,material_code;
