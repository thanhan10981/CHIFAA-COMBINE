begin;
set local lock_timeout='5s';

create or replace function public.payroll_advance_evidence(p_start date,p_end date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 rows jsonb;
 total_vnd numeric;
 cash_visible boolean;
begin
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
   or p_end<p_start or p_end-p_start>3660 then raise exception 'INVALID_DASHBOARD_PERIOD'; end if;
 if not private.can('payroll','view') or not private.can('attendance','view') then raise exception 'FORBIDDEN'; end if;
 cash_visible=private.can('cash','view');

 with evidence as(
  select (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date business_date,
   e.code employee_code,e.name employee_name,s.department_snapshot department,
   round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)::numeric base_vnd,
   coalesce(a.allowance_vnd,0)::numeric allowance_vnd,a.advance_vnd::numeric,a.deduction_vnd::numeric,
   c.id cash_ledger_id,c.amount_vnd cash_amount_vnd,c.occurred_on cash_date,c.direction cash_direction,
   c.effective cash_effective,ba.name cash_account
  from public.attendance_shifts s
  join public.employees e on e.id=s.employee_id
  join public.attendance_pay_snapshots p on p.shift_id=s.id
  join lateral(
   select coalesce(sum(amount_vnd) filter(where kind in('daily','support')),0) allowance_vnd,
   coalesce(sum(amount_vnd) filter(where kind='advance'),0) advance_vnd,
   coalesce(sum(amount_vnd) filter(where kind='deduction'),0) deduction_vnd
   from public.attendance_allowances where shift_id=s.id
  ) a on true
  left join public.cash_ledger c on c.attendance_shift_id=s.id and c.effective
  left join public.bank_accounts ba on cash_visible and ba.id=c.account_id
  where s.status='posted' and a.advance_vnd>0
   and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p_start and p_end
 )
 select coalesce(sum(advance_vnd),0),coalesce(jsonb_agg(jsonb_build_object(
   'date',business_date,'employee_code',employee_code,'employee_name',employee_name,'department',department,
   'base_vnd',base_vnd::text,'allowance_vnd',allowance_vnd::text,'advance_vnd',advance_vnd::text,
   'deduction_vnd',deduction_vnd::text,'remaining_vnd',(base_vnd+allowance_vnd-advance_vnd-deduction_vnd)::text,
   'cash_ledger_id',case when cash_visible then cash_ledger_id::text else null end,
   'cash_amount_vnd',case when cash_visible then cash_amount_vnd::text else null end,
   'cash_date',case when cash_visible then cash_date else null end,
   'cash_direction',case when cash_visible then cash_direction else null end,
   'cash_effective',case when cash_visible then cash_effective else null end,
   'cash_account',case when cash_visible then cash_account else null end
  ) order by business_date,employee_code),'[]'::jsonb)
  into total_vnd,rows from evidence;
 return jsonb_build_object('start',p_start,'end',p_end,'total_vnd',total_vnd::text,'cash_visible',cash_visible,'rows',rows);
end $$;

revoke all on function public.payroll_advance_evidence(date,date) from public,anon;
grant execute on function public.payroll_advance_evidence(date,date) to authenticated;
notify pgrst,'reload schema';
commit;
