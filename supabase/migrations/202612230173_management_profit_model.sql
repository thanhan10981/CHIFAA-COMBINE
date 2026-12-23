-- KH-01/02/04/05/06/07/08/09/10. Management model, after 172.
begin;
set local lock_timeout='5s';
do $install_173$
declare
 summary text;
begin
 perform pg_advisory_xact_lock(20261223,172);
 summary=coalesce(pg_get_functiondef(to_regprocedure('public.executive_finance_summary(date,date)')),'');
 if to_regprocedure('public.finance_period_documents(date,date,text,integer)') is null
  or to_regclass('private.actual_cash') is null or strpos(summary,'private.period_purchases')=0 then
  raise exception 'FINANCE_172_REQUIRED: Cần cài đặt đầy đủ bản 172 trước.';
 end if;
 if to_regclass('private.finance_revisions') is not null or strpos(summary,'private.management_costs')>0
  or to_regprocedure('public.save_finance_revision(jsonb,uuid)') is not null
  or to_regprocedure('public.finance_model_detail(date,date)') is not null then
  if to_regclass('private.finance_revisions') is not null and to_regclass('private.finance_current') is not null
   and to_regclass('private.classified_expenses') is not null and to_regclass('private.fixed_accruals') is not null
   and to_regclass('private.management_costs') is not null
   and to_regprocedure('public.save_finance_revision(jsonb,uuid)') is not null
   and to_regprocedure('public.finance_model_detail(date,date)') is not null
   and to_regprocedure('public.finance_bucket_rows(date,date,text,integer)') is not null
   and to_regprocedure('public.operations_comparison(date,text)') is not null
   and to_regprocedure('private.finance_tax_months(date,date)') is not null
   and exists(select 1 from pg_trigger where tgrelid='public.expenses'::regclass and tgname='finance_reversal_period' and tgenabled<>'D')
   and exists(select 1 from pg_trigger where tgrelid=to_regclass('private.finance_revisions') and tgname='finance_revision_audit' and tgenabled<>'D')
   and strpos(summary,'private.management_costs')>0 and strpos(summary,'total_costs=food_cost+')>0
   and strpos(pg_get_functiondef('public.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure),'public.save_finance_revision')>0
   and strpos(pg_get_functiondef('public.finance_period_documents(date,date,text,integer)'::regprocedure),'private.classified_expenses')>0 then
   raise notice 'FINANCE_173_ALREADY_INSTALLED';
   return;
  end if;
  raise exception 'FINANCE_173_INCOMPLETE: Kiểm tra cấu trúc hiện có trước khi cài tiếp.';
 end if;
 execute $ddl_173$

-- Append-only allocation decisions. Keep source vouchers, cash and closed history intact.
create table private.finance_revisions(
 id uuid primary key default gen_random_uuid(), slot text not null, revision integer not null,
 replaces uuid unique references private.finance_revisions(id), expense_id uuid references public.expenses(id),
 recognized_on date not null, kind text not null, estimate bigint check(estimate>=0), actual bigint check(actual>=0),
 once_only boolean not null default false, note text not null, settings jsonb,
 version bigint not null default 1, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 created_by uuid references auth.users(id),updated_by uuid references auth.users(id),unique(slot,revision)
);
alter table private.finance_revisions enable row level security;
revoke all on private.finance_revisions from public,anon,authenticated;
create trigger finance_revision_audit before insert on private.finance_revisions for each row execute function private.record_change('expenses');
create index finance_revision_document on private.finance_revisions(expense_id,revision desc);
create view private.finance_current as
 select distinct on(slot) * from private.finance_revisions order by slot,revision desc;
create function private.fixed_components() returns text[] language sql immutable set search_path='' as $$
 select array['rent_kiosk','rent_kitchen','power_kitchen','power_kiosk','water','internet','gas']::text[]
$$;

create function public.save_finance_revision(p_input jsonb,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 d date=(p_input->>'day')::date; e_id uuid=nullif(p_input->>'expense_id','')::uuid;
 k text=p_input->>'kind'; reason text=btrim(p_input->>'note'); prev uuid=nullif(p_input->>'previous','')::uuid;
 estimated bigint=nullif(p_input->>'estimate','')::bigint; confirmed bigint=nullif(p_input->>'actual','')::bigint;
 one_time boolean=coalesce((p_input->>'once')::boolean,false); s text; old private.finance_revisions; e public.expenses;
 cached jsonb; rid uuid; config jsonb; pct text;
begin
 if not private.can('dashboard','view') or not private.can('expenses','view') or not private.can('expenses','approve') then raise exception 'FORBIDDEN';end if;
 if d is null or not isfinite(d) or k is null or coalesce(length(reason),0) not between 3 and 500 then raise exception 'INVALID_ALLOCATION';end if;
 cached=private.begin_request(p_key,'finance:revision',p_input);if cached is not null then return cached;end if;
 if e_id is not null then
  select * into strict e from public.expenses where id=e_id and status='posted' and category<>'purchase' for update;
  perform private.assert_open(e.spent_on);
  perform private.assert_open(e.recognized_on);
  if not(k=any(private.fixed_components()) or k in('office','maintenance','delivery','marketing','recovery','fixed','financial','other','personal','salary','materials','deducted','loan_pending','interest','prepaid')) then raise exception 'INVALID_ALLOCATION';end if;
  if k='interest' and (confirmed is null or confirmed>e.amount_vnd or confirmed<0) then raise exception 'INVALID_INTEREST';end if;
  if k<>'interest' then confirmed=null;end if;
  estimated=null;s='expense:'||e.id;
 elsif k='tax' then
  if not private.can('sales','view') or not private.can('expenses','manage') then raise exception 'FORBIDDEN';end if;
  if d<>date_trunc('year',d)::date or confirmed<=0 then raise exception 'INVALID_ANNUAL_REVENUE';end if;
  foreach pct in array array['vat_cut','pit_cut'] loop
   if coalesce(p_input->>pct,'') !~ '^[0-9]{1,3}([.][0-9]{1,4})?$' or (p_input->>pct)::numeric>100 then raise exception 'INVALID_TAX_RATE';end if;
  end loop;
  config=jsonb_build_object('vat_cut',p_input->>'vat_cut','pit_cut',p_input->>'pit_cut');
  estimated=null;s='tax:'||d;
  if exists(select 1 from public.accounting_periods where status='closed' and starts_on<(d+interval '1 year') and ends_on>=d) then raise exception 'PERIOD_CLOSED';end if;
 else
  if not k=any(private.fixed_components()) then raise exception 'INVALID_COMPONENT';end if;
  s='month:'||to_char(d,'YYYY-MM')||':'||k;
 end if;
 perform private.assert_open(d);
 perform pg_advisory_xact_lock(hashtextextended(s,0));
 select * into old from private.finance_revisions where slot=s order by revision desc limit 1;
 if old.id is distinct from prev then raise exception 'ALLOCATION_CHANGED';end if;
 if old.id is not null then perform private.assert_open(old.recognized_on);end if;
 insert into private.finance_revisions(slot,revision,replaces,expense_id,recognized_on,kind,estimate,actual,once_only,note,settings)
 values(s,coalesce(old.revision,0)+1,old.id,e_id,d,k,estimated,confirmed,one_time,reason,config) returning id into rid;
 return private.finish_request(p_key,jsonb_build_object('id',rid));
end $$;

-- Optional classification is atomic with the cash voucher.
do $patch$
declare body text=pg_get_functiondef('public.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure);
 marker text='r=private.submit_entry(p_action,p_date,clean,case when p_action=''target'' then p_previous end,gen_random_uuid());';
begin
 if strpos(body,marker)=0 then raise exception 'FINANCE_ENTRY_MISMATCH';end if;
 execute replace(body,marker,marker||$p$
 if p_action='expense' and nullif(clean->>'finance_kind','') is not null then
  perform public.save_finance_revision(jsonb_build_object(
    'day',coalesce(nullif(clean->>'recognized_on','')::date,p_date),'kind',clean->>'finance_kind',
    'expense_id',r->>'expense_id','actual',case when clean->>'finance_kind'='interest' then clean->>'finance_interest' end,
    'once',coalesce((clean->>'finance_once')::boolean,false),'note',clean->>'note'),gen_random_uuid());
 end if;
 $p$);
end $patch$;

-- Lock any separately assigned cost date before reversing a source voucher.
create function private.guard_finance_reversal() returns trigger language plpgsql security definer set search_path='' as $$
declare d date;
begin
 select recognized_on into d from private.finance_revisions where expense_id=old.id order by revision desc limit 1;
 if found then perform private.assert_open(d);end if;
 return new;
end $$;
create trigger finance_reversal_period before update of status on public.expenses
 for each row when(old.status='posted' and new.status<>'posted') execute function private.guard_finance_reversal();

create view private.classified_expenses as
 select e.id,e.spent_on,e.recognized_on,e.amount_vnd,e.note,e.category,e.category_name,e.kind,
  case when e.kind=any(private.fixed_components()) then 'fixed' else e.kind end bucket,
  case when e.kind in('personal','salary','materials','deducted','loan_pending','prepaid') then 0
   when e.kind='interest' then e.actual else e.amount_vnd end as cost_vnd,
  e.once_only,e.revision_id,e.unconfirmed,e.reason
 from (
 select x.id,x.spent_on,coalesce(r.recognized_on,x.recognized_on) recognized_on,x.amount_vnd,x.note,x.category,c.name category_name,
  coalesce(r.kind,c.report_bucket) kind, r.actual,coalesce(r.once_only,false) once_only,r.id revision_id,
  x.cost_on is null and r.id is null unconfirmed,r.note reason
 from public.expenses x join public.expense_categories c on c.code=x.category
 left join private.finance_current r on r.expense_id=x.id
 where x.status='posted' and x.category<>'purchase'
 ) e;

-- An invoice with the same month and component replaces the estimate, even for a zero bill.
create view private.fixed_accruals as
 select r.id,r.recognized_on,r.kind,r.note,r.estimate,r.actual,coalesce(r.actual,r.estimate) cost_vnd
 from private.finance_current r where r.expense_id is null and r.kind=any(private.fixed_components())
 and coalesce(r.actual,r.estimate) is not null
 and not exists(select 1 from private.classified_expenses c where c.kind=r.kind
  and date_trunc('month',c.recognized_on)=date_trunc('month',r.recognized_on));
create view private.management_costs as
 select id,recognized_on,kind,bucket,cost_vnd,once_only,unconfirmed,spent_on,note from private.classified_expenses
 union all
 select id,recognized_on,kind,'fixed',cost_vnd,false,false,null,note from private.fixed_accruals;
revoke all on private.finance_current,private.classified_expenses,private.fixed_accruals,private.management_costs from public,anon,authenticated;

-- Tax inputs for the management simulation. Summing a quarter must respect the
-- monthly threshold and rounding. A partial month has no implied daily threshold.
create function private.finance_tax_months(a date,b date) returns jsonb
 language sql stable security definer set search_path='' as $$
 with receipts as (
  select d.sold_on as day,sum(l.net_revenue_vnd) revenue
   from public.sales_documents d join public.sales_lines l on l.document_id=d.id
   where d.status='posted' and d.sold_on between a and b group by d.sold_on
  union all select business_date,amount_vnd from public.order_revenue_adjustments where business_date between a and b
 ), months as (
  select date_trunc('month',day)::date m,sum(revenue) revenue from receipts group by 1
 )
 select jsonb_agg(jsonb_build_object('month',m,'revenue',revenue::text,'whole',a<=m and b>=(m+interval '1 month - 1 day')::date,
  'annual',r.actual::text,'vat_cut',r.settings->>'vat_cut','pit_cut',r.settings->>'pit_cut') order by m)
 from months left join private.finance_current r on r.slot='tax:'||date_trunc('year',m)::date
$$;

-- Keep the same permission-aware sales, payroll, inventory and cash sources as 172.
-- Only posted production consumption is COGS. A purchase is evidence of inventory movement.
do $model$
declare body text=replace(pg_get_functiondef('public.executive_finance_summary(date,date)'::regprocedure),chr(13),'');
begin
 if strpos(body,'total_costs=purchase_total+')=0 or strpos(body,'from public.expenses e join public.expense_categories')=0 then raise exception 'FINANCE_172_REQUIRED';end if;
 body=replace(body,'-- Management basis: charge documented purchases at receipt. Never add','-- Purchases are reported separately. Do not add');
 body=replace(body,'all_costs_complete=purchase_total','all_costs_complete=food_cost');
 body=replace(body,'total_costs=purchase_total+','total_costs=food_cost+');
 body=replace(body,'from public.expenses where category<>''purchase'' and status=''posted''','from private.classified_expenses where true');
 body=replace(body,'and cost_on is null','and classified_expenses.unconfirmed');
 body=replace(body,'sum(e.amount_vnd) filter(where c.report_bucket','sum(e.cost_vnd) filter(where e.bucket');
 body=replace(body,'from public.expenses e join public.expense_categories c on c.code=e.category and e.category <> ''purchase''','from private.management_costs e');
 body=replace(body,'where e.status=''posted'' and e.recognized_on','where e.recognized_on');
 body=replace(body,'else office_cost=null;', $p$
  if has_interest then
   interest_paid=interest_paid+coalesce((select sum(cost_vnd) from private.classified_expenses
    where kind='interest' and recognized_on between p_start and p_end),0);
  end if;
 else office_cost=null;$p$);
 body=replace(body,'''unconfirmed_expenses'',unconfirmed,',$p$
  'tax_months',case when sales_revenue is not null then private.finance_tax_months(p_start,p_end) end,
  'estimated_count',case when has_office then (select count(*) from private.fixed_accruals where actual is null and recognized_on between p_start and p_end) end,
  'pending_loans',case when has_office then (select count(*) from private.classified_expenses where kind='loan_pending' and recognized_on between p_start and p_end) end,
  'unconfirmed_expenses',unconfirmed,$p$);
 if strpos(body,'from private.management_costs e')=0 or strpos(body,'c.report_bucket')>0 or strpos(body,'total_costs=food_cost+')=0 then raise exception 'FINANCE_MODEL_MISMATCH';end if;
 execute body;
end $model$;

-- Individual voucher origins also appear in Sổ quỹ. Do not infer the allocation from free text.
do $patch$
declare body text=pg_get_functiondef('private.cash_origin(public.cash_ledger)'::regprocedure);
begin
 body=replace(body,'when l.expense_id is not null and private.can(', $p$when l.expense_id is not null and private.can('expenses','view') and exists(select 1 from private.finance_current r where r.expense_id=l.expense_id) then
   (select case when c.kind='loan_pending' then 'Chờ tách gốc và lãi' when c.kind='interest' then 'Lãi '||c.cost_vnd||' đ'
    when c.kind='personal' then 'Cá nhân' when c.kind='deducted' then 'Đã giảm doanh thu' when c.kind='salary' then 'Thanh toán lương'
    when c.kind='materials' then 'Thanh toán nguyên liệu' when c.kind='prepaid' then 'Đã phân bổ riêng' else 'Chi phí' end
    ||' · '||to_char(c.recognized_on,'DD/MM/YYYY') from private.classified_expenses c where c.id=l.expense_id)
  when l.expense_id is not null and private.can($p$);
 if strpos(body,'loan_pending')=0 then raise exception 'CASH_ORIGIN_MISMATCH';end if;
 execute body;
end $patch$;

-- Separate the cash movement from the portion attributable to the reporting period.
create function public.finance_model_detail(p_start date,p_end date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare fixed jsonb;tax jsonb;account_totals jsonb;allocation jsonb;components jsonb;last_sale date; staff jsonb;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN';end if;
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end) or p_end<p_start or p_end-p_start>3660 then raise exception 'INVALID_DASHBOARD_PERIOD';end if;
 if private.can('sales','view') then
  select max(sold_on) into last_sale from public.sales_documents where status='posted' and sold_on between p_start and p_end;
  select jsonb_build_object('previous',id,'annual',actual::text,'vat_cut',settings->>'vat_cut','pit_cut',settings->>'pit_cut')
  into tax from private.finance_current where slot='tax:'||date_trunc('year',p_start)::date;
 end if;
 if private.can('expenses','view') then
  select jsonb_agg(jsonb_build_object('kind',k,'day',r.recognized_on,'previous',r.id,'estimate',r.estimate::text,'actual',r.actual::text,
   'invoice',(select sum(c.cost_vnd)::text from private.classified_expenses c where c.kind=k and date_trunc('month',c.recognized_on)=date_trunc('month',p_start)),'note',r.note) order by k)
   into fixed from unnest(private.fixed_components()) k left join private.finance_current r on r.slot='month:'||to_char(p_start,'YYYY-MM')||':'||k;
  select coalesce(jsonb_object_agg(kind,jsonb_build_object('amount',amount::text,'once',once_paid::text)),'{}') into components
   from (select kind,sum(cost_vnd) amount,coalesce(sum(cost_vnd) filter(where once_only),0) once_paid
    from private.management_costs where recognized_on between p_start and p_end group by kind) x;
 end if;
 if private.can('attendance','view') and private.can('payroll','view') then
  select jsonb_object_agg(dept,jsonb_build_object('hours',hours::text,'earned',earned::text)) into staff from (
   select s.department_snapshot dept,sum((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60) hours,
    case when count(*)=count(p.shift_id) then sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)
     +coalesce((select sum(amount_vnd) from public.attendance_allowances where shift_id=s.id and kind in('daily','support')),0)) end earned
   from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id
   where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p_start and p_end
   group by s.department_snapshot
  ) g;
 end if;
 if private.can('cash','view') then
  with ledger as (
   select l.*,a.kind,o.start_day,case when l.direction='in' then l.amount_vnd else -l.amount_vnd end signed,
    exists(select 1 from public.entry_journal j where j.action='cash' and j.input->>'category'='opening' and j.result->>'id'=l.id::text) opening
   from public.cash_ledger l join public.bank_accounts a on a.id=l.account_id
   left join (select (j.input->>'account_id')::uuid account_id,max(j.business_date) start_day
    from public.entry_journal j where j.action='cash' and j.input->>'category'='opening' and j.business_date<=p_end
    and not exists(select 1 from public.entry_changes ch where ch.journal_id=j.id) group by 1) o on o.account_id=a.id
   where l.effective and l.reverses_id is null and l.occurred_on<=p_end
  ), totals as (
   select kind,coalesce(sum(signed) filter(where (occurred_on<p_start or opening) and occurred_on>=coalesce(start_day,occurred_on)),0) start_vnd,
    coalesce(sum(amount_vnd) filter(where occurred_on>=p_start and occurred_on<start_day and cash_count_id is null and direction='in'),0) early_in,
    coalesce(sum(amount_vnd) filter(where occurred_on>=p_start and occurred_on<start_day and cash_count_id is null and direction='out'),0) early_out,
    coalesce(sum(amount_vnd) filter(where occurred_on>=p_start and not opening and cash_count_id is null and direction='in'),0) in_vnd,
    coalesce(sum(amount_vnd) filter(where occurred_on>=p_start and not opening and cash_count_id is null and direction='out'),0) out_vnd,
    coalesce(sum(signed) filter(where occurred_on>=p_start and occurred_on>=coalesce(start_day,occurred_on) and cash_count_id is not null),0) adjustment_vnd,
    coalesce(sum(signed) filter(where occurred_on>=coalesce(start_day,occurred_on)),0) closing_vnd from ledger group by kind
  )
  select jsonb_agg(jsonb_build_object('kind',kind,'opening',start_vnd::text,'incoming',in_vnd::text,'outgoing',out_vnd::text,
   'early_in',early_in::text,'early_out',early_out::text,'adjustment',adjustment_vnd::text,'closing',closing_vnd::text,'initialized',not exists(
    select 1 from public.bank_accounts a where not a.archived and a.kind=t.kind and not exists(select 1 from public.entry_journal j where
    j.action='cash' and j.input->>'category'='opening' and j.input->>'account_id'=a.id::text and j.business_date<=p_end
    and not exists(select 1 from public.entry_changes c where c.journal_id=j.id))))) into account_totals from totals t;
  if private.can('expenses','view') and private.can('loans','view') and private.can('payroll','view') then
   with parts as (
    select l.amount_vnd,
      case when c.kind in('salary','materials') then l.amount_vnd when c.id is not null then c.cost_vnd
       when lp.id is not null then lp.interest_vnd when pl.id is not null then l.amount_vnd else 0 end attributable,
      coalesce(c.recognized_on,lp.recognized_on,pp.starts_on) as day, c.kind
    from private.actual_cash l left join private.classified_expenses c on c.id=l.expense_id
    left join public.loan_payments lp on lp.id=l.loan_payment_id and lp.active
    left join public.payroll_lines pl on pl.id=l.payroll_line_id left join public.payroll_periods pp on pp.id=pl.period_id
    where l.direction='out' and l.occurred_on between p_start and p_end
   )
   select jsonb_build_object('prior',coalesce(sum(attributable) filter(where day<p_start),0)::text,
    'current',coalesce(sum(attributable) filter(where day between p_start and p_end),0)::text,
    'future',coalesce(sum(attributable) filter(where day>p_end),0)::text,
    'pending',coalesce(sum(amount_vnd) filter(where kind='loan_pending'),0)::text,
    'excluded',coalesce(sum(amount_vnd-attributable) filter(where kind is distinct from 'loan_pending'),0)::text)
   into allocation from parts;
  end if;
 end if;
 return jsonb_build_object('fixed',fixed,'tax',tax,'cash',account_totals,'allocation',allocation,'components',components,'staff',staff,'last_sale',last_sale,
  'can_edit',private.can('expenses','view') and private.can('expenses','approve'),
  'can_tax',private.can('sales','view') and private.can('expenses','manage') and private.can('expenses','view') and private.can('expenses','approve'));
end $$;

-- Drill down by transaction date for classification, by allocation date for P&L.
do $patch$
declare body text=replace(pg_get_functiondef('public.finance_period_documents(date,date,text,integer)'::regprocedure),chr(13),'');
begin
 body=split_part(body,' elsif p_kind=''expense''',1);
 if strpos(body,'private.period_purchases')=0 or strpos(body,'return rows_json')<>0 then raise exception 'DOCUMENTS_MISMATCH';end if;
 execute body||$p$
 elsif p_kind in ('expense','review') and private.can('expenses','view') then
  select coalesce(jsonb_agg(to_jsonb(t)),'[]') into rows_json from (
   select e.id,case when p_kind='review' then e.spent_on else e.recognized_on end as day,e.category_name as account,
    case when p_kind='review' then 'Kỳ '||to_char(e.recognized_on,'DD/MM/YYYY') else 'Chi '||to_char(e.spent_on,'DD/MM/YYYY') end||
    case when e.unconfirmed then ' · chưa tách kỳ' else '' end origin,
    e.note,case when p_kind='review' then e.amount_vnd else e.cost_vnd end::text amount_vnd,
    e.recognized_on,e.kind,e.revision_id,e.once_only,e.cost_vnd::text,e.reason,e.amount_vnd::text original_vnd
   from private.classified_expenses e
   where case when p_kind='review' then e.spent_on else e.recognized_on end between p_start and p_end
   and (p_kind='review' or e.kind not in('personal','salary','materials','deducted','loan_pending','prepaid'))
   order by (e.recognized_on<>e.spent_on) desc,day desc,e.id limit 51 offset p_offset
  ) t;
 elsif p_kind='production' and private.can('production','view') and private.can('inventory','view') then
  select coalesce(jsonb_agg(to_jsonb(t)),'[]') into rows_json from (
   select m.id,m.moved_on as day,'Lô '||left(m.source_batch_id::text,8) origin,m.note,
    case when count(l.id)=count(l.unit_cost) then sum(abs(l.quantity)*l.unit_cost)::text end amount_vnd
   from public.inventory_movements m join public.inventory_movement_lines l on l.movement_id=m.id
   where m.kind='issue' and m.source_batch_id is not null and m.status='posted' and m.moved_on between p_start and p_end
   group by m.id order by m.moved_on desc,m.id limit 51 offset p_offset
  ) t;
 else raise exception 'FORBIDDEN';end if;
 return rows_json;
end $function$;$p$;
end $patch$;
revoke all on function private.fixed_components(),private.guard_finance_reversal(),private.finance_tax_months(date,date),
 public.save_finance_revision(jsonb,uuid),public.finance_model_detail(date,date) from public,anon,authenticated;
grant execute on function public.save_finance_revision(jsonb,uuid),public.finance_model_detail(date,date) to authenticated;

-- The same rows feed the cost cards and the drill-down opened from those cards.
create function public.finance_bucket_rows(p_start date,p_end date,p_bucket text,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not private.can('expenses','view') then raise exception 'FORBIDDEN';end if;
 if p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end) or p_end<p_start or p_end-p_start>3660 or p_offset is null or p_offset<0 then raise exception 'INVALID_DASHBOARD_PERIOD';end if;
 if p_bucket is null or p_bucket not in('fixed','office','marketing','delivery','recovery','maintenance','financial','other') then raise exception 'INVALID_BUCKET';end if;
 return (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (
   select c.id,c.recognized_on,c.spent_on,c.bucket category,c.cost_vnd::text amount_vnd,
    case when c.spent_on is null then 'Phân bổ tháng · ' else '' end||c.note as note,
    c.kind,c.once_only
   from private.management_costs c where c.recognized_on between p_start and p_end and c.bucket=p_bucket
   order by c.recognized_on desc,c.id limit 500 offset p_offset
 ) t);
end $$;

-- Operations comparisons deliberately use the latest posted sales date up to
-- the selected day. Missing days do not become zero. No monetary estimates here.
create function public.operations_comparison(p_date date,p_mode text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d date; a date; b date; c date; e date; a0 date; rows_json jsonb; previous_month date;
begin
 if not private.can('dashboard','view') or not private.can('sales','view') then raise exception 'FORBIDDEN';end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE';end if;
 select max(sold_on) into d from public.sales_documents where status='posted' and sold_on<=p_date;
 if d is null then return jsonb_build_object('as_of',null);end if;
 a0=date_trunc('week',d)::date;previous_month=date_trunc('month',d)::date-1;
 case p_mode
  when 'day' then a=d;b=d;c=d-1;e=c;
  when 'weekday' then a=d;b=d;c=d-7;e=c;
  when 'week' then a=a0;b=d;c=a-7;e=b-7;
  when 'last_week' then a=case when d=a0+6 then a0 else a0-7 end;b=a+6;c=a-7;e=b-7;
  when 'month' then a=previous_month+1;b=d;c=date_trunc('month',previous_month)::date;e=least(previous_month,c+(b-a));b=a+(e-c);
  when 'four' then e=previous_month;c=e-3;b=d-((d-e)%7);a=b-3;
  else raise exception 'INVALID_COMPARISON';
 end case;
 with periods as (select 1 n,a first_day,b last_day union all select 2,c,e),
 sales as (
  select p.n,count(distinct sd.sold_on) days,count(distinct sd.id) documents,
   case when count(*)=count(l.net_revenue_vnd) then sum(l.net_revenue_vnd) end gross
   from periods p left join public.sales_documents sd on sd.status='posted' and sd.sold_on between p.first_day and p.last_day
   left join public.sales_lines l on l.document_id=sd.id group by p.n
 ), stats as (
  select p.*,s.days,s.documents,s.gross,
   s.gross+coalesce((select sum(j.amount_vnd) from public.order_revenue_adjustments j where j.business_date between p.first_day and p.last_day),0) revenue,
   case when private.can('attendance','view') then
    (select sum(extract(epoch from(sh.ends_at-sh.starts_at))/3600-sh.break_minutes/60.0) from public.attendance_shifts sh
     where sh.status='posted' and sh.department_snapshot='SX' and (sh.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p.first_day and p.last_day)
   end hours,
   case when private.can('production','view') then
    (select jsonb_object_agg(q.unit,q.qty::text) from (
      select coalesce(pr.sale_unit,'?') unit,sum(l.main_quantity+l.extra_quantity) qty from public.production_batches pb
      join public.production_batch_lines l on l.batch_id=pb.id join public.products pr on pr.id=l.product_id
      where pb.status='posted' and pb.produced_on between p.first_day and p.last_day group by 1
    ) q)
   end produced,
   case when private.can('attendance','view') and private.can('payroll','view') then
    (select jsonb_object_agg(q.dept,q.earned::text) from (
      select sh.department_snapshot dept,case when count(*)=count(ps.shift_id)
       then sum(round(((extract(epoch from(sh.ends_at-sh.starts_at))/60-sh.break_minutes)/60)*ps.hourly_rate_vnd)
       +coalesce((select sum(amount_vnd) from public.attendance_allowances where shift_id=sh.id and kind in('daily','support')),0)) end earned
      from public.attendance_shifts sh left join public.attendance_pay_snapshots ps on ps.shift_id=sh.id
      where sh.status='posted' and (sh.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p.first_day and p.last_day group by 1
    ) q)
   end wages
  from periods p join sales s on p.n=s.n
 )
 select jsonb_agg(jsonb_build_object('start',first_day,'end',last_day,'days',days,'documents',documents,'gross',gross::text,'revenue',revenue::text,
  'hours',hours::text,'produced',produced,'wages',wages) order by n) into rows_json from stats;
 return jsonb_build_object('as_of',d,'periods',rows_json);
end $$;
revoke all on function public.finance_bucket_rows(date,date,text,integer),public.operations_comparison(date,text) from public,anon;
grant execute on function public.finance_bucket_rows(date,date,text,integer),public.operations_comparison(date,text) to authenticated;
$ddl_173$;
end $install_173$;
commit;
