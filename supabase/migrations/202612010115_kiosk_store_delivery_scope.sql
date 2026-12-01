begin;

-- Identify which retail store's completed deliveries can be received into
-- kiosk stock. The store code comes from the owner's screenshot (DB09).
alter table public.stores
 add column kiosk_stock_destination boolean not null default false;

update public.stores set kiosk_stock_destination=true where code='DB09';

-- Show completed, posted deliveries for the explicitly configured kiosk
-- destination regardless of whether they were entered through the portal or
-- internal POS. A cancelled order is never offered for receipt.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.kiosk_report(date,date,integer,integer)'::regprocedure) into definition;
 old_fragment='where d.status=''posted'' and d.order_id is not null and exists(select 1 from public.customer_orders o where o.id=d.order_id and o.order_source=''kiosk_internal'') and d.delivery_date between p_from and p_to';
 new_fragment='where d.status=''posted'' and d.order_id is not null and exists(select 1 from public.customer_orders o join public.stores ks on ks.id=o.store_id where o.id=d.order_id and o.status=''fulfilled'' and o.store_id=d.store_id and ks.kiosk_stock_destination) and d.delivery_date between p_from and p_to';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_STORE_DELIVERY_REPORT_GUARD_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);

 select pg_get_functiondef('public.receive_kiosk_order_delivery(uuid,date,uuid,jsonb,text,uuid)'::regprocedure) into definition;
 old_fragment='if delivery.status<>''posted'' or delivery.order_id is null or p_date<delivery.delivery_date or not exists(select 1 from public.customer_orders o where o.id=delivery.order_id and o.order_source=''kiosk_internal'') then raise exception ''ORDER_DELIVERY_REQUIRED'';end if;';
 new_fragment='if delivery.status<>''posted'' or delivery.order_id is null or p_date<delivery.delivery_date or not exists(select 1 from public.customer_orders o join public.stores ks on ks.id=o.store_id where o.id=delivery.order_id and o.status=''fulfilled'' and o.store_id=delivery.store_id and ks.kiosk_stock_destination) then raise exception ''ORDER_DELIVERY_REQUIRED'';end if;';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_STORE_DELIVERY_RECEIPT_GUARD_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);

 select pg_get_functiondef('public.kiosk_report(date,date,integer,integer)'::regprocedure) into definition;
 old_fragment='''delivery_sources'',delivery_sources,''return_history'',return_history,''valuation'',valuation,''checked_at'',now())';
 new_fragment='''delivery_sources'',delivery_sources,''return_history'',return_history,''kiosk_delivery_scope_version'',1,''valuation'',valuation,''checked_at'',now())';
 if strpos(definition,old_fragment)=0 then raise exception 'KIOSK_STORE_DELIVERY_VERSION_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);
end $patch$;

notify pgrst,'reload schema';
commit;
