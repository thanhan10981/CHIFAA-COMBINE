begin;
set local lock_timeout='5s';

-- Expose office/management labor from the same attendance/pay snapshots as
-- total staff cost, without mixing it into production labor.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.dashboard_summary(date)'::regprocedure) into definition;

 old_fragment='staff_estimate numeric; interest_paid numeric;';
 new_fragment='staff_estimate numeric; interest_paid numeric; management_labor numeric;';
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'DASHBOARD_MANAGEMENT_LABOR_DECLARATION_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 old_fragment=$old$if private.can('loans','view') then select coalesce(sum(interest_vnd),0) into interest_paid from public.loan_payments where active and paid_on=p_date;end if;$old$;
 new_fragment=$new$if private.can('payroll','view') and private.can('attendance','view') then
  select case when count(*)>0 and count(p.shift_id)=count(*)
    then sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)+coalesce(a.allowance,0)) end
   into management_labor
  from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id
  left join lateral(select sum(amount_vnd) filter(where kind in('daily','support')) allowance from public.attendance_allowances where shift_id=s.id) a on true
  where s.status='posted' and s.department_snapshot='VP' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date=p_date;
 end if;
 if private.can('loans','view') then select coalesce(sum(interest_vnd),0) into interest_paid from public.loan_payments where active and paid_on=p_date;end if;$new$;
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'DASHBOARD_MANAGEMENT_LABOR_QUERY_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 old_fragment=$old$'staff_cost_estimate_vnd',staff_estimate::text,$old$;
 new_fragment=$new$'staff_cost_estimate_vnd',staff_estimate::text,'management_labor_estimate_vnd',management_labor::text,$new$;
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'DASHBOARD_MANAGEMENT_LABOR_OUTPUT_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;
 execute definition;
end
$patch$;

notify pgrst,'reload schema';
commit;
