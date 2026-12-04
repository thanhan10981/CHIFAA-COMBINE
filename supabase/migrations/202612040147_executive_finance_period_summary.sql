begin;
set local lock_timeout='5s';

-- Finance report uses set-based period aggregates. It avoids invoking the full
-- daily dashboard (including inventory snapshots) hundreds of times for YTD.
create or replace function public.executive_finance_summary(p_start date,p_end date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 sales_revenue numeric; sales_lines numeric; adjustment_total numeric;
 document_count integer; document_without_lines integer; line_count integer; priced_line_count integer; adjustment_count integer;
 food_cost numeric; staff_cost numeric; interest_paid numeric; office_cost numeric; fixed_cost numeric;
 marketing_cost numeric; recovery_cost numeric; other_cost numeric; depreciation_cost numeric;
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

 has_food=private.can('production','view') and private.can('inventory','view');
 if has_food then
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
  select count(*)::integer,count(p.shift_id)::integer,
   coalesce(sum(round(((extract(epoch from(s.ends_at-s.starts_at))/60-s.break_minutes)/60)*p.hourly_rate_vnd)+coalesce(a.allowance,0)),0)
   into line_count,priced_line_count,staff_cost
   from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id
   left join lateral(select sum(amount_vnd) filter(where kind in('daily','support')) allowance from public.attendance_allowances where shift_id=s.id) a on true
   where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between p_start and p_end;
  if line_count<>priced_line_count then staff_cost=null; end if;
 else staff_cost=null; end if;

 has_interest=private.can('loans','view');
 if has_interest then select coalesce(sum(interest_vnd),0) into interest_paid from public.loan_payments where active and paid_on between p_start and p_end;
 else interest_paid=null; end if;

 has_office=private.can('expenses','view'); has_fixed=has_office; has_marketing=has_office; has_recovery=has_office; has_other=has_office;
 if has_office then
  select coalesce(sum(e.amount_vnd) filter(where c.report_bucket='office'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='fixed'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='marketing'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='recovery'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='other'),0)
   into office_cost,fixed_cost,marketing_cost,recovery_cost,other_cost
   from public.expenses e join public.expense_categories c on c.code=e.category
   where e.status='posted' and e.spent_on between p_start and p_end;
 else office_cost=null;fixed_cost=null;marketing_cost=null;recovery_cost=null;other_cost=null; end if;

 has_depreciation=private.can('assets','view');
 if has_depreciation then select coalesce(sum(amount_vnd),0) into depreciation_cost from public.depreciation_entries where period_start between p_start and p_end;
 else depreciation_cost=null; end if;

 all_costs_complete=food_cost is not null and staff_cost is not null and interest_paid is not null and office_cost is not null
  and fixed_cost is not null and marketing_cost is not null and recovery_cost is not null and other_cost is not null and depreciation_cost is not null;
 if all_costs_complete and sales_revenue is not null then
  total_costs=food_cost+staff_cost+interest_paid+office_cost+fixed_cost+marketing_cost+recovery_cost+other_cost+depreciation_cost;
  after_costs=sales_revenue-total_costs;
 end if;

 return jsonb_build_object('start',p_start,'end',p_end,'sales_revenue_vnd',sales_revenue::text,
  'costs_complete',coalesce(all_costs_complete,false),
  'costs',jsonb_build_object('food_vnd',food_cost::text,'staff_vnd',staff_cost::text,'interest_paid_vnd',interest_paid::text,
   'office_vnd',office_cost::text,'fixed_vnd',fixed_cost::text,'marketing_vnd',marketing_cost::text,
   'recovery_vnd',recovery_cost::text,'other_vnd',other_cost::text,'depreciation_vnd',depreciation_cost::text),
  'cost_total_vnd',total_costs::text,'revenue_after_costs_vnd',after_costs::text,'updated_at',now());
end $$;

revoke all on function public.executive_finance_summary(date,date) from public,anon;
grant execute on function public.executive_finance_summary(date,date) to authenticated;

notify pgrst,'reload schema';
commit;
