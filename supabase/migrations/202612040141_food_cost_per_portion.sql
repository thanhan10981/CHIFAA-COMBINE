begin;
set local lock_timeout='5s';

-- Return a single current recipe cost for one sellable product quantity.
-- Period totals remain historically costed day by day; this point-in-time cost
-- is used only for the per-portion/per-sellable-unit comparison column.
create or replace function private.product_food_cost_at(p_product uuid,p_date date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare product_code text; version_id uuid; version_status text; quantity_per_product numeric;
begin
 select code into product_code from public.products where id=p_product;
 if product_code is null then return jsonb_build_object('complete',false,'issue','PRODUCT_NOT_FOUND');end if;

 select l.recipe_version_id,v.status,l.output_quantity_per_product
 into version_id,version_status,quantity_per_product
 from public.product_recipe_links l
 join public.recipe_versions v on v.id=l.recipe_version_id
 where l.product_id=p_product and l.effective_from<=p_date
 order by l.effective_from desc,l.created_at desc limit 1;

 if version_id is null then
  select v.id,v.status,
    coalesce((select nullif(s.source_data->>'productQuantity','')::numeric
      from private.catalog_sources s where s.entity='recipe:source' and s.entity_id=v.id
      order by s.recorded_at desc limit 1),1::numeric)
  into version_id,version_status,quantity_per_product
  from public.recipes r join public.recipe_versions v on v.recipe_id=r.id
  where r.code=product_code and r.kind='product' and not r.archived
    and v.status='published' and v.effective_from<=p_date
  order by v.effective_from desc,v.revision desc limit 1;
 end if;

 if version_id is null then return jsonb_build_object('complete',false,'issue','RECIPE_LINK_MISSING');end if;
 if version_status<>'published' then return jsonb_build_object('complete',false,'issue','RECIPE_NOT_PUBLISHED');end if;
 if quantity_per_product is null or quantity_per_product<=0 then return jsonb_build_object('complete',false,'issue','PRODUCT_RECIPE_QUANTITY_MISSING');end if;
 return public.recipe_cost(version_id,quantity_per_product,p_date);
end $$;
revoke all on function private.product_food_cost_at(uuid,date) from public,anon,authenticated;

-- Keep the current period's aggregate and rate unchanged. Replace only the
-- per-sellable-unit column with recipe cost for the selected reference date.
create or replace function public.food_cost_report_at(p_start date,p_end date,p_as_of date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; rows_result jsonb;
begin
 if p_as_of is null or not isfinite(p_as_of) or p_as_of<p_start or p_as_of>p_end then
  raise exception 'INVALID_FOOD_COST_REFERENCE_DATE';
 end if;
 result=public.food_cost_report(p_start,p_end);
 if coalesce((result->>'available')::boolean,false) then
  select coalesce(jsonb_agg(x.value||jsonb_build_object(
    'food_cost_per_quantity_vnd',case when unit_cost.result->>'complete'='true'
      then unit_cost.result->>'total_vnd' end
   ) order by x.ordinality),'[]'::jsonb)
  into rows_result
  from jsonb_array_elements(coalesce(result->'rows','[]'::jsonb)) with ordinality x(value,ordinality)
  left join lateral(select private.product_food_cost_at((x.value->>'product_id')::uuid,p_as_of) result) unit_cost on true;
  result=jsonb_set(result,'{rows}',rows_result,true)||jsonb_build_object('unit_cost_as_of',p_as_of);
 end if;
 return result;
end $$;
revoke all on function public.food_cost_report_at(date,date,date) from public,anon;
grant execute on function public.food_cost_report_at(date,date,date) to authenticated;

notify pgrst,'reload schema';
commit;
