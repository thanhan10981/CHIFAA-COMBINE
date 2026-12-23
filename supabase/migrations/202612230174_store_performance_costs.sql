begin;
-- Preserve the store history joins (165), permissions and report contract.
do $patch$
declare
 body text := pg_get_functiondef('public.operations_store_performance(date)'::regprocedure);
 first_pos integer := strpos(body,'),costed as(');
 last_pos integer := strpos(body,'),sales_by_store as(');
begin
 if strpos(body,'store_cost_requests as materialized')>0 then return; end if;
 if first_pos=0 or last_pos<=first_pos or strpos(body,'public.recipe_cost(c.version_id')=0 then
  raise exception 'STORE_PERFORMANCE_COST_SHAPE_MISMATCH';
 end if;
 -- Materialize both boundaries so the planner cannot inline the expensive
 -- recursive BOM into every aggregate. Preserve exact batch rounding.
 execute left(body,first_pos-1) || $replacement$),store_cost_requests as materialized (
  select distinct version_id,business_date,output_quantity_per_product*cost_quantity quantity
  from cost_inputs
  where can_recipes and can_materials and cost_quantity>0 and version_id is not null
    and version_status='published' and output_quantity_per_product is not null
 ),store_cost_results as materialized (
  select r.*,public.recipe_cost(r.version_id,r.quantity,r.business_date) result
  from store_cost_requests r
 ),costed as(
  select c.*,
    case when c.cost_quantity=0 then 0::numeric
         when (k.result->>'complete')::boolean then (k.result->>'total_vnd')::numeric end cost_vnd,
    c.cost_quantity=0 or coalesce((k.result->>'complete')::boolean,false) cost_complete
  from cost_inputs c left join store_cost_results k
    on k.version_id=c.version_id and k.business_date=c.business_date
    and k.quantity=c.output_quantity_per_product*c.cost_quantity
    and c.version_status='published' and c.cost_quantity>0
 $replacement$ || substr(body,last_pos);
end $patch$;
commit;
