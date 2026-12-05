begin;
set local lock_timeout='5s';

-- 1. Department-level default hourly pay rate (personal employee_pay_rates still override).
alter table public.departments add column if not exists hourly_rate_vnd bigint check(hourly_rate_vnd is null or hourly_rate_vnd>=0);

-- 2. Standalone payroll advances (recorded on Bảng lương, auto-posted to cash_ledger,
-- reflected immediately in Chi phí nhân sự without double-counting earned shifts).
create table public.payroll_advances (
 id uuid primary key default gen_random_uuid(),
 employee_id uuid not null references public.employees(id),
 payroll_month date not null check(payroll_month=date_trunc('month',payroll_month)::date),
 advanced_on date not null,
 amount_vnd bigint not null check(amount_vnd>0),
 account_id uuid not null references public.bank_accounts(id),
 note text not null check(length(trim(note)) between 3 and 2000),
 status text not null default 'posted' check(status in ('posted','reversed')),
 version bigint not null default 1 check(version>0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 created_by uuid references auth.users(id),
 updated_by uuid references auth.users(id)
);
create index payroll_advances_month_idx on public.payroll_advances(payroll_month,status,employee_id);
create index payroll_advances_date_idx on public.payroll_advances(advanced_on,status,employee_id);

alter table public.payroll_advances enable row level security;
revoke all on public.payroll_advances from public,anon,authenticated;
grant select on public.payroll_advances to authenticated;
create policy payroll_advances_read on public.payroll_advances for select to authenticated using((select private.can('payroll','view')));
insert into private.table_modules values('payroll_advances','payroll') on conflict do nothing;
create trigger payroll_advances_audit before insert or update or delete on public.payroll_advances for each row execute function private.record_change('payroll');

create function private.payroll_advance_status_only() returns trigger language plpgsql set search_path='' as $$
begin
 if TG_OP='DELETE' or old.status<>'posted' or new.status<>'reversed'
    or (to_jsonb(new)-array['status','version','updated_at','updated_by']) is distinct from (to_jsonb(old)-array['status','version','updated_at','updated_by']) then
  raise exception 'PAYROLL_ADVANCE_IMMUTABLE';
 end if;
 return new;
end $$;
revoke all on function private.payroll_advance_status_only() from public,anon,authenticated;
create trigger payroll_advances_immutable before update or delete on public.payroll_advances for each row execute function private.payroll_advance_status_only();

alter table public.cash_ledger add column if not exists payroll_advance_id uuid references public.payroll_advances(id);
alter table public.cash_ledger drop constraint if exists cash_ledger_one_source;
alter table public.cash_ledger add constraint cash_ledger_one_source check(
 num_nonnulls(receipt_id,expense_id,loan_payment_id,payroll_line_id,attendance_shift_id,payroll_advance_id,reverses_id)<=1
);
create unique index if not exists cash_payroll_advance_effective on public.cash_ledger(payroll_advance_id)
 where payroll_advance_id is not null and effective;

-- 3. Allow departments.hourly_rate_vnd in save_catalog (guarded by payroll:create+approve)
-- and expose effective rate in commercial_catalog (masked without payroll:view).
do $catalog_patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.save_catalog(text,uuid,bigint,jsonb,uuid)'::regprocedure) into definition;
 old_fragment='when ''departments'' then module=''employees''; columns=array[''code'',''name''];';
 new_fragment='when ''departments'' then module=''employees''; columns=array[''code'',''name'',''hourly_rate_vnd''];';
 if strpos(definition,old_fragment)=0 then raise exception 'SAVE_CATALOG_DEPT_COLS_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='if jsonb_typeof(p_input)<>''object''';
 new_fragment='if p_table=''departments'' and p_input ? ''hourly_rate_vnd'' and not (private.can(''payroll'',''create'') and private.can(''payroll'',''approve'')) then raise exception ''FORBIDDEN_PAYROLL''; end if;'||E'\n '||old_fragment;
 if strpos(definition,old_fragment)=0 then raise exception 'SAVE_CATALOG_DEPT_PERM_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;

 select pg_get_functiondef('private.commercial_catalog(text,date,text,text,integer,integer)'::regprocedure) into definition;
 old_fragment='select e.*,d.code department_code,d.name department_name,pay.hourly_vnd::text,';
 new_fragment='select e.*,d.code department_code,d.name department_name,case when private.can(''payroll'',''view'') then coalesce(pay.hourly_vnd,d.hourly_rate_vnd)::text end hourly_vnd,';
 if strpos(definition,old_fragment)=0 then raise exception 'COMMERCIAL_CATALOG_DEPT_PAY_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;
end $catalog_patch$;

-- 4. Allow payroll_advance action in entry_module, submit_entry, reverse_entry,
-- and fall back to departments.hourly_rate_vnd in attendance.
create or replace function private.entry_module(p_action text) returns text language sql immutable set search_path='' as $$
 select case p_action
  when 'sale' then 'sales'
  when 'attendance' then 'attendance'
  when 'target' then 'targets'
  when 'loan' then 'loans'
  when 'loan_payment' then 'loans'
  when 'debt' then 'receivables'
  when 'payable' then 'receivables'
  when 'payable_payment' then 'receivables'
  when 'receipt' then 'payments'
  when 'cash' then 'cash'
  when 'expense' then 'expenses'
  when 'payroll' then 'payroll'
  when 'payroll_advance' then 'payroll'
  when 'wage_payment' then 'payroll'
 end
$$;

do $entry_patch$
declare definition text; old_fragment text; new_fragment text;
begin
 -- Patch private.post_attendance fallback to departments.hourly_rate_vnd
 select pg_get_functiondef('private.post_attendance(uuid,timestamptz,timestamptz,integer,uuid)'::regprocedure) into definition;
 old_fragment='declare cached jsonb; employee public.employees; pay public.employee_pay_rates; shift_id uuid; department text; business_date date;';
 new_fragment='declare cached jsonb; employee public.employees; pay public.employee_pay_rates; dept_rate bigint; effective_rate bigint; shift_id uuid; department text; business_date date;';
 if strpos(definition,old_fragment)=0 then raise exception 'POST_ATTENDANCE_DECL_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='select code into department from public.departments where id=employee.department_id;';
 new_fragment='select code,hourly_rate_vnd into department,dept_rate from public.departments where id=employee.department_id;';
 if strpos(definition,old_fragment)=0 then raise exception 'POST_ATTENDANCE_DEPT_RATE_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='if pay.id is null then raise exception ''PAY_RATE_MISSING'';end if;';
 new_fragment='effective_rate=coalesce(pay.hourly_vnd,dept_rate); if effective_rate is null then raise exception ''PAY_RATE_MISSING'';end if;';
 if strpos(definition,old_fragment)=0 then raise exception 'POST_ATTENDANCE_RATE_CHECK_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='values(shift_id,pay.hourly_vnd,pay.hourly_vnd,0);';
 new_fragment='values(shift_id,effective_rate,effective_rate,0);';
 if strpos(definition,old_fragment)=0 then raise exception 'POST_ATTENDANCE_SNAPSHOT_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;

 -- Patch private.submit_entry: department rate fallback + payroll_advance action
 select pg_get_functiondef('private.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure) into definition;
 old_fragment='home_rate bigint;pay public.employee_pay_rates;';
 new_fragment='home_rate bigint;effective_rate bigint;advance_month date;employee_name text;pay public.employee_pay_rates;';
 if strpos(definition,old_fragment)=0 then raise exception 'SUBMIT_ENTRY_DECL_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='if prior.action<>p_action or (case when p_action=''target'' then date_trunc(''month'',prior.business_date)::date<>first_day else prior.business_date<>p_date end) or exists(select 1 from public.entry_journal where replaces_id=p_previous) then raise exception ''VERSION_CONFLICT'';end if;';
 new_fragment='if prior.action<>p_action or (case when p_action in(''target'',''payroll_advance'') then date_trunc(''month'',prior.business_date)::date<>first_day else prior.business_date<>p_date end) or exists(select 1 from public.entry_journal where replaces_id=p_previous) then raise exception ''VERSION_CONFLICT'';end if;';
 if strpos(definition,old_fragment)=0 then raise exception 'SUBMIT_ENTRY_PREV_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='if pay.id is null then raise exception ''PAY_RATE_MISSING_FOR_DEPARTMENT'';end if;';
 new_fragment='effective_rate=coalesce(pay.hourly_vnd,(select d.hourly_rate_vnd from public.departments d where d.id=selected_department_id)); if effective_rate is null then raise exception ''PAY_RATE_MISSING_FOR_DEPARTMENT'';end if;';
 if strpos(definition,old_fragment)=0 then raise exception 'SUBMIT_ENTRY_ATTENDANCE_RATE_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='home_rate=null;if home_department=department then home_rate=pay.hourly_vnd;elsif home_department is not null then select r.hourly_vnd into home_rate from public.employee_pay_rates r join public.departments d on d.id=r.department_id where r.employee_id=(p_input->>''employee_id'')::uuid and d.code=home_department and r.effective_from<=p_date and(r.effective_to is null or r.effective_to>=p_date) order by r.effective_from desc limit 1;end if;insert into public.attendance_pay_snapshots(shift_id,hourly_rate_vnd,home_hourly_rate_vnd,default_daily_allowance_vnd) values(id,pay.hourly_vnd,home_rate,0);';
 new_fragment='home_rate=null;if home_department=department then home_rate=effective_rate;elsif home_department is not null then select coalesce((select r.hourly_vnd from public.employee_pay_rates r join public.departments d on d.id=r.department_id where r.employee_id=(p_input->>''employee_id'')::uuid and d.code=home_department and r.effective_from<=p_date and(r.effective_to is null or r.effective_to>=p_date) order by r.effective_from desc limit 1),(select d.hourly_rate_vnd from public.departments d where d.code=home_department)) into home_rate;end if;insert into public.attendance_pay_snapshots(shift_id,hourly_rate_vnd,home_hourly_rate_vnd,default_daily_allowance_vnd) values(id,effective_rate,home_rate,0);';
 if strpos(definition,old_fragment)=0 then raise exception 'SUBMIT_ENTRY_ATTENDANCE_SNAP_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='r=jsonb_build_object(''shift_id'',id,''hours'',((extract(epoch from((p_input->>''ends_at'')::timestamptz-(p_input->>''starts_at'')::timestamptz))/60-(p_input->>''break_minutes'')::integer)/60)::text);';
 new_fragment='r=jsonb_build_object(''shift_id'',id,''hourly_rate_vnd'',effective_rate::text,''hours'',((extract(epoch from((p_input->>''ends_at'')::timestamptz-(p_input->>''starts_at'')::timestamptz))/60-(p_input->>''break_minutes'')::integer)/60)::text);';
 if strpos(definition,old_fragment)=0 then raise exception 'SUBMIT_ENTRY_ATTENDANCE_RES_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='elsif p_action=''wage_payment'' then';
 new_fragment='elsif p_action=''payroll_advance'' then'||E'\n'
  ||' if not private.can(''cash'',''view'') or not private.can(''cash'',''create'') or not private.can(''cash'',''approve'') then raise exception ''ADVANCE_CASH_ACCOUNT_REQUIRED'';end if;'||E'\n'
  ||' if nullif(p_input->>''account_id'','''') is null or not exists(select 1 from public.bank_accounts where public.bank_accounts.id=(p_input->>''account_id'')::uuid and not archived) then raise exception ''ACTIVE_CASH_ACCOUNT_REQUIRED'';end if;'||E'\n'
  ||' amount=private.entry_money(p_input,''amount'');if amount<=0 then raise exception ''INVALID_MONEY'';end if;'||E'\n'
  ||' select e.name into employee_name from public.employees e where e.id=(p_input->>''employee_id'')::uuid and e.active;if employee_name is null then raise exception ''INVALID_ENTRY'';end if;'||E'\n'
  ||' advance_month=coalesce(nullif(p_input->>''payroll_month'','''')::date,first_day);'||E'\n'
  ||' if advance_month<>date_trunc(''month'',advance_month)::date or advance_month<>first_day then raise exception ''INVALID_ENTRY'';end if;'||E'\n'
  ||' perform private.assert_open(advance_month);'||E'\n'
  ||' if exists(select 1 from public.payroll_periods where starts_on<=advance_month and ends_on>=advance_month and status=''posted'') then raise exception ''PAYROLL_MONTH_POSTED'';end if;'||E'\n'
  ||' insert into public.payroll_advances(employee_id,payroll_month,advanced_on,amount_vnd,account_id,note,status) values((p_input->>''employee_id'')::uuid,advance_month,p_date,amount,(p_input->>''account_id'')::uuid,trim(p_input->>''note''),''posted'') returning public.payroll_advances.id into id;'||E'\n'
  ||' insert into public.cash_ledger(account_id,occurred_on,direction,amount_vnd,payroll_advance_id,note) values((p_input->>''account_id'')::uuid,p_date,''out'',amount,id,''Ứng lương · ''||employee_name||'' · ''||to_char(p_date,''DD/MM/YYYY'')||coalesce('' · ''||nullif(trim(p_input->>''note''),''''),'''')) returning public.cash_ledger.id into ledger;'||E'\n'
  ||' r=jsonb_build_object(''id'',id,''ledger_id'',ledger,''amount_vnd'',amount::text,''payroll_month'',advance_month);'||E'\n'
  ||' elsif p_action=''wage_payment'' then';
 if strpos(definition,old_fragment)=0 then raise exception 'SUBMIT_ENTRY_PAYROLL_ADVANCE_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;

 -- Patch public.submit_entry to validate payroll_advance cash permissions & month replacement
 select pg_get_functiondef('public.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure) into definition;
 old_fragment='if p_action=''attendance'' then';
 new_fragment='if p_action=''payroll_advance'' then'||E'\n'
  ||'  if nullif(p_input->>''account_id'','''') is null or not private.can(''cash'',''view'') or not private.can(''cash'',''create'') or not private.can(''cash'',''approve'') then raise exception ''ADVANCE_CASH_ACCOUNT_REQUIRED'';end if;'||E'\n'
  ||'  if not exists(select 1 from public.bank_accounts where id=(p_input->>''account_id'')::uuid and not archived) then raise exception ''ACTIVE_CASH_ACCOUNT_REQUIRED'';end if;'||E'\n'
  ||' end if;'||E'\n'
  ||' if p_action=''attendance'' then';
 if strpos(definition,old_fragment)=0 then raise exception 'PUBLIC_SUBMIT_ENTRY_ADVANCE_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='if j.action<>p_action or j.business_date<>p_date then raise exception ''VERSION_CONFLICT'';end if;';
 new_fragment='if j.action<>p_action or (case when p_action=''payroll_advance'' then date_trunc(''month'',j.business_date)::date<>date_trunc(''month'',p_date)::date else j.business_date<>p_date end) then raise exception ''VERSION_CONFLICT'';end if;';
 if strpos(definition,old_fragment)=0 then raise exception 'PUBLIC_SUBMIT_ENTRY_PREV_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;

 -- Patch private.reverse_entry to reverse payroll_advance and its cash_ledger movement
 select pg_get_functiondef('private.reverse_entry(uuid)'::regprocedure) into definition;
 old_fragment='elsif j.action=''payroll'' then';
 new_fragment='elsif j.action=''payroll_advance'' then'||E'\n'
  ||' if exists(select 1 from public.payroll_periods p join public.payroll_lines pl on pl.period_id=p.id join public.cash_ledger c on c.payroll_line_id=pl.id and c.effective where p.status=''posted'' and p.starts_on<=date_trunc(''month'',j.business_date)::date and p.ends_on>=date_trunc(''month'',j.business_date)::date) then raise exception ''UNDO_PAYROLL_PAYMENT_FIRST'';end if;'||E'\n'
  ||' update public.payroll_periods set status=''reversed'' where status=''posted'' and starts_on<=date_trunc(''month'',j.business_date)::date and ends_on>=date_trunc(''month'',j.business_date)::date;'||E'\n'
  ||' update public.payroll_advances set status=''reversed'' where id=d;'||E'\n'
  ||' elsif j.action=''payroll'' then';
 if strpos(definition,old_fragment)=0 then raise exception 'REVERSE_ENTRY_ADVANCE_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='or c.expense_id=case when j.action=''expense'' then d end';
 new_fragment='or c.expense_id=case when j.action=''expense'' then d end or c.payroll_advance_id=case when j.action=''payroll_advance'' then d end';
 if strpos(definition,old_fragment)=0 then raise exception 'REVERSE_ENTRY_CASH_ADVANCE_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;
end $entry_patch$;

-- 5. Monthly payroll calculation includes standalone payroll_advances (deducted once per employee)
create or replace function private.entry_payroll(p_month date) returns jsonb language sql stable security definer set search_path='' as $$
 with by_rate as(
  select s.employee_id,s.department_snapshot department,p.hourly_rate_vnd,
   sum((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60) hours,
   sum(round((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60*p.hourly_rate_vnd)) base,
   sum(coalesce(a.allowance,0)) allowance,sum(coalesce(a.advance,0)) advance,sum(coalesce(a.deduction,0)) deduction,
   bool_or(s.department_snapshot is distinct from coalesce(s.home_department_snapshot,s.department_snapshot)) role_changed
  from public.attendance_shifts s join public.attendance_pay_snapshots p on p.shift_id=s.id
  left join lateral(select sum(amount_vnd) filter(where kind in('daily','support')) allowance,sum(amount_vnd) filter(where kind='advance') advance,sum(amount_vnd) filter(where kind='deduction') deduction from public.attendance_allowances where shift_id=s.id) a on true
  where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date>=p_month and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date<(p_month+interval '1 month')
  group by s.employee_id,s.department_snapshot,p.hourly_rate_vnd
 ),shifts as(
  select employee_id,department,sum(hours) hours,sum(base) base,
   jsonb_agg(jsonb_build_object('hourly_vnd',hourly_rate_vnd::text,'hours',hours::text) order by hourly_rate_vnd) rate_details,
   bool_or(role_changed) role_changed,sum(allowance) allowance,sum(advance) advance,sum(deduction) deduction
  from by_rate group by employee_id,department
 ),standalone_advances as(
  select employee_id,sum(amount_vnd) advance_vnd
  from public.payroll_advances where status='posted' and payroll_month=p_month
  group by employee_id
 ),combined as(
  select employee_id,department,hours,base,rate_details,role_changed,allowance,advance,deduction from shifts
  union all
  select sa.employee_id,coalesce(d.code,'') department,0::numeric hours,0::numeric base,'[]'::jsonb rate_details,false role_changed,0::numeric allowance,0::numeric advance,0::numeric deduction
  from standalone_advances sa
  join public.employees e on e.id=sa.employee_id
  left join public.departments d on d.id=e.department_id
  where not exists(select 1 from shifts sh where sh.employee_id=sa.employee_id)
 ),monthly as(
  select distinct on(employee_id) employee_id,amount_vnd from public.employee_monthly_allowances where month=p_month order by employee_id,revision desc
 ),numbered as(
  select *,row_number() over(partition by employee_id order by department) n from combined
 ),rows as(
  select s.employee_id,e.code,e.name,s.department,(select d.name from public.departments d where d.code=s.department) department_name,
   s.role_changed,s.rate_details,s.hours::text,s.base::text base_vnd,
   (s.allowance+case when s.n=1 then coalesce(m.amount_vnd,0) else 0 end)::text allowance_vnd,
   (s.advance+case when s.n=1 then coalesce(pa.advance_vnd,0) else 0 end)::text advance_vnd,
   s.deduction::text deduction_vnd,
   (s.base+s.allowance+case when s.n=1 then coalesce(m.amount_vnd,0) else 0 end-(s.advance+case when s.n=1 then coalesce(pa.advance_vnd,0) else 0 end)-s.deduction)::text payable_vnd
  from numbered s join public.employees e on e.id=s.employee_id
  left join monthly m on m.employee_id=s.employee_id
  left join standalone_advances pa on pa.employee_id=s.employee_id
 ) select coalesce(jsonb_agg(to_jsonb(rows) order by department,code),'[]') from rows
$$;

create or replace function private.entry_payroll_version(p_month date) returns text language sql stable security definer set search_path='' as $$
 select md5(private.entry_payroll(p_month)::text
  ||coalesce((select string_agg(id::text||':'||version::text||':'||status,',' order by id) from public.attendance_shifts where (starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p_month and (p_month+interval '1 month -1 day')::date),'')
  ||coalesce((select string_agg(id::text,',' order by id) from public.employee_monthly_allowances where month=p_month),'')
  ||coalesce((select string_agg(id::text||':'||version::text||':'||status,',' order by id) from public.payroll_advances where payroll_month=p_month),''))
$$;

-- 6. Expose department rates & shift rates in attendance workspace,
-- and standalone advances + employee/account options in payroll workspace.
do $workspace_patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('private.entry_workspace(text,date)'::regprocedure) into definition;
 old_fragment='if private.can(''employees'',''view'') then options=options||jsonb_build_object(''employees'',(select coalesce(jsonb_agg(jsonb_build_object(''id'',e.id,''code'',e.code,''name'',e.name,''department'',d.code) order by e.code),''[]'') from public.employees e left join public.departments d on d.id=e.department_id where e.active));end if;';
 new_fragment='if private.can(''employees'',''view'') then options=options||jsonb_build_object(''employees'',(select coalesce(jsonb_agg(jsonb_build_object(''id'',e.id,''code'',e.code,''name'',e.name,''department'',d.code) order by e.code),''[]'') from public.employees e left join public.departments d on d.id=e.department_id where e.active),''departments'',(select coalesce(jsonb_agg(jsonb_build_object(''id'',d.id,''code'',d.code,''name'',d.name,''hourly_rate_vnd'',case when private.can(''payroll'',''view'') then d.hourly_rate_vnd::text end) order by d.code),''[]'') from public.departments d));'||E'\n'
  ||'  if private.can(''payroll'',''view'') then options=options||jsonb_build_object(''pay_rates'',(select coalesce(jsonb_agg(jsonb_build_object(''employee_id'',r.employee_id,''department_id'',r.department_id,''department_code'',d.code,''hourly_vnd'',r.hourly_vnd::text)),''[]'') from (select distinct on(x.employee_id,x.department_id) x.employee_id,x.department_id,x.hourly_vnd from public.employee_pay_rates x where x.department_id is not null and x.effective_from<=p_date and(x.effective_to is null or x.effective_to>=p_date) order by x.employee_id,x.department_id,x.effective_from desc) r join public.departments d on d.id=r.department_id)); end if;'||E'\n'
  ||' end if;';
 if strpos(definition,old_fragment)=0 then raise exception 'PRIVATE_WORKSPACE_ATTENDANCE_OPTS_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='select coalesce(jsonb_agg(to_jsonb(t)),''[]'') into rows from(select s.id,e.code,e.name,s.department_snapshot department,s.starts_at,s.ends_at,s.break_minutes,((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)::text hours from public.attendance_shifts s join public.employees e on e.id=s.employee_id where s.status=''posted'' and(s.starts_at at time zone ''Asia/Ho_Chi_Minh'')::date=p_date order by s.starts_at limit 200) t;';
 new_fragment='select coalesce(jsonb_agg(to_jsonb(t)),''[]'') into rows from(select s.id,e.code,e.name,s.department_snapshot department,s.starts_at,s.ends_at,s.break_minutes,((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)::text hours,case when private.can(''payroll'',''view'') then p.hourly_rate_vnd::text end hourly_rate_vnd,case when private.can(''payroll'',''view'') then round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)::text end base_vnd from public.attendance_shifts s join public.employees e on e.id=s.employee_id left join public.attendance_pay_snapshots p on p.shift_id=s.id where s.status=''posted'' and(s.starts_at at time zone ''Asia/Ho_Chi_Minh'')::date=p_date order by s.starts_at limit 200) t;';
 if strpos(definition,old_fragment)=0 then raise exception 'PRIVATE_WORKSPACE_ATTENDANCE_ROWS_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='l.payroll_line_id,l.reverses_id';
 new_fragment='l.payroll_line_id,l.attendance_shift_id,l.payroll_advance_id,l.reverses_id';
 if strpos(definition,old_fragment)=0 then raise exception 'PRIVATE_WORKSPACE_CASH_COLS_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='rows=private.entry_payroll(first_day);';
 new_fragment='if private.can(''employees'',''view'') then options=options||jsonb_build_object(''employees'',(select coalesce(jsonb_agg(jsonb_build_object(''id'',e.id,''code'',e.code,''name'',e.name,''department'',d.code) order by e.code),''[]'') from public.employees e left join public.departments d on d.id=e.department_id where e.active),''departments'',(select coalesce(jsonb_agg(jsonb_build_object(''id'',d.id,''code'',d.code,''name'',d.name,''hourly_rate_vnd'',d.hourly_rate_vnd::text) order by d.code),''[]'') from public.departments d));end if;'||E'\n'||' rows=private.entry_payroll(first_day);';
 if strpos(definition,old_fragment)=0 then raise exception 'PRIVATE_WORKSPACE_PAYROLL_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;

 select pg_get_functiondef('public.entry_workspace(text,date)'::regprocedure) into definition;
 old_fragment='coalesce(z->''result''->>''id'',z->''result''->>''ledger_id'')=c.id::text';
 new_fragment='((z->>''action'' is distinct from ''payroll_advance'' and coalesce(z->''result''->>''id'',z->''result''->>''ledger_id'')=c.id::text)';
 if strpos(definition,old_fragment)=0 then raise exception 'PUBLIC_WORKSPACE_CASH_JOURNAL_MISMATCH'; end if;
 -- Wrap inside existing parentheses cleanly: replace the inner condition only
 old_fragment='where not(z->>''voided'')::boolean and(coalesce(z->''result''->>''id'',z->''result''->>''ledger_id'')=c.id::text';
 new_fragment='where not(z->>''voided'')::boolean and z->>''action''<>''payroll_advance'' and(coalesce(z->''result''->>''id'',z->''result''->>''ledger_id'')=c.id::text';
 if strpos(definition,old_fragment)=0 then raise exception 'PUBLIC_WORKSPACE_CASH_JOURNAL_MISMATCH2'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='if p_module=''payroll'' then result=result||jsonb_build_object(''shifts'',';
 new_fragment='if p_module=''payroll'' then result=result||jsonb_build_object(''advances'',(select coalesce(jsonb_agg(jsonb_build_object(''id'',pa.id,''employee_id'',pa.employee_id,''employee_code'',e.code,''employee_name'',e.name,''payroll_month'',pa.payroll_month,''advanced_on'',pa.advanced_on,''amount_vnd'',pa.amount_vnd::text,''account_id'',pa.account_id,''account_name'',case when private.can(''cash'',''view'') then ba.name end,''note'',pa.note,''journal_id'',j.id) order by pa.advanced_on desc,pa.created_at desc),''[]'') from public.payroll_advances pa join public.employees e on e.id=pa.employee_id left join public.bank_accounts ba on ba.id=pa.account_id left join public.entry_journal j on j.action=''payroll_advance'' and j.result->>''id''=pa.id::text where pa.status=''posted'' and pa.payroll_month=date_trunc(''month'',p_date)::date))||jsonb_build_object(''shifts'',';
 if strpos(definition,old_fragment)=0 then raise exception 'PUBLIC_WORKSPACE_PAYROLL_ADVANCES_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;
end $workspace_patch$;

-- 7. Reporting integration: standalone payroll advances appear immediately in
-- Chi phí nhân sự (staff_vnd) and 4a (advance_vnd) without double-counting earned shifts.
do $reports_patch$
declare definition text; old_fragment text; new_fragment text;
begin
 -- 7a. executive_finance_summary(date,date)
 select pg_get_functiondef('public.executive_finance_summary(date,date)'::regprocedure) into definition;
 old_fragment=$old$select count(*)::integer,count(p.shift_id)::integer,
   coalesce(sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)+coalesce(a.allowance,0)),0),
   coalesce(sum(a.advance),0)
   into line_count,priced_line_count,staff_cost,staff_advance
   from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id
   left join lateral(select sum(amount_vnd) filter(where kind in('daily','support')) allowance,
    sum(amount_vnd) filter(where kind='advance') advance from public.attendance_allowances where shift_id=s.id) a on true
   where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p_start and p_end;$old$;
 new_fragment=$new$select count(*)::integer,count(p.shift_id)::integer
   into line_count,priced_line_count
   from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id
   where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p_start and p_end;
  with shift_emp as (
   select s.employee_id,
    coalesce(sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)+coalesce(a.allowance,0)),0) earned_vnd,
    coalesce(sum(a.advance),0) shift_adv_vnd
   from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id
   left join lateral(select sum(amount_vnd) filter(where kind in('daily','support')) allowance,
    sum(amount_vnd) filter(where kind='advance') advance from public.attendance_allowances where shift_id=s.id) a on true
   where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p_start and p_end
   group by s.employee_id
  ), standalone_emp as (
   select pa.employee_id,coalesce(sum(pa.amount_vnd),0) adv_vnd
   from public.payroll_advances pa
   where pa.status='posted' and pa.advanced_on between p_start and p_end
   group by pa.employee_id
  ), merged_emp as (
   select coalesce(se.employee_id,sa.employee_id) employee_id,
    coalesce(se.earned_vnd,0) earned_vnd,
    coalesce(se.shift_adv_vnd,0) shift_adv_vnd,
    coalesce(sa.adv_vnd,0) standalone_adv_vnd
   from shift_emp se full join standalone_emp sa using(employee_id)
  )
  select coalesce(sum(greatest(earned_vnd,shift_adv_vnd+standalone_adv_vnd)),0),
   coalesce(sum(shift_adv_vnd+standalone_adv_vnd),0)
  into staff_cost,staff_advance from merged_emp;$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'EXEC_FINANCE_STAFF_ADV_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;

 -- 7b. dashboard_summary(date)
 select pg_get_functiondef('public.dashboard_summary(date)'::regprocedure) into definition;
 old_fragment=$old$select case when count(*)=0 and coalesce(produced,0)=0 then 0
   when count(*)=0 then null
   when count(p.shift_id)=count(*) then sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)+coalesce(a.allowance,0)) end
   into staff_estimate
  from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id
  left join lateral(select sum(amount_vnd) filter(where kind in('daily','support')) allowance from public.attendance_allowances where shift_id=s.id) a on true
  where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date=p_date;$old$;
 new_fragment=$new$if exists(select 1 from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date=p_date and p.shift_id is null) then
   staff_estimate=null;
  elsif not exists(select 1 from public.attendance_shifts s where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date=p_date) and coalesce(produced,0)>0 then
   staff_estimate=null;
  else
   with shift_emp as (
    select s.employee_id,
     coalesce(sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)+coalesce(a.allowance,0)),0) earned_vnd,
     coalesce(sum(a.advance),0) shift_adv_vnd
    from public.attendance_shifts s join public.attendance_pay_snapshots p on p.shift_id=s.id
    left join lateral(select sum(amount_vnd) filter(where kind in('daily','support')) allowance,
     sum(amount_vnd) filter(where kind='advance') advance from public.attendance_allowances where shift_id=s.id) a on true
    where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date=p_date
    group by s.employee_id
   ), standalone_emp as (
    select pa.employee_id,coalesce(sum(pa.amount_vnd),0) adv_vnd
    from public.payroll_advances pa where pa.status='posted' and pa.advanced_on=p_date
    group by pa.employee_id
   ), merged_emp as (
    select coalesce(se.earned_vnd,0) earned_vnd,coalesce(se.shift_adv_vnd,0) shift_adv_vnd,coalesce(sa.adv_vnd,0) standalone_adv_vnd
    from shift_emp se full join standalone_emp sa using(employee_id)
   )
   select coalesce(sum(greatest(earned_vnd,shift_adv_vnd+standalone_adv_vnd)),0) into staff_estimate from merged_emp;
  end if;$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'DASHBOARD_SUMMARY_STAFF_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;

 -- 7c. dashboard_period_summary(date,date)
 select pg_get_functiondef('public.dashboard_period_summary(date,date)'::regprocedure) into definition;
 old_fragment='food numeric; labor numeric; staff numeric;';
 new_fragment='food numeric; labor numeric; staff numeric; staff_advance numeric;';
 if strpos(definition,old_fragment)=0 then raise exception 'DASHBOARD_PERIOD_DECL_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='if all_costs_complete then';
 new_fragment='if all_costs_complete and private.can(''payroll'',''view'') and private.can(''attendance'',''view'') then'||E'\n'
  ||'  with shift_emp as ('||E'\n'
  ||'   select s.employee_id,coalesce(sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)+coalesce(a.allowance,0)),0) earned_vnd,coalesce(sum(a.advance),0) shift_adv_vnd'||E'\n'
  ||'   from public.attendance_shifts s join public.attendance_pay_snapshots p on p.shift_id=s.id'||E'\n'
  ||'   left join lateral(select sum(amount_vnd) filter(where kind in(''daily'',''support'')) allowance,sum(amount_vnd) filter(where kind=''advance'') advance from public.attendance_allowances where shift_id=s.id) a on true'||E'\n'
  ||'   where s.status=''posted'' and (s.starts_at at time zone ''Asia/Ho_Chi_Minh'')::date between p_start and p_end group by s.employee_id'||E'\n'
  ||'  ), standalone_emp as ('||E'\n'
  ||'   select pa.employee_id,coalesce(sum(pa.amount_vnd),0) adv_vnd from public.payroll_advances pa where pa.status=''posted'' and pa.advanced_on between p_start and p_end group by pa.employee_id'||E'\n'
  ||'  ), merged_emp as ('||E'\n'
  ||'   select coalesce(se.earned_vnd,0) earned_vnd,coalesce(se.shift_adv_vnd,0) shift_adv_vnd,coalesce(sa.adv_vnd,0) standalone_adv_vnd from shift_emp se full join standalone_emp sa using(employee_id)'||E'\n'
  ||'  )'||E'\n'
  ||'  select coalesce(sum(greatest(earned_vnd,shift_adv_vnd+standalone_adv_vnd)),0),coalesce(sum(shift_adv_vnd+standalone_adv_vnd),0) into staff,staff_advance from merged_emp;'||E'\n'
  ||' end if;'||E'\n'
  ||' if all_costs_complete then';
 if strpos(definition,old_fragment)=0 then raise exception 'DASHBOARD_PERIOD_STAFF_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='''staff_vnd'',case when all_costs_complete then staff::text end,''interest_paid_vnd'',';
 new_fragment='''staff_vnd'',case when all_costs_complete then staff::text end,''advance_vnd'',case when all_costs_complete then staff_advance::text end,''interest_paid_vnd'',';
 if strpos(definition,old_fragment)=0 then raise exception 'DASHBOARD_PERIOD_OUT_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;
end $reports_patch$;

-- 8. Payroll advance evidence includes both shift advances and standalone payroll advances.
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

 with shift_evidence as(
  select 'shift'::text source,
   (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date business_date,
   e.code employee_code,e.name employee_name,s.department_snapshot department,
   (select d.name from public.departments d where d.code=s.department_snapshot) department_name,
   round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)::numeric base_vnd,
   coalesce(a.allowance_vnd,0)::numeric allowance_vnd,a.advance_vnd::numeric,a.deduction_vnd::numeric,
   (round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)::numeric+coalesce(a.allowance_vnd,0)::numeric-a.advance_vnd::numeric-a.deduction_vnd::numeric) remaining_vnd,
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
 ), payroll_evidence as(
  select 'payroll'::text source,
   pa.advanced_on business_date,
   e.code employee_code,e.name employee_name,coalesce(d.code,'') department,d.name department_name,
   null::numeric base_vnd,0::numeric allowance_vnd,pa.amount_vnd::numeric advance_vnd,0::numeric deduction_vnd,
   null::numeric remaining_vnd,
   c.id cash_ledger_id,c.amount_vnd cash_amount_vnd,c.occurred_on cash_date,c.direction cash_direction,
   c.effective cash_effective,ba.name cash_account
  from public.payroll_advances pa
  join public.employees e on e.id=pa.employee_id
  left join public.departments d on d.id=e.department_id
  left join public.cash_ledger c on c.payroll_advance_id=pa.id and c.effective
  left join public.bank_accounts ba on cash_visible and ba.id=c.account_id
  where pa.status='posted' and pa.advanced_on between p_start and p_end
 ), evidence as(
  select * from shift_evidence
  union all
  select * from payroll_evidence
 )
 select coalesce(sum(advance_vnd),0),coalesce(jsonb_agg(jsonb_build_object(
   'source',source,'date',business_date,'employee_code',employee_code,'employee_name',employee_name,
   'department',department,'department_name',department_name,
   'base_vnd',base_vnd::text,'allowance_vnd',allowance_vnd::text,'advance_vnd',advance_vnd::text,
   'deduction_vnd',deduction_vnd::text,'remaining_vnd',remaining_vnd::text,
   'cash_ledger_id',case when cash_visible then cash_ledger_id::text else null end,
   'cash_amount_vnd',case when cash_visible then cash_amount_vnd::text else null end,
   'cash_date',case when cash_visible then cash_date else null end,
   'cash_direction',case when cash_visible then cash_direction else null end,
   'cash_effective',case when cash_visible then cash_effective else null end,
   'cash_account',case when cash_visible then cash_account else null end
  ) order by business_date,employee_code,source),'[]'::jsonb)
  into total_vnd,rows from evidence;
 return jsonb_build_object('start',p_start,'end',p_end,'total_vnd',total_vnd::text,'cash_visible',cash_visible,'rows',rows);
end $$;

revoke all on function public.payroll_advance_evidence(date,date) from public,anon;
grant execute on function public.payroll_advance_evidence(date,date) to authenticated;

notify pgrst,'reload schema';
commit;
