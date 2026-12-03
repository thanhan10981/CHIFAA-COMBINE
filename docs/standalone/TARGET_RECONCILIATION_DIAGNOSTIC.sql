-- Read-only diagnostic for the selected Vietnam-local month through today.
-- Run in Supabase SQL Editor as a read-only query; it returns aggregates only
-- (no employee, store, customer, or document identifiers).
with period as (
 select date_trunc('month',now() at time zone 'Asia/Ho_Chi_Minh')::date starts_on,
        (now() at time zone 'Asia/Ho_Chi_Minh')::date ends_on
)
select jsonb_pretty(jsonb_build_object(
 'period',jsonb_build_object('from',period.starts_on,'through',period.ends_on),
 'active_targets',(select coalesce(jsonb_agg(jsonb_build_object(
    'metric',t.metric,'value',t.value::text,'from',p.starts_on,'to',p.ends_on
  ) order by t.metric),'[]'::jsonb)
  from public.targets t join public.target_periods p on p.id=t.period_id
  where t.active and p.starts_on<=period.ends_on and p.ends_on>=period.starts_on),
 'sales',(select jsonb_build_object(
    'documents',count(distinct d.id),'lines',count(l.id),
    'lines_missing_net_revenue',count(l.id) filter(where l.net_revenue_vnd is null),
    'delivered_quantity',sum(l.delivered)::text,'sold_quantity',sum(l.sold)::text,
    'legacy_returned_quantity',sum(l.returned)::text,'store_borne_quantity',sum(l.store_borne)::text,
    'net_revenue_vnd',sum(l.net_revenue_vnd)::text
  ) from public.sales_documents d left join public.sales_lines l on l.document_id=d.id
  where d.status='posted' and d.sold_on between period.starts_on and period.ends_on),
 'production',(select jsonb_build_object(
    'batches',count(distinct b.id),'lines',count(l.id),
    'sale_units',coalesce(jsonb_agg(distinct pr.sale_unit) filter(where pr.sale_unit is not null),'[]'::jsonb),
    'produced_quantity',sum(l.main_quantity+l.extra_quantity)::text,
    'rejected_quantity',sum(l.rejected_quantity)::text
  ) from public.production_batches b join public.production_batch_lines l on l.batch_id=b.id
  join public.products pr on pr.id=l.product_id
  where b.status='posted' and b.produced_on between period.starts_on and period.ends_on),
 'deliveries_and_returns',(select jsonb_build_object(
    'posted_deliveries',(select count(*) from public.deliveries d where d.status='posted' and d.delivery_date between period.starts_on and period.ends_on),
    'delivered_quantity',(select sum(di.quantity)::text from public.delivery_items di join public.deliveries d on d.id=di.delivery_id where d.status='posted' and d.delivery_date between period.starts_on and period.ends_on),
    'sale_units',(select coalesce(jsonb_agg(distinct pr.sale_unit) filter(where pr.sale_unit is not null),'[]'::jsonb) from public.delivery_items di join public.deliveries d on d.id=di.delivery_id join public.products pr on pr.id=di.product_id where d.status='posted' and d.delivery_date between period.starts_on and period.ends_on),
    'return_supports',(select count(*) from public.order_return_supports s where s.status='posted' and s.disposition='returned' and s.returned_on between period.starts_on and period.ends_on),
    'returned_quantity',(select sum(l.quantity)::text from public.order_return_supports s join public.order_return_support_lines l on l.support_id=s.id where s.status='posted' and s.disposition='returned' and s.returned_on between period.starts_on and period.ends_on),
    'destroyed_supports',(select count(*) from public.order_return_supports s where s.status='posted' and s.disposition='destroyed' and s.returned_on between period.starts_on and period.ends_on),
    'destroyed_quantity',(select sum(l.quantity)::text from public.order_return_supports s join public.order_return_support_lines l on l.support_id=s.id where s.status='posted' and s.disposition='destroyed' and s.returned_on between period.starts_on and period.ends_on),
    'quantity_by_unit',(with shipped as(
      select pr.sale_unit unit,di.quantity from public.delivery_items di join public.deliveries d on d.id=di.delivery_id join public.products pr on pr.id=di.product_id
       where d.status='posted' and d.delivery_date between period.starts_on and period.ends_on
      union all
      select pr.sale_unit unit,sl.delivered from public.sales_lines sl join public.sales_documents sd on sd.id=sl.document_id join public.products pr on pr.id=sl.product_id
       where sd.status='posted' and sd.delivery_id is null and sd.sold_on between period.starts_on and period.ends_on
    ), adjustments as(
      select pr.sale_unit unit,l.quantity,s.disposition from public.order_return_supports s join public.order_return_support_lines l on l.support_id=s.id
       join public.delivery_items di on di.id=l.delivery_item_id join public.products pr on pr.id=di.product_id
       where s.status='posted' and s.disposition in('returned','destroyed') and s.returned_on between period.starts_on and period.ends_on
      union all
      select pr.sale_unit unit,sl.returned,'returned'::text from public.sales_lines sl join public.sales_documents sd on sd.id=sl.document_id join public.products pr on pr.id=sl.product_id
       where sd.status='posted' and sl.returned>0 and sd.sold_on between period.starts_on and period.ends_on
    ), delivered_by_unit as(select unit,sum(quantity) quantity from shipped group by unit), adjustment_by_unit as(
      select unit,sum(quantity) filter(where disposition='returned') returned_quantity,sum(quantity) filter(where disposition='destroyed') destroyed_quantity from adjustments group by unit
    ) select coalesce(jsonb_agg(jsonb_build_object('unit',d.unit,'delivered_quantity',d.quantity::text,
       'returned_quantity',coalesce(a.returned_quantity,0)::text,'destroyed_quantity',coalesce(a.destroyed_quantity,0)::text,
       'return_rate_percent',case when d.quantity>0 then round(coalesce(a.returned_quantity,0)*100/d.quantity,2)::text end,
       'cancellation_rate_percent',case when d.quantity>0 then round(coalesce(a.destroyed_quantity,0)*100/d.quantity,2)::text end) order by d.unit),'[]'::jsonb)
      from delivered_by_unit d left join adjustment_by_unit a using(unit))
  )),
 'attendance',(select jsonb_build_object(
    'posted_shifts',coalesce(sum(shift_count),0),
    'shifts_by_department',coalesce(jsonb_object_agg(department_snapshot,shift_count),'{}'::jsonb),
    'shifts_missing_pay_snapshot',sum(missing_pay_snapshot),
    'hours_by_department',coalesce(jsonb_object_agg(department_snapshot,hours),'{}'::jsonb)
  ) from (select coalesce(s.department_snapshot,'UNASSIGNED') department_snapshot,count(*) shift_count,
    count(*) filter(where p.shift_id is null) missing_pay_snapshot,
    sum(extract(epoch from(s.ends_at-s.starts_at))/3600-s.break_minutes/60.0) hours
   from public.attendance_shifts s left join public.attendance_pay_snapshots p on p.shift_id=s.id
   where s.status='posted' and (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between period.starts_on and period.ends_on
   group by coalesce(s.department_snapshot,'UNASSIGNED')) by_department),
 'expenses',(select jsonb_build_object(
    'posted_by_category',coalesce(jsonb_object_agg(category,jsonb_build_object('rows',row_count,'amount_vnd',amount_vnd::text)),'{}'::jsonb)
  ) from (select category,count(*) row_count,sum(amount_vnd) amount_vnd from public.expenses
   where status='posted' and spent_on between period.starts_on and period.ends_on group by category) by_category),
 'depreciation',(select jsonb_build_object('rows',count(*),'amount_vnd',sum(amount_vnd)::text)
  from public.depreciation_entries where period_start between period.starts_on and period.ends_on),
 'cash_accounts',(select jsonb_build_object(
    'active_accounts',count(*),'accounts_with_opening_balance',count(*) filter(where initialized),
    'ledger_balance_if_all_initialized',case when count(*)>0 and bool_and(initialized) then sum(balance)::text end
  ) from (select a.id,
    exists(select 1 from public.entry_journal j where j.action='cash' and j.input->>'category'='opening' and j.input->>'account_id'=a.id::text and j.business_date<=period.ends_on) initialized,
    coalesce((select sum(case when c.direction='in' then c.amount_vnd else -c.amount_vnd end) from public.cash_ledger c where c.account_id=a.id and c.occurred_on<=period.ends_on and c.effective),0)::numeric balance
   from public.bank_accounts a where not a.archived) accounts),
 'inventory_minimums',(select jsonb_build_object(
    'items_with_minimum',count(*),'below_minimum',count(*) filter(where q.quantity is not null and m.minimum_quantity is not null and q.quantity<m.minimum_quantity),
    'unknown_quantity',count(*) filter(where q.quantity is null and m.minimum_quantity is not null),
    'unknown_minimum',count(*) filter(where m.minimum_quantity is null)
  ) from public.materials m cross join public.warehouses w
  cross join lateral(select case when m.usage_unit_id is not null then private.inventory_quantity(w.id,period.ends_on,m.id,m.usage_unit_id) end quantity) q
  where not m.archived and w.active and w.kind='ingredient')
)) as diagnostic
from period;
