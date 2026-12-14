begin;
-- New policy is prospective: never rewrite posted return snapshots.
alter table public.order_return_supports drop constraint order_return_supports_disposition_check;
alter table public.order_return_supports add constraint order_return_supports_disposition_check
 check(disposition in ('support','returned','destroyed','destroyed_credit'));
do $patch$
declare definition text; changed text; signature text;
begin
 signature='public.record_order_return_event(uuid,date,text,uuid,jsonb,text,uuid)';
 definition=pg_get_functiondef(signature::regprocedure);
 changed=replace(definition,$old$p_disposition not in ('returned','destroyed')$old$,$new$p_disposition not in ('returned','destroyed','destroyed_credit')$new$);
 changed=replace(changed,$old$if p_disposition='destroyed' and p_warehouse is not null$old$,$new$if p_disposition in ('destroyed','destroyed_credit') and p_warehouse is not null$new$);
 changed=replace(changed,$old$'credit_next_order',p_disposition='returned'$old$,$new$'credit_next_order',p_disposition in ('returned','destroyed_credit')$new$);
 if changed=definition then raise exception 'DESTROYED_CREDIT_PATCH_NOT_FOUND';end if;
 execute changed;
 -- Credit eligibility only: destroyed_credit never creates a kiosk stock lot.
 foreach signature in array array['public.fulfill_order_delivery_settle(uuid,bigint,text,uuid,bigint,uuid)','public.order_delivery_detail(uuid)'] loop
  definition=pg_get_functiondef(signature::regprocedure);
  changed=replace(replace(definition,$old$s.disposition='returned'$old$,$new$s.disposition in ('returned','destroyed_credit')$new$),$old$rs.disposition='returned'$old$,$new$rs.disposition in ('returned','destroyed_credit')$new$);
  if changed=definition then raise exception 'CREDIT_ELIGIBILITY_PATCH_NOT_FOUND: %',signature;end if;
  execute changed;
 end loop;
 definition=pg_get_functiondef('public.operations_target_actuals(date)'::regprocedure);
 changed=replace(replace(definition,$old$disposition in('returned','destroyed')$old$,$new$disposition in('returned','destroyed','destroyed_credit')$new$),$old$disposition='destroyed'$old$,$new$disposition in('destroyed','destroyed_credit')$new$);
 if changed=definition then raise exception 'DESTRUCTION_TARGET_PATCH_NOT_FOUND';end if;
 execute changed;
end $patch$;
notify pgrst,'reload schema';
commit;
