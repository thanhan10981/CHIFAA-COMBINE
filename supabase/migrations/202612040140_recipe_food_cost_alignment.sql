begin;
set local lock_timeout='5s';

-- Keep the recipe workspace's linked-product cost on the exact per-sale
-- quantity and price date used by the historical operations food-cost report.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.recipe_detail(uuid,date)'::regprocedure) into definition;
 old_fragment='where l.recipe_version_id=p_version';
 new_fragment=old_fragment||' and l.effective_from<=p_date';
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'RECIPE_DETAIL_LINK_DATE_PATCH_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;
 old_fragment=$old$'quantity',l.output_quantity_per_product::text$old$;
 new_fragment=$new$'quantity',l.output_quantity_per_product::text,
   'food_cost',case when private.can('materials','view')
     then public.recipe_cost(p_version,l.output_quantity_per_product,p_date) end$new$;
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'RECIPE_DETAIL_LINKED_COST_PATCH_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
  execute definition;
 end if;

 select pg_get_functiondef('public.recipe_catalog(text,date,text,integer,integer)'::regprocedure) into definition;
 old_fragment='where l.recipe_version_id=v.id order by effective_from desc limit 1';
 new_fragment='where l.recipe_version_id=v.id and l.effective_from<=p_date order by l.effective_from desc,l.created_at desc limit 1';
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'RECIPE_CATALOG_LINK_DATE_PATCH_MISMATCH';end if;
  execute replace(definition,old_fragment,new_fragment);
 end if;
end $patch$;

notify pgrst,'reload schema';
commit;
