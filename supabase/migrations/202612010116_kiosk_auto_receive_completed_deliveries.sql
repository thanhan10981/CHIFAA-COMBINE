begin;

-- The owner wants completed deliveries to DB09 counted as kiosk stock
-- directly. Keep the received stock traceable to each posted delivery item;
-- canceled orders and deliveries to other stores never create kiosk lots.
alter table public.stores
 add column kiosk_stock_warehouse_id uuid references public.warehouses(id);

-- Configure the destination only when there is exactly one active kiosk
-- warehouse. If a deployment has several, leave it unset so an operator can
-- continue using the explicit receive flow and choose the correct warehouse.
update public.stores s set kiosk_stock_warehouse_id=(
 select w.id from public.warehouses w where w.kind='kiosk' and w.active limit 1
)
where s.code='DB09' and s.kiosk_stock_destination
 and (select count(*) from public.warehouses w where w.kind='kiosk' and w.active)=1;

create function private.auto_receive_kiosk_order_delivery()
returns trigger language plpgsql security definer set search_path='' as $$
declare configured_warehouse_id uuid;
begin
 if new.status<>'fulfilled' or old.status is not distinct from new.status then return new; end if;
 select s.kiosk_stock_warehouse_id into configured_warehouse_id
 from public.stores s where s.id=new.store_id and s.kiosk_stock_destination;
 if configured_warehouse_id is null or not exists(select 1 from public.warehouses w where w.id=configured_warehouse_id and w.active and w.kind='kiosk') then
  return new;
 end if;

 insert into public.kiosk_return_lots(
  source_line_id,source_line_version,source_document_version,product_id,store_id,
  quantity,approved_on,received_on,warehouse_id,status,note,origin_kind,delivery_item_id
 )
 select sl.id,sl.version,sd.version,di.product_id,sd.store_id,di.quantity,
        d.delivery_date,d.delivery_date,configured_warehouse_id,'received',
        'Tự nhập tồn từ đơn giao hoàn tất đến điểm ki-ốt.', 'delivery',di.id
 from public.deliveries d
 join public.sales_documents sd on sd.delivery_id=d.id and sd.status='posted'
 join public.delivery_items di on di.delivery_id=d.id
 join public.sales_lines sl on sl.document_id=sd.id and sl.product_id=di.product_id
 where d.order_id=new.id and d.store_id=new.store_id and d.status='posted'
  and not exists(select 1 from public.kiosk_return_lots r
   where r.delivery_item_id=di.id);
 return new;
end $$;
revoke all on function private.auto_receive_kiosk_order_delivery() from public,anon,authenticated;

create trigger customer_orders_auto_kiosk_receipt
 after update of status on public.customer_orders
 for each row when (new.status='fulfilled' and old.status is distinct from new.status)
 execute function private.auto_receive_kiosk_order_delivery();

-- Backfill completed, posted DB09 deliveries that have no existing active
-- receipt. Existing manual receipts (including partial actual quantities) are
-- preserved and never duplicated.
insert into public.kiosk_return_lots(
 source_line_id,source_line_version,source_document_version,product_id,store_id,
 quantity,approved_on,received_on,warehouse_id,status,note,origin_kind,delivery_item_id
)
select sl.id,sl.version,sd.version,di.product_id,sd.store_id,di.quantity,
       d.delivery_date,d.delivery_date,s.kiosk_stock_warehouse_id,'received',
       'Tự nhập tồn từ đơn giao hoàn tất đến điểm ki-ốt.', 'delivery',di.id
from public.stores s
join public.customer_orders o on o.store_id=s.id and o.status='fulfilled'
join public.deliveries d on d.order_id=o.id and d.store_id=s.id and d.status='posted'
join public.sales_documents sd on sd.delivery_id=d.id and sd.status='posted'
join public.delivery_items di on di.delivery_id=d.id
join public.sales_lines sl on sl.document_id=sd.id and sl.product_id=di.product_id
join public.warehouses w on w.id=s.kiosk_stock_warehouse_id and w.active and w.kind='kiosk'
where s.kiosk_stock_destination
 and not exists(select 1 from public.kiosk_return_lots r
  where r.delivery_item_id=di.id);

-- Mark the report contract so clients can detect the automatic-receipt rule.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.kiosk_report(date,date,integer,integer)'::regprocedure) into definition;
 old_fragment='''delivery_sources'',delivery_sources,''return_history'',return_history,''kiosk_delivery_scope_version'',1,''valuation'',valuation,''checked_at'',now())';
 new_fragment='''delivery_sources'',delivery_sources,''return_history'',return_history,''kiosk_delivery_scope_version'',2,''valuation'',valuation,''checked_at'',now())';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_AUTO_RECEIPT_REPORT_VERSION_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);
end $patch$;

notify pgrst,'reload schema';
commit;
