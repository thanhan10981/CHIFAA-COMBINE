begin;
-- A store run by CHIFAA's own staff or by a collaborator is marked at the start
-- of its name: "NB · …" or "CTV · …". Such a store pays only for what it sold and
-- never gets a discount. The mark is the whole setting; removing it restores the
-- ordinary partner rules. Posted documents are never rewritten.
create function private.marked_store(p_store uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select name ~* '^\s*(NB|CTV)([\s·.:|–-]|$)' from public.stores where id=p_store),false)$$;
create function private.own_store(p_store uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select kiosk_stock_destination from public.stores where id=p_store),false) or private.marked_store(p_store)$$;
revoke all on function private.marked_store(uuid),private.own_store(uuid) from public,anon,authenticated;
do $patch$
declare definition text;changed text;step record;
begin
 for step in select * from(values
  -- Discounts: always zero for a marked store.
  ('private.commercial_offer(uuid,uuid,date)',$old$ case when pol.id is not null then$old$,$new$ case when private.marked_store(p_store) then 0 when pol.id is not null then$new$),
  ('private.order_quantity_discount_eligible(uuid,uuid,date)',$old$ select coalesce((select pol.enabled$old$,$new$ select not private.marked_store(p_store) and coalesce((select pol.enabled$new$),
  ('private.store_order_discount_rate(uuid,date,numeric)',$old$coalesce(policy.enabled,false)$old$,$new$coalesce(policy.enabled,false) and not private.marked_store(p_store)$new$),
  ('private.store_order_discount_rate(uuid,uuid,date,numeric)',$old$coalesce(policy.enabled,false)$old$,$new$coalesce(policy.enabled,false) and not private.marked_store(p_store)$new$),
  -- Returns: goods an own store hands back leave the bill they came from, at the
  -- billed price, and are used up at once so no later order can deduct them.
  ('public.record_order_return_event(uuid,date,text,uuid,jsonb,text,uuid)',$old$inserted_line uuid;$old$,$new$inserted_line uuid; own boolean;$new$),
  ('public.record_order_return_event(uuid,date,text,uuid,jsonb,text,uuid)',$old$ if p_event_on<delivery.delivery_date or$old$,$new$ own=private.own_store((select store_id from public.customer_orders where id=delivery.order_id));
 if own and p_disposition='destroyed_credit' then raise exception 'OWN_STORE_NO_NEXT_ORDER_CREDIT';end if;
 if p_event_on<delivery.delivery_date or$new$),
  ('public.record_order_return_event(uuid,date,text,uuid,jsonb,text,uuid)',$old$if p_disposition='destroyed' then
   mode='order_price'$old$,$new$if own or p_disposition='destroyed' then
   mode='order_price'$new$),
  ('public.record_order_return_event(uuid,date,text,uuid,jsonb,text,uuid)',$old$if p_disposition='destroyed' then mode='order_price'$old$,$new$if own or p_disposition='destroyed' then mode='order_price'$new$),
  ('public.record_order_return_event(uuid,date,text,uuid,jsonb,text,uuid)',$old$  if p_disposition='returned' then
   insert into public.kiosk_return_lots$old$,$new$  if own and p_disposition='returned' and amount>0 then
   select r.id into strict source_receivable from public.receivables r where r.sales_document_id=sale_line.document_id for update;
   insert into public.debt_adjustments(receivable_id,adjustment_on,amount_vnd,reason)
    values(source_receivable,p_event_on,-amount::bigint,'Thu hồi từ điểm bán nội bộ/cộng tác viên; trừ vào chính đơn này, không cấn sang đơn sau. Tham chiếu hoàn/hủy '||support_id::text);
   insert into public.order_return_credit_applications(support_line_id,receivable_id,amount_vnd) values(inserted_line,source_receivable,amount::bigint);
   insert into public.order_revenue_adjustments(support_line_id,target_receivable_id,business_date,store_id,product_id,kind,amount_vnd,reason)
    select inserted_line,source_receivable,p_event_on,sd.store_id,sale_line.product_id,'returned_credit',-amount::bigint,'Thu hồi từ điểm bán nội bộ/cộng tác viên; tham chiếu hoàn/hủy '||support_id::text
    from public.sales_documents sd where sd.id=sale_line.document_id;
  end if;
  if p_disposition='returned' then
   insert into public.kiosk_return_lots$new$),
  ('public.record_order_return_event(uuid,date,text,uuid,jsonb,text,uuid)',$old$'credit_next_order',p_disposition in ('returned','destroyed_credit')$old$,$new$'credit_next_order',not own and p_disposition in ('returned','destroyed_credit')$new$),
  -- Daily order table: a return taken off its own bill is not an "old order" deduction.
  ('public.order_customer_summary(date)',$old$'old_deduction_vnd',coalesce((select sum(a.amount_vnd) from public.order_return_credit_applications a join public.receivables r on r.id=a.receivable_id join public.sales_documents sd on sd.id=r.sales_document_id join public.deliveries d on d.id=sd.delivery_id where d.order_id=o.id),0)::text,'cancelled_loss_vnd',coalesce(($old$,
   $new$'old_deduction_vnd',coalesce((select sum(a.amount_vnd) from public.order_return_credit_applications a join public.receivables r on r.id=a.receivable_id join public.sales_documents sd on sd.id=r.sales_document_id join public.deliveries d on d.id=sd.delivery_id where d.order_id=o.id and not exists(select 1 from public.order_return_support_lines sl join public.order_return_supports ss on ss.id=sl.support_id where sl.id=a.support_line_id and ss.delivery_id=d.id)),0)::text,'own_return_vnd',coalesce((select sum(a.amount_vnd) from public.order_return_credit_applications a join public.receivables r on r.id=a.receivable_id join public.sales_documents sd on sd.id=r.sales_document_id join public.deliveries d on d.id=sd.delivery_id join public.order_return_support_lines sl on sl.id=a.support_line_id join public.order_return_supports ss on ss.id=sl.support_id and ss.delivery_id=d.id where d.order_id=o.id),0)::text,'cancelled_loss_vnd',coalesce(($new$)
 )v(signature,old,new) loop
  definition=pg_get_functiondef(step.signature::regprocedure);
  if (length(definition)-length(replace(definition,step.old,'')))/length(step.old)<>1 then raise exception 'OWN_STORE_PATCH_MISMATCH: % %',step.signature,left(step.old,60);end if;
  changed=replace(definition,step.old,step.new);
  execute changed;
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
