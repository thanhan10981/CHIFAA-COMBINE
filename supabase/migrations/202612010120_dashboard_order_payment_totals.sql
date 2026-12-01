begin;
set local lock_timeout='5s';

-- The Operations cash card requested by the owner is collected order money,
-- not the reconciled cash/bank account balance. Keep both measures distinct.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.dashboard_summary(date)'::regprocedure) into definition;

 old_fragment='revenue_yesterday numeric;cash_balance numeric;';
 new_fragment=old_fragment||'order_payments numeric;';
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'DASHBOARD_ORDER_PAYMENT_DECLARATION_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 old_fragment=$old$if private.can('payments','view') then select sum(amount_vnd) into received from public.payment_receipts where status='posted' and received_on=p_date;end if;$old$;
 new_fragment=$new$if private.can('payments','view') then
  select sum(amount_vnd) into received from public.payment_receipts where status='posted' and received_on=p_date;
 end if;
 if private.can('payments','view') and private.can('receivables','view') and private.can('sales','view') and private.can('kiosk','view') then
  select coalesce(sum(a.amount_vnd),0) into order_payments
  from public.receipt_allocations a
  join public.payment_receipts r on r.id=a.receipt_id and r.status='posted' and r.received_on=p_date
  join public.bank_accounts ba on ba.id=r.account_id and ba.kind in('cash','bank')
  join public.receivables rv on rv.id=a.receivable_id and rv.sales_document_id is not null
  join public.sales_documents sd on sd.id=rv.sales_document_id and sd.status='posted';
 end if;$new$;
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'DASHBOARD_ORDER_PAYMENT_QUERY_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;

 old_fragment=$fragment$'cash_balance_vnd',cash_balance::text,$fragment$;
 new_fragment=$fragment$'cash_balance_vnd',cash_balance::text,'order_cash_bank_vnd',order_payments::text,$fragment$;
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'DASHBOARD_ORDER_PAYMENT_OUTPUT_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;
 execute definition;
end $patch$;

notify pgrst,'reload schema';
commit;
