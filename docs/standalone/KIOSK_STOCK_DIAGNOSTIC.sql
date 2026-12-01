-- Read-only kiosk stock reconciliation. Run in Supabase SQL Editor.
-- Set the cutoff date to the date selected on Thu hồi & ki-ốt.
-- This script does not call write RPCs or modify business data.
-- Requires migrations 202611230061 and 202612010110-112 to be applied.

-- 0) Confirm that the live database has the columns/tables the current UI
-- requires. If any expected row is missing, do not trust the current report;
-- apply/reconcile migrations before comparing its displayed totals.
select x.object_name, x.present
from (values
 ('kiosk_return_lots.origin_kind', exists(select 1 from information_schema.columns where table_schema='public' and table_name='kiosk_return_lots' and column_name='origin_kind')),
 ('kiosk_return_lots.delivery_item_id', exists(select 1 from information_schema.columns where table_schema='public' and table_name='kiosk_return_lots' and column_name='delivery_item_id')),
 ('kiosk_return_lots.order_return_support_line_id', exists(select 1 from information_schema.columns where table_schema='public' and table_name='kiosk_return_lots' and column_name='order_return_support_line_id')),
 ('kiosk_stock_issues', to_regclass('public.kiosk_stock_issues') is not null),
 ('customer_orders.order_source', exists(select 1 from information_schema.columns where table_schema='public' and table_name='customer_orders' and column_name='order_source'))
) x(object_name,present)
order by x.object_name;

-- 1) Lot ledger as of cutoff: received return/delivery quantities minus
-- kiosk sales and non-sale issues effective by that date. Includes depleted
-- lots so the arithmetic can be checked, not only positive balances.
with params as (select date '2026-12-01' as cutoff), lot_ledger as (
 select r.id lot_id,r.origin_kind,r.status,r.received_on,r.warehouse_id,w.name warehouse,
        r.store_id,s.name store,r.product_id,p.code product_code,p.name product,
        r.quantity received_quantity,
        coalesce(sales.quantity,0) sold_quantity,
        coalesce(issues.quantity,0) issued_quantity,
        r.quantity-coalesce(sales.quantity,0)-coalesce(issues.quantity,0) calculated_balance,
        r.order_return_support_line_id,r.delivery_item_id,r.note
 from public.kiosk_return_lots r
 join public.warehouses w on w.id=r.warehouse_id
 join public.stores s on s.id=r.store_id
 join public.products p on p.id=r.product_id
 cross join params x
 left join lateral (
  select sum(i.quantity) quantity
  from public.kiosk_sales k join public.kiosk_sale_items i on i.sale_id=k.id
  where k.lot_id=r.id and k.status='posted' and k.sold_on<=x.cutoff
 ) sales on true
 left join lateral (
  select sum(i.quantity) quantity
  from public.kiosk_stock_issues i
  where i.lot_id=r.id and i.issue_on<=x.cutoff
    and (i.status='posted' or i.reversed_on>x.cutoff)
 ) issues on true
 where r.status='received' and r.received_on<=x.cutoff
)
select * from lot_ledger
order by warehouse,product_code,received_on,lot_id;

-- 2) Actual on-hand by kiosk warehouse and product, with returns/deliveries
-- kept separate. Negative balance is explicitly visible as a reconciliation
-- error instead of being hidden by a positive-stock filter.
with params as (select date '2026-12-01' as cutoff), lot_ledger as (
 select r.warehouse_id,w.name warehouse,r.product_id,p.code product_code,p.name product,
        r.origin_kind,r.quantity received_quantity,
        coalesce(sales.quantity,0) sold_quantity,coalesce(issues.quantity,0) issued_quantity,
        r.quantity-coalesce(sales.quantity,0)-coalesce(issues.quantity,0) balance
 from public.kiosk_return_lots r
 join public.warehouses w on w.id=r.warehouse_id
 join public.products p on p.id=r.product_id
 cross join params x
 left join lateral (select sum(i.quantity) quantity from public.kiosk_sales k
   join public.kiosk_sale_items i on i.sale_id=k.id
   where k.lot_id=r.id and k.status='posted' and k.sold_on<=x.cutoff) sales on true
 left join lateral (select sum(i.quantity) quantity from public.kiosk_stock_issues i
   where i.lot_id=r.id and i.issue_on<=x.cutoff
    and (i.status='posted' or i.reversed_on>x.cutoff)) issues on true
 where r.status='received' and r.received_on<=x.cutoff
)
select warehouse_id,warehouse,product_id,product_code,product,
       sum(received_quantity) received_total,
       sum(received_quantity) filter(where origin_kind='return') returned_received,
       sum(received_quantity) filter(where origin_kind='delivery') delivery_received,
       sum(sold_quantity) sold_total,sum(issued_quantity) issued_total,
       sum(balance) on_hand,
       count(*) filter(where balance<0) negative_lot_count,
       count(*) lot_count
from lot_ledger
group by warehouse_id,warehouse,product_id,product_code,product
order by warehouse,product_code;

-- 3) Source-to-receipt reconciliation. For each approved returned support
-- line and each eligible kiosk-internal delivery item, compare expected
-- source quantity with active received-lot quantity. This catches missing,
-- partial, duplicate, reversed, or wrongly-originated receipts.
with expected as (
 select 'return'::text source_kind,rl.id source_id,s.returned_on source_date,
        rl.delivery_item_id,di.product_id,rl.quantity expected_quantity
 from public.order_return_support_lines rl
 join public.order_return_supports s on s.id=rl.support_id
 join public.delivery_items di on di.id=rl.delivery_item_id
 where s.status='posted' and s.disposition='returned'
 union all
 select 'delivery',di.id,d.delivery_date,di.id,di.product_id,di.quantity
 from public.delivery_items di
 join public.deliveries d on d.id=di.delivery_id and d.status='posted'
 join public.customer_orders o on o.id=d.order_id and o.order_source='kiosk_internal'
 where not exists(select 1 from public.order_return_support_lines rl
   join public.order_return_supports s on s.id=rl.support_id
   where rl.delivery_item_id=di.id and s.status='posted' and s.disposition='returned')
), reconciled as (
 select e.*,p.code product_code,p.name product,
        coalesce(sum(r.quantity) filter(where r.status='received'),0) received_quantity,
        count(r.id) filter(where r.status<>'reversed') active_lot_count,
        string_agg(r.id::text||':'||r.status||':'||r.origin_kind,', ' order by r.created_at)
          filter(where r.id is not null) linked_lots
 from expected e join public.products p on p.id=e.product_id
 left join public.kiosk_return_lots r on
   (e.source_kind='return' and r.order_return_support_line_id=e.source_id)
   or (e.source_kind='delivery' and r.delivery_item_id=e.delivery_item_id)
 group by e.source_kind,e.source_id,e.source_date,e.delivery_item_id,
          e.product_id,e.expected_quantity,p.code,p.name
)
select source_kind,source_id,source_date,product_code,product,expected_quantity,
       received_quantity,active_lot_count,linked_lots,
       expected_quantity-received_quantity quantity_difference
from reconciled
where received_quantity<>expected_quantity or active_lot_count>1
order by source_date,source_kind,product_code;

-- 4) Inventory totals by source-origin; compare against query #2 and UI rows.
select r.origin_kind,r.status,w.name warehouse,p.code product_code,p.name product,
       count(*) lot_count,sum(r.quantity) received_quantity,
       min(r.received_on) first_received_on,max(r.received_on) last_received_on
from public.kiosk_return_lots r
join public.warehouses w on w.id=r.warehouse_id
join public.products p on p.id=r.product_id
where r.status='received'
group by r.origin_kind,r.status,w.name,p.code,p.name
order by w.name,p.code,r.origin_kind;
