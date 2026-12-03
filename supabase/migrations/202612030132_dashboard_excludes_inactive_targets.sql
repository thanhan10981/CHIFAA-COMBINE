begin;

-- Deleted targets remain in targets as inactive rows for history/audit.
-- They must not be returned as effective dashboard thresholds.
do $$
declare definition text;
begin
 select pg_get_functiondef('public.dashboard_summary(date)'::regprocedure) into definition;
 if position('where p.starts_on<=p_date and p.ends_on>=p_date' in definition)>0 then
  execute replace(definition,
   'where p.starts_on<=p_date and p.ends_on>=p_date',
   'where t.active and p.starts_on<=p_date and p.ends_on>=p_date');
 elsif position('where t.active and p.starts_on<=p_date and p.ends_on>=p_date' in definition)=0 then
  raise exception 'DASHBOARD_TARGET_QUERY_NOT_FOUND';
 end if;
end $$;

notify pgrst,'reload schema';
commit;
