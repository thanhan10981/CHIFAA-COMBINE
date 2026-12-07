begin;
set local lock_timeout='5s';

-- A production batch without an attendance entry on the same date must not
-- erase otherwise recorded payroll for the whole period. Calculate from the
-- posted wages, allowances and advances that exist; do not synthesize wages
-- for the unattended date.
do $patch$
declare
 definition text;
 marker_position integer;
 null_position integer;
 if_position integer;
 end_position integer;
 reverse_position integer;
begin
 select pg_get_functiondef('public.executive_finance_summary(date,date)'::regprocedure)
 into definition;

 reverse_position=strpos(reverse(definition),reverse('staff_cost=null;'));
 if reverse_position=0 then
  raise exception 'EXECUTIVE_PAYROLL_STAFF_NULL_NOT_FOUND';
 end if;
 null_position=length(definition)-reverse_position-length('staff_cost=null;')+2;

 -- The guard's production_batches reference is the nearest one before the
 -- final staff_cost=NULL fallback. Earlier production references validate COGS.
 reverse_position=strpos(
  reverse(substr(definition,1,null_position)),
  reverse('public.production_batches'));
 if reverse_position=0 then
  raise exception 'EXECUTIVE_PAYROLL_PRODUCTION_GUARD_NOT_FOUND';
 end if;
 marker_position=null_position-reverse_position-length('public.production_batches')+2;

 -- Find the nearest enclosing IF EXISTS before this unique source marker.
 reverse_position=strpos(
  reverse(substr(definition,1,marker_position)),
  reverse('if exists'));
 if reverse_position=0 then
  raise exception 'EXECUTIVE_PAYROLL_PRODUCTION_IF_NOT_FOUND';
 end if;
 if_position=marker_position-reverse_position-length('if exists')+2;

 -- The guard has no PL/pgSQL block inside it, so its first END IF is the end.
 end_position=marker_position+strpos(substr(definition,marker_position),'end if;')+length('end if;')-2;
 if end_position<marker_position or if_position<1 then
  raise exception 'EXECUTIVE_PAYROLL_PRODUCTION_GUARD_END_NOT_FOUND';
 end if;

 definition=substr(definition,1,if_position-1)||substr(definition,end_position+1);
 execute definition;
end $patch$;

revoke all on function public.executive_finance_summary(date,date) from public,anon;
grant execute on function public.executive_finance_summary(date,date) to authenticated;
notify pgrst,'reload schema';
commit;
