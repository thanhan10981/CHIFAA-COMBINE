-- KH-01/02/05/07/08/09/10. Management cost dates and actual cash dates.
begin;
set local lock_timeout='5s';
-- SQL Editor may replay 172 after 173. Never reapply the old report bodies
-- over a newer model, or apply the textual patches twice.
do $install_172$
declare
 col record;
 expected record;
 existing integer=0;
 summary text;
begin
 perform pg_advisory_xact_lock(20261223,172);
 for expected in select * from (values
  ('public.expenses'::regclass,'cost_on',null::text),
  ('public.expenses'::regclass,'recognized_on','coalesce(cost_on,spent_on)'),
  ('public.loan_payments'::regclass,'interest_on',null),
  ('public.loan_payments'::regclass,'recognized_on','coalesce(interest_on,paid_on)')
 ) x(rel,field,expr) loop
  select a.atttypid,a.attgenerated,a.attnotnull,a.atthasdef,
   lower(regexp_replace(pg_get_expr(d.adbin,d.adrelid),'[[:space:]]','','g')) expr
   into col from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
   where a.attrelid=expected.rel and a.attname=expected.field and not a.attisdropped;
  if found then
   if col.atttypid<>'date'::regtype or col.attnotnull
     or (expected.expr is null and (col.attgenerated<>'' or col.atthasdef))
     or (expected.expr is not null and (col.attgenerated<>'s' or col.expr is distinct from expected.expr)) then
    raise exception 'FINANCE_172_COLUMN_MISMATCH: %.%',expected.rel,expected.field;
   end if;
   existing=existing+1;
  end if;
 end loop;
 summary=coalesce(pg_get_functiondef(to_regprocedure('public.executive_finance_summary(date,date)')),'');
 if to_regclass('private.material_purchase_documents') is not null
  or to_regclass('private.actual_cash') is not null or to_regclass('private.period_purchases') is not null
  or to_regclass('private.finance_revisions') is not null
  or to_regprocedure('public.finance_period_documents(date,date,text,integer)') is not null
  or to_regprocedure('private.cash_origin(public.cash_ledger)') is not null
  or to_regprocedure('private.post_expense_dated(uuid,date,text,bigint,text,uuid,date)') is not null
  or to_regprocedure('private.pay_loan_dated(uuid,uuid,date,bigint,bigint,uuid,date)') is not null
  or strpos(summary,'private.period_purchases')>0 then
  if existing=4 and to_regclass('private.material_purchase_documents') is not null
   and to_regclass('private.actual_cash') is not null and to_regclass('private.period_purchases') is not null
   and to_regprocedure('public.finance_period_documents(date,date,text,integer)') is not null
   and to_regprocedure('private.cash_origin(public.cash_ledger)') is not null
   and to_regprocedure('private.post_expense_dated(uuid,date,text,bigint,text,uuid,date)') is not null
   and to_regprocedure('private.pay_loan_dated(uuid,uuid,date,bigint,bigint,uuid,date)') is not null
   and strpos(summary,'private.period_purchases')>0
   and strpos(pg_get_functiondef('private.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure),'private.post_expense_dated')>0
   and strpos(pg_get_functiondef('public.post_inventory_purchase(uuid,date,jsonb,text,uuid,text,date,text,uuid)'::regprocedure),'private.material_purchase_documents')>0 then
   raise notice 'FINANCE_172_ALREADY_INSTALLED';
   return;
  end if;
  raise exception 'FINANCE_172_INCOMPLETE: Kiểm tra cấu trúc hiện có trước khi cài tiếp.';
 end if;
 execute $ddl_172$
-- Preserve historical documents. An absent allocation uses the original date
-- and is reported separately so legacy periods can be reviewed.
alter table public.expenses add column if not exists cost_on date;
alter table public.expenses add column if not exists recognized_on date generated always as (coalesce(cost_on,spent_on)) stored;
alter table public.loan_payments add column if not exists interest_on date;
alter table public.loan_payments add column if not exists recognized_on date generated always as (coalesce(interest_on,paid_on)) stored;
create index expenses_cost_period on public.expenses(recognized_on,category) where status='posted';
create index loan_interest_period on public.loan_payments(recognized_on) where active;

-- Capture the actual purchase document. No inference from notes, amounts or
-- dates. Existing successful purchase RPCs contain both exact document IDs.
create table private.material_purchase_documents(
 movement_id uuid primary key references public.inventory_movements(id),
 expense_id uuid unique references public.expenses(id),
 payable_id uuid unique references public.entry_payables(id),
 amount_vnd bigint not null check(amount_vnd>0),
 check(num_nonnulls(expense_id,payable_id)=1)
);
alter table private.material_purchase_documents enable row level security;
revoke all on private.material_purchase_documents from public,anon,authenticated;
insert into private.material_purchase_documents
select (result#>>'{receipt,movement_id}')::uuid,(result#>>'{finance,expense_id}')::uuid,
 case when result->>'payment_method'='credit' then (result#>>'{finance,id}')::uuid end,
 (result->>'amount_vnd')::bigint
from public.idempotency_keys where operation='inventory:purchase' and result is not null;

create view private.period_purchases as
 select m.id,m.moved_on,m.note,p.amount_vnd,p.payable_id,p.expense_id
 from private.material_purchase_documents p join public.inventory_movements m on m.id=p.movement_id
 where m.kind='receipt' and m.status='posted';

-- Exclude initial balances, inventory of cash and voided transfers from flows.
create view private.actual_cash as
 select l as ledger_row,l.* from public.cash_ledger l
 where l.effective and l.cash_count_id is null and l.reverses_id is null
 and not exists(select 1 from public.entry_journal j where j.action='cash'
  and j.input->>'category'='opening' and j.result->>'id'=l.id::text);
revoke all on private.period_purchases,private.actual_cash from public,anon,authenticated;
create index entry_opening_ledger on public.entry_journal((result->>'id')) where action='cash' and input->>'category'='opening';

-- Keep original grants and live validations, extending the posting routines
-- privately. Only the journal RPC accepts a different recognition date.
do $patch$
declare body text; fn text; old_call text; new_call text;
begin
 body=pg_get_functiondef('public.post_inventory_purchase(uuid,date,jsonb,text,uuid,text,date,text,uuid)'::regprocedure);
 old_call='return private.finish_request(p_key,jsonb_build_object(''receipt'',receipt';
 if strpos(body,old_call)=0 then raise exception 'PURCHASE_SOURCE_MISMATCH';end if;
 execute replace(body,old_call,$p$insert into private.material_purchase_documents(movement_id,expense_id,payable_id,amount_vnd)
  values((receipt->>'movement_id')::uuid,(finance->>'expense_id')::uuid,
   case when p_payment_method='credit' then (finance->>'id')::uuid end,total);
 $p$||old_call);

 foreach fn in array array['post_expense','pay_loan'] loop
  select pg_get_functiondef(oid) into strict body from pg_proc where pronamespace='public'::regnamespace and proname=fn;
  body=replace(body,'FUNCTION public.'||fn||'(','FUNCTION private.'||fn||'_dated(');
  body=replace(body,'p_key uuid)','p_key uuid, p_recognition date)');
  body=replace(body,'perform private.assert_open(p_date);',$p$if p_recognition is null or not isfinite(p_recognition) then raise exception 'INVALID_COST_DATE';end if;
 perform private.assert_open(p_recognition);
 perform private.assert_open(p_date);$p$);
  body=replace(body,'''date'',p_date,','''date'',p_date,''recognition'',p_recognition,');
  if fn='post_expense' then
   body=replace(body,'expenses(spent_on,','expenses(cost_on,spent_on,');
   body=replace(body,'values(p_date,p_category,','values(p_recognition,p_date,p_category,');
  else
   body=replace(body,'loan_payments(loan_id,paid_on,','loan_payments(interest_on,loan_id,paid_on,');
   body=replace(body,'values(p_loan,p_date,','values(p_recognition,p_loan,p_date,');
  end if;
  if strpos(body,'values(p_recognition,')=0 or strpos(body,'assert_open(p_recognition)')=0 then raise exception 'COST_DATE_SOURCE_MISMATCH';end if;
  execute body;
 end loop;
 body=pg_get_functiondef('private.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure);
 foreach fn in array array['post_expense','pay_loan'] loop
  old_call=substring(body from ('r=public\.'||fn||'\([^;]+;'));
  if old_call is null or strpos(old_call,'gen_random_uuid());')=0 then raise exception 'ENTRY_SOURCE_MISMATCH';end if;
  new_call=replace(old_call,'public.'||fn||'(','private.'||fn||'_dated(');
  new_call=replace(new_call,'gen_random_uuid());',$p$gen_random_uuid(),coalesce(nullif(p_input->>'recognized_on','')::date,p_date));$p$);
  body=replace(body,old_call,new_call);
 end loop;
 execute body;

 -- Do not replace an explicitly empty debt description with a generic note.
 body=pg_get_functiondef('public.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure);
 old_call='clean=coalesce(p_input,';
 if strpos(body,old_call)=0 then raise exception 'JOURNAL_NOTE_SOURCE_MISMATCH';end if;
 execute replace(body,old_call,$p$if p_action in ('debt','payable') and p_input ? 'note' and length(trim(coalesce(p_input->>'note','')))<3 then raise exception 'INVALID_DEBT_NOTE';end if;
 $p$||old_call);

 body=pg_get_functiondef('private.reverse_entry(uuid)'::regprocedure);
 old_call='perform private.assert_open(j.business_date);';
 if strpos(body,old_call)=0 then raise exception 'REVERSE_SOURCE_MISMATCH';end if;
 -- Both sides of a reversed advance are historical. Neither is new income.
 if strpos(body,'amount_vnd,reverses_id,note)')=0 or strpos(body,'''Đảo ứng lương do điều chỉnh ca ''||d')=0 then
  raise exception 'ADVANCE_REVERSAL_MISMATCH';
 end if;
 body=replace(body,'amount_vnd,reverses_id,note)','amount_vnd,reverses_id,note,effective)');
 body=replace(body,'''Đảo ứng lương do điều chỉnh ca ''||d', '''Đảo ứng lương do điều chỉnh ca ''||d,false');
 execute replace(body,old_call,old_call||$p$
 if j.action in ('expense','loan_payment') then
  perform private.assert_open(coalesce(nullif(j.input->>'recognized_on','')::date,j.business_date));
 end if;$p$);
end $patch$;
revoke all on function private.post_expense_dated(uuid,date,text,bigint,text,uuid,date),
 private.pay_loan_dated(uuid,uuid,date,bigint,bigint,uuid,date) from public,anon,authenticated;

create or replace function public.dashboard_cash_activity(p_date date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare received numeric; paid numeric;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN';end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE';end if;
 if private.can('cash','view') then
  select coalesce(sum(amount_vnd) filter(where direction='in'),0),coalesce(sum(amount_vnd) filter(where direction='out'),0)
  into received,paid from private.actual_cash where occurred_on=p_date;
 end if;
 return jsonb_build_object('date',p_date,'cash_in_vnd',received::text,'cash_out_vnd',paid::text,'cash_net_vnd',(received-paid)::text);
end $$;

CREATE OR REPLACE FUNCTION public.executive_finance_summary(p_start date, p_end date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 cash_in numeric; cash_out numeric; purchase_total numeric; unconfirmed integer; unlinked integer;
 sales_revenue numeric; sales_lines numeric; adjustment_total numeric;
 document_count integer; document_without_lines integer; line_count integer; priced_line_count integer; adjustment_count integer;
 food_cost numeric; staff_cost numeric; staff_advance numeric; interest_paid numeric; office_cost numeric; fixed_cost numeric;
 marketing_cost numeric; recovery_cost numeric; other_cost numeric; delivery_cost numeric; maintenance_cost numeric; financial_cost numeric; depreciation_cost numeric;
 has_sales boolean; has_food boolean; has_staff boolean; has_interest boolean; has_office boolean; has_fixed boolean;
 has_marketing boolean; has_recovery boolean; has_other boolean; has_depreciation boolean;
 all_costs_complete boolean; total_costs numeric; after_costs numeric;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN'; end if;
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
    or p_end<p_start or p_end-p_start>3660 then raise exception 'INVALID_DASHBOARD_PERIOD'; end if;

 has_sales=private.can('sales','view');
 if has_sales then
  select count(distinct d.id)::integer,count(distinct d.id) filter(where l.id is null)::integer,
         count(l.id)::integer,count(l.net_revenue_vnd)::integer,coalesce(sum(l.net_revenue_vnd),0)
   into document_count,document_without_lines,line_count,priced_line_count,sales_lines
   from public.sales_documents d left join public.sales_lines l on l.document_id=d.id
   where d.status='posted' and d.sold_on between p_start and p_end;
  select count(*)::integer,coalesce(sum(a.amount_vnd),0) into adjustment_count,adjustment_total
   from public.order_revenue_adjustments a where a.business_date between p_start and p_end;
  if (document_count>0 or adjustment_count>0) and document_without_lines=0 and line_count=priced_line_count then
   sales_revenue=sales_lines+adjustment_total;
  end if;
 end if;

 if private.can('cash','view') then
  select coalesce(sum(amount_vnd) filter(where direction='in'),0),coalesce(sum(amount_vnd) filter(where direction='out'),0)
  into cash_in,cash_out from private.actual_cash where occurred_on between p_start and p_end;
 end if;

 has_food=private.can('production','view') and private.can('inventory','view');
 if has_food then
  -- Management basis: charge documented purchases at receipt. Never add
  -- production consumption or supplier payments to this amount.
  select coalesce(sum(amount_vnd),0) into purchase_total from private.period_purchases where moved_on between p_start and p_end;
  select count(*) into unlinked from public.inventory_movements m
  where m.kind='receipt' and m.status='posted' and m.moved_on between p_start and p_end
   and not exists(select 1 from private.material_purchase_documents p where p.movement_id=m.id);
  select count(*)::integer,count(l.unit_cost)::integer,coalesce(sum(abs(l.quantity)*l.unit_cost),0)
   into line_count,priced_line_count,food_cost
   from public.inventory_movements m join public.inventory_movement_lines l on l.movement_id=m.id
   where m.status='posted' and m.kind='issue' and m.moved_on between p_start and p_end and m.source_batch_id is not null;
  if line_count<>priced_line_count or (line_count=0 and exists(
    select 1 from public.production_batches b join public.production_batch_lines l on l.batch_id=b.id
    where b.status='posted' and b.produced_on between p_start and p_end and l.main_quantity+l.extra_quantity>0)) then
   food_cost=null;
  end if;
 else food_cost=null; end if;

 has_staff=private.can('payroll','view') and private.can('attendance','view');
 if has_staff then
  -- Use the posted gross payroll snapshot for a complete pay period.
  -- Otherwise use earned shifts. Advances affect settlement only.
  with posted as (
   select id,starts_on,ends_on from public.payroll_periods
   where status='posted' and starts_on>=p_start and ends_on<=p_end
  ), shifts as (
   select s.id,s.employee_id,(s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date worked_on,
    round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)
      +coalesce(a.allowance,0) earned,coalesce(a.advance,0) advance
   from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id
   left join lateral(select sum(amount_vnd) filter(where kind in('daily','support')) allowance,
     sum(amount_vnd) filter(where kind='advance') advance from public.attendance_allowances where shift_id=s.id) a on true
   where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p_start and p_end
  ), unposted as (
   select s.* from shifts s where not exists(select 1 from posted p where s.worked_on between p.starts_on and p.ends_on)
  ), allowances as (
   select distinct on(a.employee_id,a.month) a.month,a.amount_vnd
   from public.employee_monthly_allowances a
   where a.month between date_trunc('month',p_start)::date and date_trunc('month',p_end)::date
    and exists(select 1 from unposted u where u.employee_id=a.employee_id and u.worked_on>=a.month and u.worked_on<a.month+interval '1 month')
   order by a.employee_id,a.month,a.revision desc
  )
  select case when exists(select 1 from unposted where earned is null)
    or exists(select 1 from allowances where amount_vnd>0 and (month<p_start or (month+interval '1 month - 1 day')::date>p_end))
    or exists(select 1 from posted p where not exists(select 1 from public.payroll_lines l where l.period_id=p.id))
   then null else
    coalesce((select sum(l.base_vnd+l.allowance_vnd+l.bonus_vnd) from public.payroll_lines l join posted p on p.id=l.period_id),0)
    +coalesce((select sum(earned) from unposted),0)+coalesce((select sum(amount_vnd) from allowances),0) end,
   coalesce((select sum(advance) from shifts),0)+coalesce((select sum(amount_vnd) from public.payroll_advances
    where status='posted' and advanced_on between p_start and p_end),0)
  into staff_cost,staff_advance;
 else staff_cost=null;staff_advance=null;end if;

 has_interest=private.can('loans','view');
 if has_interest then select coalesce(sum(interest_vnd),0) into interest_paid from public.loan_payments where active and recognized_on between p_start and p_end;
 else interest_paid=null; end if;

 has_office=private.can('expenses','view'); has_fixed=has_office; has_marketing=has_office; has_recovery=has_office; has_other=has_office;
 if has_office then
  select count(*) into unconfirmed from public.expenses where category<>'purchase' and status='posted'
   and cost_on is null and recognized_on between p_start and p_end;
  select coalesce(sum(e.amount_vnd) filter(where c.report_bucket='office'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='fixed'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='marketing'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='delivery'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='recovery'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='maintenance'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='financial'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='other'),0)
   into office_cost,fixed_cost,marketing_cost,delivery_cost,recovery_cost,maintenance_cost,financial_cost,other_cost
   from public.expenses e join public.expense_categories c on c.code=e.category and e.category <> 'purchase'
   where e.status='posted' and e.recognized_on between p_start and p_end;
 else office_cost=null;fixed_cost=null;marketing_cost=null;delivery_cost=null;recovery_cost=null;maintenance_cost=null;financial_cost=null;other_cost=null; end if;

 has_depreciation=private.can('assets','view');
 if has_depreciation then select coalesce(sum(amount_vnd),0) into depreciation_cost from public.depreciation_entries where period_start between p_start and p_end;
 else depreciation_cost=null; end if;

 all_costs_complete=purchase_total is not null and staff_cost is not null and interest_paid is not null and office_cost is not null
  and fixed_cost is not null and marketing_cost is not null and delivery_cost is not null and recovery_cost is not null and maintenance_cost is not null and financial_cost is not null and other_cost is not null and depreciation_cost is not null;
 if all_costs_complete then
  total_costs=purchase_total+staff_cost+interest_paid+office_cost+fixed_cost+marketing_cost+delivery_cost+recovery_cost+maintenance_cost+financial_cost+other_cost+depreciation_cost;
  after_costs=sales_revenue-total_costs;
 end if;

 return jsonb_build_object('start',p_start,'end',p_end,'sales_revenue_vnd',sales_revenue::text,
  'costs_complete',coalesce(all_costs_complete,false),
  'cash_in_vnd',cash_in::text,'cash_out_vnd',cash_out::text,'cash_net_vnd',(cash_in-cash_out)::text,
  'unconfirmed_expenses',unconfirmed,'unlinked_receipts',unlinked,
  'costs',jsonb_build_object('purchases_vnd',purchase_total::text,'food_vnd',food_cost::text,'staff_vnd',staff_cost::text,'advance_vnd',staff_advance::text,'interest_paid_vnd',interest_paid::text,
   'office_vnd',office_cost::text,'fixed_vnd',fixed_cost::text,'marketing_vnd',marketing_cost::text,
   'delivery_vnd',delivery_cost::text,'recovery_vnd',recovery_cost::text,'maintenance_vnd',maintenance_cost::text,'financial_vnd',financial_cost::text,'other_vnd',other_cost::text,'depreciation_vnd',depreciation_cost::text),
  'cost_total_vnd',total_costs::text,'revenue_after_costs_vnd',after_costs::text,'updated_at',now());
end $function$;

CREATE OR REPLACE FUNCTION public.dashboard_summary(p_date date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare revenue numeric; received numeric; produced numeric; hours numeric;
 revenue_yesterday numeric;cash_balance numeric;order_payments numeric;labor_estimate numeric;revenue_target_daily numeric;
 finance jsonb; costs jsonb; management_labor numeric;
 target_values jsonb='{}';inventory_low integer;inventory_unknown integer;result jsonb;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN'; end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE'; end if;
 if private.can('sales','view') then
  select case when count(*)>0 and count(*)=count(l.net_revenue_vnd) then sum(l.net_revenue_vnd) end
   into revenue_yesterday from public.sales_documents d join public.sales_lines l on l.document_id=d.id where d.status='posted' and d.sold_on=p_date-1; if revenue_yesterday is not null or exists(select 1 from public.order_revenue_adjustments a where a.business_date=p_date-1) then revenue_yesterday=coalesce(revenue_yesterday,0)+coalesce((select sum(a.amount_vnd) from public.order_revenue_adjustments a where a.business_date=p_date-1),0);end if;
 end if;
 if private.can('payments','view') then
  select sum(amount_vnd) into received from public.payment_receipts where status='posted' and received_on=p_date;
 end if;
 if private.can('payments','view') and private.can('receivables','view') and private.can('sales','view') and private.can('kiosk','view') then
  select coalesce(sum(a.amount_vnd),0) into order_payments
  from public.receipt_allocations a
  join public.payment_receipts r on r.id=a.receipt_id and r.status='posted' and r.received_on=p_date
  join public.bank_accounts ba on ba.id=r.account_id and ba.kind in('cash','bank')
  join public.receivables rv on rv.id=a.receivable_id and rv.sales_document_id is not null
  join public.sales_documents sd on sd.id=rv.sales_document_id and sd.status='posted';
 end if;
 if private.can('production','view') then
  select sum(l.main_quantity+l.extra_quantity) into produced from public.production_batches b join public.production_batch_lines l on l.batch_id=b.id where b.status='posted' and b.produced_on=p_date;
 end if;
 if private.can('attendance','view') then
  select sum(extract(epoch from(ends_at-starts_at))/3600-break_minutes/60.0) into hours from public.attendance_shifts where status='posted' and department_snapshot='SX' and (starts_at at time zone 'Asia/Ho_Chi_Minh')::date=p_date;
 end if;
 if private.can('cash','view') then
  select case when count(*)>0 and count(*)=count(*) filter(where initialized) then sum(balance) end into cash_balance
  from(select a.id,
   exists(select 1 from public.entry_journal j where not exists(select 1 from public.entry_changes ch where ch.journal_id=j.id) and j.action='cash' and j.input->>'category'='opening' and j.input->>'account_id'=a.id::text and j.business_date<=p_date) initialized,
   coalesce((select sum(case when c.direction='in' then c.amount_vnd else -c.amount_vnd end) from public.cash_ledger c where c.effective and c.reverses_id is null and c.account_id=a.id and c.occurred_on<=p_date),0)::numeric balance
   from public.bank_accounts a where not a.archived) accounts;
 end if;
 if private.can('payroll','view') and private.can('attendance','view') then
  select case when count(*)>0 and count(p.shift_id)=count(*) then sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)+coalesce(a.allowance,0)) end into labor_estimate
  from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id
  left join lateral(select sum(amount_vnd) filter(where kind in('daily','support')) allowance from public.attendance_allowances where shift_id=s.id) a on true
  where s.status='posted' and s.department_snapshot='SX' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date=p_date;
 end if;
 if private.can('payroll','view') and private.can('attendance','view') then
  select case when count(*)>0 and count(p.shift_id)=count(*)
    then sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)+coalesce(a.allowance,0)) end
   into management_labor
  from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id
  left join lateral(select sum(amount_vnd) filter(where kind in('daily','support')) allowance from public.attendance_allowances where shift_id=s.id) a on true
  where s.status='posted' and s.department_snapshot='VP' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date=p_date;
 end if;
 if private.can('targets','view') then
  select coalesce(jsonb_object_agg(active.metric,active.value_text),'{}'::jsonb),
   max(active.daily_value) filter(where active.metric='revenue')
   into target_values,revenue_target_daily
  from(select distinct on(t.metric) t.metric,t.value::text value_text,t.value/nullif((p.ends_on-p.starts_on+1),0) daily_value
   from public.targets t join public.target_periods p on p.id=t.period_id where t.active and p.starts_on<=p_date and p.ends_on>=p_date
   order by t.metric,p.starts_on desc,p.created_at desc) active;
 end if;
 if private.can('inventory','view') then
  select case when count(*)>0 then count(*) filter(where q.quantity is not null and m.minimum_quantity is not null and q.quantity<m.minimum_quantity) end,
   case when count(*)>0 then count(*) filter(where q.quantity is null and m.minimum_quantity is not null) end
   into inventory_low,inventory_unknown
  from public.materials m cross join public.warehouses w
  cross join lateral(select case when m.usage_unit_id is not null then private.inventory_quantity(w.id,p_date,m.id,m.usage_unit_id) end quantity) q
  where not m.archived and w.active and w.kind='ingredient' and m.minimum_quantity is not null;
 end if;

 finance=public.executive_finance_summary(p_date,p_date);
 costs=finance->'costs';
 revenue=(finance->>'sales_revenue_vnd')::numeric;
 result=jsonb_build_object(
  'date',p_date,'net_revenue_vnd',revenue::text,'revenue_yesterday_vnd',revenue_yesterday::text,'received_vnd',received::text,
  'produced',produced::text,'production_hours',hours::text,'cash_balance_vnd',cash_balance::text,'order_cash_bank_vnd',order_payments::text,
  'production_labor_estimate_vnd',labor_estimate::text,'management_labor_estimate_vnd',management_labor::text,
  'revenue_target_daily_vnd',revenue_target_daily::text,'food_cost_vnd',costs->'food_vnd','purchases_vnd',costs->'purchases_vnd',
  'staff_cost_estimate_vnd',costs->'staff_vnd','interest_paid_vnd',costs->'interest_paid_vnd','depreciation_vnd',costs->'depreciation_vnd',
  'office_expense_vnd',costs->'office_vnd','fixed_expense_vnd',costs->'fixed_vnd','marketing_expense_vnd',costs->'marketing_vnd',
  'recovery_expense_vnd',costs->'recovery_vnd','maintenance_expense_vnd',costs->'maintenance_vnd','delivery_expense_vnd',costs->'delivery_vnd',
  'financial_expense_vnd',costs->'financial_vnd','other_expense_vnd',costs->'other_vnd',
  'costs_complete',finance->'costs_complete','cost_total_vnd',finance->'cost_total_vnd','revenue_after_costs_vnd',finance->'revenue_after_costs_vnd',
  'cash_in_vnd',finance->'cash_in_vnd','cash_out_vnd',finance->'cash_out_vnd','cash_net_vnd',finance->'cash_net_vnd',
  'targets',target_values,'target_names',(select coalesce(jsonb_object_agg(n.metric,n.name),'{}'::jsonb) from (select distinct on(t.metric) t.metric,coalesce(nullif(btrim(t.display_name),''),case when t.metric like 'custom:%' then substr(t.metric,8) else null end) name from public.targets t join public.target_periods p on p.id=t.period_id where t.active and p.starts_on<=p_date and p.ends_on>=p_date order by t.metric,p.starts_on desc,p.created_at desc) n),'inventory_low_count',inventory_low,'inventory_unknown_count',inventory_unknown,
  'updated_at',now(),
  'completeness',case when revenue is null or received is null or produced is null or hours is null then 'Một số phân hệ chưa có dữ liệu trong kỳ' else 'Đã tải dữ liệu ghi nhận trong kỳ' end);
 return result;
end $function$;

CREATE OR REPLACE FUNCTION public.dashboard_period_summary(p_start date, p_end date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare days_json jsonb; unit_count integer; unit_label text; unit_consistent boolean;
 finance jsonb; labor numeric;

begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN';end if;
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end)
    or p_end<p_start or p_end-p_start>365 then raise exception 'INVALID_DASHBOARD_PERIOD';end if;
 select coalesce(jsonb_agg(public.dashboard_summary(d::date) order by d),'[]'::jsonb)
  into days_json from generate_series(p_start::timestamp,p_end::timestamp,interval '1 day') d;

 -- Recalculate at period level so a complete month includes allowances once.
 finance=public.executive_finance_summary(p_start,p_end);
 select sum((day->>'production_labor_estimate_vnd')::numeric) into labor from jsonb_array_elements(days_json) day;
 if private.can('production','view') then
  select count(distinct p.sale_unit),max(p.sale_unit) into unit_count,unit_label
  from public.production_batches b join public.production_batch_lines l on l.batch_id=b.id
  join public.products p on p.id=l.product_id
  where b.status='posted' and b.produced_on between p_start and p_end;
  unit_consistent=coalesce(unit_count,0)<=1;
 else unit_consistent=false;unit_label=null;
 end if;

 return finance || jsonb_build_object('days',days_json,
  'production_unit_consistent',unit_consistent,'production_unit',case when unit_consistent then unit_label end,
  'costs',(finance->'costs') || jsonb_build_object('production_labor_vnd',labor::text));
end $function$;

-- A cash row always keeps its transaction date. Show the associated expense
-- date, payroll month or payable origin only to readers of that source.
create function private.cash_origin(l public.cash_ledger)
returns text language sql stable security definer set search_path='' as $$
 select case
  when not l.effective then 'Đã đảo'
  when l.cash_count_id is not null then 'Kiểm quỹ'
  when l.payroll_line_id is not null and private.can('payroll','view') then
   (select 'Lương '||to_char(p.starts_on,'MM/YYYY') from public.payroll_lines pl join public.payroll_periods p on p.id=pl.period_id where pl.id=l.payroll_line_id)
  when l.payroll_advance_id is not null or l.attendance_shift_id is not null then 'Ứng lương'
  when l.expense_id is not null and private.can('expenses','view') then
   (select case when e.category='purchase' then 'Nhập mua' else 'Chi phí' end||' '||to_char(e.recognized_on,'DD/MM/YYYY') from public.expenses e where e.id=l.expense_id)
  when l.loan_payment_id is not null and private.can('loans','view') then
   (select case when p.interest_vnd>0 then 'Lãi '||to_char(p.recognized_on,'DD/MM/YYYY') else 'Gốc vay' end from public.loan_payments p where p.id=l.loan_payment_id)
  when l.receipt_id is not null then 'Thu khách hàng'
  when private.can('receivables','view') then
   (select 'Trả nợ '||p.partner||' · phát sinh '||to_char(p.incurred_on,'DD/MM/YYYY')
    from public.entry_payable_payments pp join public.entry_payables p on p.id=pp.payable_id where pp.ledger_id=l.id and pp.active)
 end
$$;
revoke all on function private.cash_origin(public.cash_ledger) from public,anon,authenticated;
do $patch$
declare body text=pg_get_functiondef('private.entry_workspace(text,date)'::regprocedure);
begin
 if strpos(body,'l.id,l.occurred_on,a.name account')=0 then raise exception 'CASH_WORKSPACE_MISMATCH';end if;
 body=replace(body,'where l.occurred_on between first_day and last_day','where l.effective and l.reverses_id is null and l.occurred_on between first_day and last_day');
 body=replace(body,'where account_id=a.id and effective and occurred_on<=p_date','where account_id=a.id and effective and reverses_id is null and occurred_on<=p_date');
 execute replace(body,'l.id,l.occurred_on,a.name account','l.id,l.occurred_on,private.cash_origin(l) as source_period,a.name account');
end $patch$;

create function public.finance_period_documents(p_start date,p_end date,p_kind text,p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare rows_json jsonb;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN';end if;
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end) or p_end<p_start or p_end-p_start>3660
    or p_offset is null or p_offset<0 then raise exception 'INVALID_DASHBOARD_PERIOD';end if;
 if p_kind in ('in','out') and private.can('cash','view') then
  select coalesce(jsonb_agg(to_jsonb(t)),'[]') into rows_json from (
   select l.id,l.occurred_on as day,a.name as account,private.cash_origin(l.ledger_row) as origin,l.note,l.amount_vnd::text
   from private.actual_cash l join public.bank_accounts a on a.id=l.account_id
   where l.direction=p_kind and l.occurred_on between p_start and p_end order by l.occurred_on desc,l.id limit 51 offset p_offset
  ) t;
 elsif p_kind='purchase' and private.can('inventory','view') and private.can('production','view') then
  select coalesce(jsonb_agg(to_jsonb(t)),'[]') into rows_json from (
   select id,moved_on as day,case when payable_id is null then 'Mua trả ngay' else 'Mua chịu' end as origin,note,amount_vnd::text
   from private.period_purchases where moved_on between p_start and p_end order by moved_on desc,id limit 51 offset p_offset
  ) t;
 elsif p_kind='expense' and private.can('expenses','view') then
  select coalesce(jsonb_agg(to_jsonb(t)),'[]') into rows_json from (
   select e.id,e.recognized_on as day,c.name as account,'Chi '||to_char(e.spent_on,'DD/MM/YYYY')||
    case when e.cost_on is null then ' · chưa tách kỳ' else '' end as origin,e.note,e.amount_vnd::text
   from public.expenses e join public.expense_categories c on c.code=e.category
   where e.category<>'purchase' and e.status='posted' and e.recognized_on between p_start and p_end
   order by (e.recognized_on<>e.spent_on) desc,e.recognized_on desc,e.id limit 51 offset p_offset
  ) t;
 else raise exception 'FORBIDDEN';end if;
 return rows_json;
end $$;
revoke all on function public.finance_period_documents(date,date,text,integer) from public,anon;
grant execute on function public.finance_period_documents(date,date,text,integer) to authenticated;
$ddl_172$;
end $install_172$;
commit;
