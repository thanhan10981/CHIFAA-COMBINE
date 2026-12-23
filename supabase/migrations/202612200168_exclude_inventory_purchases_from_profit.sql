begin;
set local lock_timeout='5s';

-- KH-05/07/08/10. Purchases fund inventory. Production issues already
-- contribute to food cost. Keep the expense and cash ledger intact.
-- dashboard_period_summary aggregates dashboard_summary for each day.
do $patch$
declare
 target regprocedure;
 definition text;
 anchor constant text := 'from public.expenses e join public.expense_categories c on c.code=e.category';
 replacement constant text := anchor || ' and e.category <> ''purchase''';
begin
 foreach target in array array[
  'public.executive_finance_summary(date,date)'::regprocedure,
  'public.dashboard_summary(date)'::regprocedure
 ] loop
  definition := pg_get_functiondef(target);
  if position(replacement in definition)>0 then continue; end if;
  if array_length(string_to_array(definition,anchor),1) is distinct from 2 then
   raise exception 'Unexpected expense aggregation in %',target;
  end if;
  execute replace(definition,anchor,replacement);
 end loop;
end $patch$;
commit;
