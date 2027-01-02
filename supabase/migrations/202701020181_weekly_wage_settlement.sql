begin;
set local lock_timeout='5s';
-- KH-02. What one employee is still owed for the days of a month up to p_through.
-- The monthly allowance belongs to the month as a whole, so it joins only when the month is complete.
create function private.payroll_due_through(p_employee uuid,p_month date,p_through date) returns bigint language sql stable security definer set search_path='' as $$
 select (coalesce((select sum(round((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60*p.hourly_rate_vnd)+coalesce(a.net,0))
   from public.attendance_shifts s join public.attendance_pay_snapshots p on p.shift_id=s.id
   left join lateral(select sum(case when kind in('daily','support') then amount_vnd else -amount_vnd end) net from public.attendance_allowances where shift_id=s.id and kind in('daily','support','advance','deduction')) a on true
   where s.employee_id=p_employee and s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p_month and p_through),0)
  +case when p_through>=(p_month+interval '1 month -1 day')::date then coalesce((select amount_vnd from public.employee_monthly_allowances where employee_id=p_employee and month=p_month order by revision desc limit 1),0) else 0 end
  -coalesce((select sum(amount_vnd) from public.payroll_advances where employee_id=p_employee and payroll_month=p_month and status='posted'),0))::bigint
$$;
revoke all on function private.payroll_due_through(uuid,date,date) from public,anon,authenticated;

do $patch$
declare definition text;step record;begin
 for step in select * from(values
  -- A weekly payment is an advance that names its week: cash out, lower balance, no extra staff cost.
  -- The last week of a month may be paid early in the next month.
  ('private.submit_entry(text,date,jsonb,uuid,uuid)',$old$if advance_month<>date_trunc('month',advance_month)::date or advance_month<>first_day then raise exception 'INVALID_ENTRY';end if;$old$,
   $new$if advance_month<>date_trunc('month',advance_month)::date or (advance_month<>first_day and not(p_input ? 'week_end' and advance_month=(first_day-interval '1 month')::date)) then raise exception 'INVALID_ENTRY';end if;$new$),
  ('private.submit_entry(text,date,jsonb,uuid,uuid)',$old$then raise exception 'PAYROLL_MONTH_POSTED';end if;
 insert into public.payroll_advances($old$,
   $new$then raise exception 'PAYROLL_MONTH_POSTED';end if;
 if p_input ? 'week_end' then
  if p_date>(now() at time zone 'Asia/Ho_Chi_Minh')::date or (p_input->>'week_end')::date is null or date_trunc('month',(p_input->>'week_end')::date)::date<>advance_month then raise exception 'INVALID_ENTRY';end if;
  if amount>private.payroll_due_through((p_input->>'employee_id')::uuid,advance_month,(p_input->>'week_end')::date) then raise exception 'WEEKLY_PAY_EXCEEDS_DUE';end if;
 end if;
 insert into public.payroll_advances($new$),
  ('private.submit_entry(text,date,jsonb,uuid,uuid)',$old$'Ứng lương · '||employee_name$old$,
   $new$case when p_input ? 'week_end' then 'Trả lương tuần · ' else 'Ứng lương · ' end||employee_name$new$),
  ('private.reverse_entry(uuid)',$old$ if exists(select 1 from public.payroll_periods p join public.payroll_lines pl on pl.period_id=p.id join public.cash_ledger c on c.payroll_line_id=pl.id and c.effective where p.status='posted' and p.starts_on<=date_trunc('month',j.business_date)::date and p.ends_on>=date_trunc('month',j.business_date)::date) then raise exception 'UNDO_PAYROLL_PAYMENT_FIRST';end if;
 update public.payroll_periods set status='reversed' where status='posted' and starts_on<=date_trunc('month',j.business_date)::date and ends_on>=date_trunc('month',j.business_date)::date;
 update public.payroll_advances$old$,
   $new$ if exists(select 1 from public.payroll_advances pa join public.payroll_periods p on p.starts_on<=pa.payroll_month and p.ends_on>=pa.payroll_month join public.payroll_lines pl on pl.period_id=p.id join public.cash_ledger c on c.payroll_line_id=pl.id and c.effective where pa.id=d and p.status='posted') then raise exception 'UNDO_PAYROLL_PAYMENT_FIRST';end if;
 update public.payroll_periods p set status='reversed' from public.payroll_advances pa where pa.id=d and p.status='posted' and p.starts_on<=pa.payroll_month and p.ends_on>=pa.payroll_month;
 update public.payroll_advances$new$),
  -- The payroll table needs the wages already paid, and which advances were weekly payments.
  ('public.entry_workspace(text,date)',$old$'note',pa.note,'journal_id',j.id)$old$,$new$'note',pa.note,'week_end',j.input->>'week_end','journal_id',j.id)$new$),
  ('public.entry_workspace(text,date)',$old$if p_module='payroll' then result=result||jsonb_build_object('advances',$old$,
   $new$if p_module='payroll' then result=result||jsonb_build_object('payments',(select coalesce(jsonb_agg(jsonb_build_object('employee_id',pl.employee_id,'paid_on',c.occurred_on,'amount_vnd',c.amount_vnd::text) order by c.occurred_on),'[]') from public.payroll_periods p join public.payroll_lines pl on pl.period_id=p.id join public.cash_ledger c on c.payroll_line_id=pl.id where p.status='posted' and p.starts_on=date_trunc('month',p_date)::date and c.effective and c.direction='out' and c.reverses_id is null))||jsonb_build_object('advances',$new$)
 )v(signature,old,new) loop
  definition=pg_get_functiondef(step.signature::regprocedure);
  if (length(definition)-length(replace(definition,step.old,'')))/length(step.old)<>1 then raise exception 'WEEKLY_WAGE_PATCH_MISMATCH: % %',step.signature,left(step.old,60);end if;
  execute replace(definition,step.old,step.new);
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
