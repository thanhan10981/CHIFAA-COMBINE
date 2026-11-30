-- Expose the prior-order credit actually applied to this invoice.
-- Never infer an invoice deduction from the store's unrelated receivable balance.
do $migration$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.order_delivery_detail(uuid)'::regprocedure) into definition;
 old_fragment=$old$'order_status',current_order.status,$old$;
 new_fragment=old_fragment||$new$'old_deduction_vnd',coalesce((select sd.delivery_old_deduction_vnd
  from public.sales_documents sd where sd.delivery_id=delivery.id and sd.status='posted'),0)::text,$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'ORDER_INVOICE_CREDIT_DETAIL_PATCH_MISMATCH';end if;
 execute replace(definition,old_fragment,new_fragment);
end $migration$;
