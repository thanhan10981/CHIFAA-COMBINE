-- KH-03/04/05/09/10/12. Keep historical approved/posted orders on their original route.
begin;
alter table public.customer_orders add column kiosk_source_warehouse_id uuid references public.warehouses(id),
 add constraint kiosk_source_no_plan check(kiosk_source_warehouse_id is null or (order_source='kiosk_internal' and plan_id is null));
alter table public.kiosk_stock_issues add column customer_order_id uuid references public.customer_orders(id);
create index kiosk_issues_by_order on public.kiosk_stock_issues(customer_order_id) where customer_order_id is not null;

create view private.production_orders as select * from public.customer_orders where kiosk_source_warehouse_id is null;
revoke all on private.production_orders from public,anon,authenticated;

create function private.issue_kiosk_order(o public.customer_orders) returns void
language plpgsql security definer set search_path='' as $$
declare
 warehouse uuid=o.kiosk_source_warehouse_id;
 business_day date=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
 item record; lot public.kiosk_return_lots; remaining numeric; take_qty numeric; receipt jsonb;
begin
 if not private.can('kiosk','approve') or not private.can('kiosk','view') or not private.can('products','view') or not private.can('stores','view') then raise exception 'KIOSK_APPROVAL_FORBIDDEN';end if;
 -- Legacy submissions have no source. Never guess between warehouses.
 if warehouse is null then
  select case when count(*)=1 then (array_agg(id))[1] end into warehouse from public.warehouses where active and kind='kiosk';
  if warehouse is null then raise exception 'KIOSK_SOURCE_REQUIRED';end if;
  update public.customer_orders set kiosk_source_warehouse_id=warehouse where id=o.id;
 end if;
 perform 1 from public.warehouses where id=warehouse and active and kind='kiosk' for share;
 if not found then raise exception 'KIOSK_SOURCE_REQUIRED';end if;
 for item in select product_id,sum(quantity) qty from public.customer_order_items
   where order_id=o.id and cancelled_at is null group by product_id order by product_id loop
  remaining=item.qty;
  for lot in select * from public.kiosk_return_lots where product_id=item.product_id and warehouse_id=warehouse
    and status='received' and received_on<=business_day order by received_on,id for update loop
   select least(remaining,lot.quantity
    -coalesce((select sum(i.quantity) from public.kiosk_sales s join public.kiosk_sale_items i on i.sale_id=s.id where s.lot_id=lot.id and s.status='posted'),0)
    -coalesce((select sum(i.quantity) from public.kiosk_stock_issues i where i.lot_id=lot.id and i.status='posted'),0)) into take_qty;
   if take_qty<=0 then continue;end if;
   receipt=public.kiosk_stock_issue('issue',lot.id,lot.version,business_day,
    jsonb_build_object('quantity',take_qty::text,'note','Xuất đơn ki-ốt '||o.id),gen_random_uuid());
   update public.kiosk_stock_issues set customer_order_id=o.id where id=(receipt->>'issue_id')::uuid;
   remaining=remaining-take_qty;
   exit when remaining=0;
  end loop;
  if remaining>0 then raise exception 'KIOSK_INSUFFICIENT_STOCK:%:%',item.product_id,remaining;end if;
 end loop;
end $$;
revoke all on function private.issue_kiosk_order(public.customer_orders) from public,anon,authenticated;

create function private.undo_kiosk_order(p_order uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare business_day date=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 if not private.can('kiosk','approve') or not private.can('kiosk','view') then raise exception 'KIOSK_APPROVAL_FORBIDDEN';end if;
 perform private.assert_open(business_day);
 perform 1 from public.kiosk_return_lots l join public.kiosk_stock_issues i on i.lot_id=l.id
  where i.customer_order_id=p_order and i.status='posted' order by l.product_id,l.received_on,l.id for update of l;
 update public.kiosk_stock_issues set status='reversed',reversed_on=business_day,reversal_note='Hủy đơn: '||left(p_reason,1980)
 where customer_order_id=p_order and status='posted';
 if not found then raise exception 'KIOSK_ISSUE_REQUIRED';end if;
end $$;
revoke all on function private.undo_kiosk_order(uuid,text) from public,anon,authenticated;

-- Preserve existing RPC grants, settlement, idempotency and history logic. Fail on schema drift.
create function pg_temp.patch_kiosk(fn text,needle text,replacement text,second_needle text default null,second_replacement text default null) returns void language plpgsql as $$
declare body text;
begin
 select pg_get_functiondef(p.oid) into strict body from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname in ('public','private') and p.proname=fn;
 if strpos(body,needle)=0 then raise exception 'KIOSK_PATCH_MISMATCH: % %',fn,needle;end if;
 if second_needle is not null then
  if strpos(body,second_needle)=0 then raise exception 'KIOSK_PATCH_MISMATCH: % %',fn,second_needle;end if;
  body=replace(body,second_needle,second_replacement);
 end if;
 execute replace(body,needle,replacement);
end $$;

do $$
declare body text;
begin
 body=pg_get_functiondef('public.kiosk_submit_internal_order(uuid,date,text,jsonb,text,uuid)'::regprocedure);
 body=replace(body,'p_key uuid)','p_key uuid, p_warehouse uuid)');
 body=replace(body,'select * into strict branch', 'if not exists(select 1 from public.warehouses where id=p_warehouse and active and kind=''kiosk'') then raise exception ''KIOSK_SOURCE_REQUIRED'';end if;
 select * into strict branch');
 body=replace(body,'''store'',p_store,''date''','''warehouse'',p_warehouse,''store'',p_store,''date''');
 body=replace(body,'set order_source=', 'set kiosk_source_warehouse_id=p_warehouse,order_source=');
 if body not like '%kiosk_source_warehouse_id=p_warehouse%' then raise exception 'KIOSK_SUBMIT_PATCH_MISMATCH';end if;
 execute body;
end $$;
drop function public.kiosk_submit_internal_order(uuid,date,text,jsonb,text,uuid);
revoke all on function public.kiosk_submit_internal_order(uuid,date,text,jsonb,text,uuid,uuid) from public,anon;
grant execute on function public.kiosk_submit_internal_order(uuid,date,text,jsonb,text,uuid,uuid) to authenticated;

select pg_temp.patch_kiosk('review_order','automatic_plan=private.auto_schedule_approved_order(p_order);',
 $p$if current_order.order_source='kiosk_internal' then
   perform private.issue_kiosk_order(current_order);
  else automatic_plan=private.auto_schedule_approved_order(p_order);end if;$p$);
select pg_temp.patch_kiosk('review_order',$p$'plan_id',automatic_plan$p$,$p$'plan_id',automatic_plan,'kiosk_issued',p_approve and current_order.order_source='kiosk_internal'$p$);
select pg_temp.patch_kiosk('cancel_approved_order','if o.plan_id is not null then',
 'if o.kiosk_source_warehouse_id is not null then perform private.undo_kiosk_order(o.id,p_reason);end if;
 if o.plan_id is not null then');
select pg_temp.patch_kiosk('kiosk_stock_issue','if issue.version<>',
 $p$if issue.customer_order_id is not null then raise exception 'KIOSK_CANCEL_ORDER_REQUIRED';end if;
 if issue.version<>$p$);
select pg_temp.patch_kiosk('revise_approved_order_item','if o.plan_id is not null then',
 $p$if o.kiosk_source_warehouse_id is not null then raise exception 'KIOSK_CANCEL_ORDER_REQUIRED';end if;
 if o.plan_id is not null then$p$);
select pg_temp.patch_kiosk('schedule_order','if current_order.status<>','if current_order.kiosk_source_warehouse_id is not null or current_order.status<>');

do $$
declare fn text;
begin
 foreach fn in array array['production_demand_lines','order_material_demand','topping_material_needs',
  'confirm_all_store_production_ready','confirm_selected_store_production_ready','confirm_store_production_ready',
  'post_store_production_run','store_finished_goods_checks','store_production_diagnostics','store_production_readiness'] loop
  perform pg_temp.patch_kiosk(fn,'public.customer_orders','private.production_orders');
 end loop;
 foreach fn in array array['finished_goods_balance','finished_goods_min_balance'] loop
  perform pg_temp.patch_kiosk(fn,'d.id=i.delivery_id','d.id=i.delivery_id and not exists(select 1 from public.customer_orders ko where ko.id=d.order_id and ko.kiosk_source_warehouse_id is not null)');
 end loop;
end $$;

select pg_temp.patch_kiosk('fulfill_order_delivery',$p$not private.can('production','view')$p$,
 $p$(not private.can('production','view') and not (private.can('kiosk','view') and exists(
  select 1 from public.customer_orders where id=p_order and kiosk_source_warehouse_id is not null)))$p$);
select pg_temp.patch_kiosk('fulfill_order_delivery','insert into public.deliveries(',
 $p$elsif not exists(select 1 from public.kiosk_stock_issues where customer_order_id=p_order and status='posted') then raise exception 'KIOSK_ISSUE_REQUIRED';end if;
 insert into public.deliveries($p$,'-- Serialize competing','if current_order.kiosk_source_warehouse_id is null then
 -- Serialize competing');
select pg_temp.patch_kiosk('fulfill_order_delivery','where i.order_id=p_order order by','where i.order_id=p_order and i.cancelled_at is null order by');
select pg_temp.patch_kiosk('fulfill_order_delivery',$p$'Giao đủ theo đơn; tồn thành phẩm giảm theo chứng từ giao.'$p$,
 $p$case when current_order.kiosk_source_warehouse_id is not null then 'Đã giao từ tồn ki-ốt đã xuất khi duyệt.' else 'Giao đủ theo đơn; tồn thành phẩm giảm theo chứng từ giao.' end$p$);
select pg_temp.patch_kiosk('auto_receive_kiosk_order_delivery','if configured_warehouse_id is null','if new.kiosk_source_warehouse_id=configured_warehouse_id or configured_warehouse_id is null');
select pg_temp.patch_kiosk('receive_kiosk_order_delivery','if delivery.status<>','if exists(select 1 from public.customer_orders where id=delivery.order_id and kiosk_source_warehouse_id=p_warehouse) or delivery.status<>');
select pg_temp.patch_kiosk('kiosk_report','where o.id=d.order_id and o.status','where o.id=d.order_id and o.kiosk_source_warehouse_id is distinct from ks.kiosk_stock_warehouse_id and o.status');
select pg_temp.patch_kiosk('order_customer_summary',$p$'id',o.id,'code'$p$,$p$'kiosk_issued',o.kiosk_source_warehouse_id is not null,'id',o.id,'code'$p$);
select pg_temp.patch_kiosk('order_delivery_detail',$p$'order_status',current_order.status$p$,$p$'kiosk_source_name',(select name from public.warehouses where id=current_order.kiosk_source_warehouse_id),'kiosk_order',current_order.kiosk_source_warehouse_id is not null or (current_order.order_source='kiosk_internal' and current_order.status='submitted'),'order_status',current_order.status$p$);
select pg_temp.patch_kiosk('order_delivery_detail',$p$'available_quantity',case when$p$,
 $p$'available_quantity',case when current_order.kiosk_source_warehouse_id is not null then
 (select sum(si.quantity)::text from public.kiosk_stock_issues si join public.kiosk_return_lots l on l.id=si.lot_id where si.customer_order_id=p_order and l.product_id=i.product_id and si.status='posted')
 when$p$);
drop function pg_temp.patch_kiosk(text,text,text,text,text);
commit;
