begin;
set local lock_timeout='5s';

-- Surface paid payroll advances as a detail of staff cost. Staff cost itself
-- remains gross earned payroll and is not increased by the advance payment.
do $$declare definition text;old_fragment text;new_fragment text;begin
 select pg_get_functiondef('public.executive_finance_summary(date,date)'::regprocedure) into definition;

 -- pg_get_functiondef may preserve different whitespace from migrations run
 -- through the Supabase SQL editor. Add each variable by its own declaration.
 if position('staff_advance numeric;' in definition)=0 then
  definition=regexp_replace(definition,'staff_cost\s+numeric\s*;','staff_cost numeric; staff_advance numeric;');
 end if;
 if position('monthly_staff numeric;' in definition)=0 then
  definition=regexp_replace(definition,'staff_advance\s+numeric\s*;','staff_advance numeric; monthly_staff numeric;');
 end if;
 if position('staff_advance numeric;' in definition)=0 or position('monthly_staff numeric;' in definition)=0 then
  raise exception 'ADVANCE_REPORT_DECLARATION_MISMATCH';
 end if;

 old_fragment=$old$select count(*)::integer,count(p.shift_id)::integer,
   coalesce(sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)+coalesce(a.allowance,0)),0)
   into line_count,priced_line_count,staff_cost$old$;
 new_fragment=$new$select count(*)::integer,count(p.shift_id)::integer,
   coalesce(sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)+coalesce(a.allowance,0)),0),
   coalesce(sum(a.advance),0)
   into line_count,priced_line_count,staff_cost,staff_advance$new$;
 if position(new_fragment in definition)=0 then
  if position(old_fragment in definition)=0 then raise exception 'ADVANCE_REPORT_PAYROLL_AGGREGATE_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 old_fragment=$old$select sum(amount_vnd) filter(where kind in('daily','support')) allowance from public.attendance_allowances where shift_id=s.id$old$;
 new_fragment=$new$select sum(amount_vnd) filter(where kind in('daily','support')) allowance,
    sum(amount_vnd) filter(where kind='advance') advance from public.attendance_allowances where shift_id=s.id$new$;
 if position(new_fragment in definition)=0 then
  if position(old_fragment in definition)=0 then raise exception 'ADVANCE_REPORT_ALLOWANCE_SOURCE_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 old_fragment=$old$if line_count<>priced_line_count then staff_cost=null; end if;
 else staff_cost=null; end if;$old$;
 new_fragment=$new$if line_count<>priced_line_count then staff_cost=null;
  else
   select coalesce(sum(m.amount_vnd),0) into monthly_staff from(
    select distinct on(a.employee_id,a.month) a.employee_id,a.month,a.amount_vnd
    from public.employee_monthly_allowances a
    where a.month between date_trunc('month',p_start)::date and date_trunc('month',p_end)::date
      and a.month>=p_start and (a.month+interval '1 month - 1 day')::date<=p_end
      and exists(select 1 from public.attendance_shifts s where s.status='posted' and s.employee_id=a.employee_id
       and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between a.month and (a.month+interval '1 month - 1 day')::date)
    order by a.employee_id,a.month,a.revision desc
   ) m;
   staff_cost=staff_cost+monthly_staff;
   if exists(select 1 from(
    select distinct on(a.employee_id,a.month) a.employee_id,a.month,a.amount_vnd
    from public.employee_monthly_allowances a
    where a.month between date_trunc('month',p_start)::date and date_trunc('month',p_end)::date
    order by a.employee_id,a.month,a.revision desc
   ) a where a.amount_vnd>0 and (a.month<p_start or (a.month+interval '1 month - 1 day')::date>p_end)
     and exists(select 1 from public.attendance_shifts s where s.status='posted' and s.employee_id=a.employee_id
      and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between greatest(p_start,a.month) and least(p_end,(a.month+interval '1 month - 1 day')::date))) then
    staff_cost=null;
   end if;
  end if;
  if exists(select 1 from public.production_batches b join public.production_batch_lines l on l.batch_id=b.id
    where b.status='posted' and b.produced_on between p_start and p_end and l.main_quantity+l.extra_quantity>0
     and not exists(select 1 from public.attendance_shifts s where s.status='posted'
       and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date=b.produced_on)) then
   staff_cost=null;
  end if;
 else staff_cost=null;staff_advance=null;end if;$new$;
 if position(new_fragment in definition)=0 then
  if position(old_fragment in definition)=0 then raise exception 'ADVANCE_REPORT_COMPLETENESS_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 old_fragment=$old$'staff_vnd',staff_cost::text,'interest_paid_vnd',interest_paid::text$old$;
 new_fragment=$new$'staff_vnd',staff_cost::text,'advance_vnd',staff_advance::text,'interest_paid_vnd',interest_paid::text$new$;
 if position(new_fragment in definition)=0 then
  if position(old_fragment in definition)=0 then raise exception 'ADVANCE_REPORT_OUTPUT_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;
 execute definition;
end $$;

revoke all on function public.executive_finance_summary(date,date) from public,anon;
grant execute on function public.executive_finance_summary(date,date) to authenticated;
notify pgrst,'reload schema';
commit;
