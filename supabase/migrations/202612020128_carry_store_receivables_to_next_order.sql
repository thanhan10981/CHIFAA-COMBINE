begin;

-- Read the outstanding balance from the receivable ledger. Old debt is shown
-- on the next bill as a separate carry-forward line, never as new revenue.
do $migration$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.order_delivery_detail(uuid)'::regprocedure) into definition;
 old_fragment=$old$'order_status',current_order.status,$old$;
 new_fragment=old_fragment||$new$'prior_store_debt_vnd',case when private.can('receivables','view') then coalesce((
  select sum(greatest(0,r.amount_vnd+coalesce(adj.amount_vnd,0)-coalesce(alloc.amount_vnd,0)))
  from public.receivables r
  left join lateral(select sum(a.amount_vnd) amount_vnd from public.debt_adjustments a where a.receivable_id=r.id and a.adjustment_on<=current_order.delivery_date) adj on true
  left join lateral(select sum(a.amount_vnd) amount_vnd from public.receipt_allocations a join public.payment_receipts p on p.id=a.receipt_id where a.receivable_id=r.id and p.status='posted' and p.received_on<=current_order.delivery_date) alloc on true
  where r.store_id=current_order.store_id and r.active and r.incurred_on<=current_order.delivery_date
   and (r.sales_document_id is null or r.sales_document_id not in(select sd.id from public.sales_documents sd join public.deliveries d on d.id=sd.delivery_id where d.order_id=current_order.id))
 ),0)::text end,$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'PRIOR_STORE_DEBT_DETAIL_PATCH_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);

end $migration$;

create or replace function public.fulfill_order_delivery_settle(p_order uuid,p_expected_version bigint,p_method text,p_account uuid,p_paid_vnd bigint,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 cached jsonb; current_order public.customer_orders; fulfilled jsonb; receivable_id uuid; sales_id uuid;
 gross bigint; due bigint; prior_due bigint; bill_due bigint; current_paid bigint:=0; remaining_paid bigint;
 credit record; available_credit bigint; application_id uuid; receipt_id uuid; account_kind text;
 delivery_key uuid; allocation record; allocation_amount bigint;
begin
 if p_method not in ('cash','bank','receivable') or p_paid_vnd is null or p_paid_vnd<0 or p_key is null then raise exception 'INVALID_DELIVERY_SETTLEMENT';end if;
 if p_method='receivable' and (p_paid_vnd<>0 or p_account is not null) then raise exception 'INVALID_DELIVERY_SETTLEMENT';end if;
 if p_method in ('cash','bank') and (p_paid_vnd<=0 or p_account is null or not private.can('cash','create') or not private.can('payments','approve')) then raise exception 'PAYMENT_REQUIRED';end if;
 if not private.can('receivables','create') then raise exception 'FORBIDDEN';end if;
 cached=private.begin_request(p_key,'order:fulfill-delivery-settle',jsonb_build_object('order',p_order,'version',p_expected_version,'method',p_method,'account',p_account,'paid',p_paid_vnd));
 if cached is not null then return cached;end if;
 select * into strict current_order from public.customer_orders where id=p_order;
 if current_order.store_id is null then raise exception 'ORDER_STORE_REQUIRED';end if;
 perform pg_advisory_xact_lock(hashtextextended('order-settlement:'||current_order.store_id::text,0));
 prior_due=coalesce((
  select sum(greatest(0,r.amount_vnd+coalesce(adj.amount_vnd,0)-coalesce(alloc.amount_vnd,0)))
  from public.receivables r
  left join lateral(select sum(a.amount_vnd) amount_vnd from public.debt_adjustments a where a.receivable_id=r.id and a.adjustment_on<=current_order.delivery_date) adj on true
  left join lateral(select sum(a.amount_vnd) amount_vnd from public.receipt_allocations a join public.payment_receipts p on p.id=a.receipt_id where a.receivable_id=r.id and p.status='posted' and p.received_on<=current_order.delivery_date) alloc on true
  where r.store_id=current_order.store_id and r.active and r.incurred_on<=current_order.delivery_date
 ),0);
 if p_method in ('cash','bank') then
  select kind into account_kind from public.bank_accounts where id=p_account and not archived;
  if account_kind is distinct from p_method then raise exception 'PAYMENT_ACCOUNT_KIND_MISMATCH';end if;
 end if;
 delivery_key=md5(p_key::text||':order-delivery-base')::uuid;
 fulfilled=public.fulfill_order_delivery(p_order,p_expected_version,delivery_key);
 receivable_id=(fulfilled->>'receivable_id')::uuid;sales_id=(fulfilled->>'sales_document_id')::uuid;gross=(fulfilled->>'revenue_vnd')::bigint;due=gross;
 for credit in
  select l.id support_line_id,l.support_amount_vnd-coalesce((select sum(a.amount_vnd) from public.order_return_credit_applications a where a.support_line_id=l.id),0) available_vnd
  from public.order_return_support_lines l join public.order_return_supports s on s.id=l.support_id join public.deliveries d on d.id=s.delivery_id
  join public.customer_orders prior on prior.id=d.order_id
  where prior.store_id=current_order.store_id and s.returned_on<current_order.delivery_date and s.status='posted' and s.disposition='returned'
   and l.support_amount_vnd>coalesce((select sum(a.amount_vnd) from public.order_return_credit_applications a where a.support_line_id=l.id),0)
  order by s.returned_on,s.created_at,l.id for update of l,s
 loop
  exit when due<=0;available_credit=least(credit.available_vnd::bigint,due);
  if available_credit>0 then
   insert into public.debt_adjustments(receivable_id,adjustment_on,amount_vnd,reason)
    values(receivable_id,current_order.delivery_date,-available_credit,'Cấn giá trị hàng trả từ đơn trước vào đơn '||p_order::text||'; tham chiếu dòng hoàn '||credit.support_line_id::text);
   insert into public.order_return_credit_applications(support_line_id,receivable_id,amount_vnd) values(credit.support_line_id,receivable_id,available_credit);
   insert into public.order_revenue_adjustments(support_line_id,target_receivable_id,business_date,store_id,product_id,kind,amount_vnd,reason)
    select credit.support_line_id,receivable_id,current_order.delivery_date,current_order.store_id,di.product_id,'returned_credit',-available_credit,
     'Cấn hàng trả từ đơn trước vào doanh thu đơn '||p_order::text
    from public.order_return_support_lines rl join public.delivery_items di on di.id=rl.delivery_item_id where rl.id=credit.support_line_id;
   due=due-available_credit;
  end if;
 end loop;
 bill_due=prior_due+due;
 if p_paid_vnd>bill_due then raise exception 'PAYMENT_EXCEEDS_BALANCE';end if;
 if current_order.store_credit_requested and p_paid_vnd>prior_due then raise exception 'STORE_CREDIT_PRIOR_PAYMENT_EXCEEDED';end if;
 update public.sales_documents set delivery_payment_method=case when current_order.store_credit_requested then 'receivable' else p_method end,
  delivery_paid_vnd=0,delivery_old_deduction_vnd=gross-due where id=sales_id;
 if p_paid_vnd>0 then
  if not private.can('payments','create') then raise exception 'FORBIDDEN';end if;
  insert into public.payment_receipts(store_id,account_id,received_on,amount_vnd,status,note)
   values(current_order.store_id,p_account,current_order.delivery_date,p_paid_vnd,'posted','Thu khi giao đơn '||left(replace(p_order::text,'-',''),8)) returning id into receipt_id;
  remaining_paid=p_paid_vnd;
  for allocation in
   select r.id,r.incurred_on,greatest(0,r.amount_vnd+coalesce(adj.amount_vnd,0)-coalesce(alloc.amount_vnd,0)) balance_vnd
   from public.receivables r
   left join lateral(select sum(a.amount_vnd) amount_vnd from public.debt_adjustments a where a.receivable_id=r.id and a.adjustment_on<=current_order.delivery_date) adj on true
   left join lateral(select sum(a.amount_vnd) amount_vnd from public.receipt_allocations a join public.payment_receipts p on p.id=a.receipt_id where a.receivable_id=r.id and p.status='posted' and p.received_on<=current_order.delivery_date) alloc on true
   where r.store_id=current_order.store_id and r.active and r.incurred_on<=current_order.delivery_date and r.id<>receivable_id
    and r.amount_vnd+coalesce(adj.amount_vnd,0)-coalesce(alloc.amount_vnd,0)>0
   order by r.incurred_on,r.id for update of r
  loop
   exit when remaining_paid<=0;
   allocation_amount=least(remaining_paid,allocation.balance_vnd);
   insert into public.receipt_allocations(receipt_id,receivable_id,amount_vnd) values(receipt_id,allocation.id,allocation_amount);
   remaining_paid=remaining_paid-allocation_amount;
  end loop;
  if remaining_paid>0 then
   current_paid=remaining_paid;
   insert into public.receipt_allocations(receipt_id,receivable_id,amount_vnd) values(receipt_id,receivable_id,remaining_paid);
  end if;
  update public.sales_documents set delivery_paid_vnd=current_paid where id=sales_id;
  insert into public.cash_ledger(account_id,occurred_on,direction,amount_vnd,receipt_id,note)
   values(p_account,current_order.delivery_date,'in',p_paid_vnd,receipt_id,'Thu khi giao đơn '||left(replace(p_order::text,'-',''),8));
 end if;
 return private.finish_request(p_key,jsonb_build_object('order_id',p_order,'delivery_id',fulfilled->>'delivery_id','sales_document_id',sales_id,'receivable_id',receivable_id,
  'revenue_vnd',gross::text,'old_deduction_vnd',(gross-due)::text,'paid_vnd',p_paid_vnd::text,'payment_method',p_method,
  'receipt_id',receipt_id,'outstanding_vnd',(due-current_paid)::text,
  'prior_store_debt_vnd',case when private.can('receivables','view') then prior_due::text end,
  'prior_store_debt_paid_vnd',case when private.can('receivables','view') then least(p_paid_vnd,prior_due)::text end,
  'bill_due_vnd',case when private.can('receivables','view') then bill_due::text end,
  'bill_outstanding_vnd',case when private.can('receivables','view') then (bill_due-p_paid_vnd)::text end,'status','fulfilled'));
end $$;

notify pgrst,'reload schema';
commit;
