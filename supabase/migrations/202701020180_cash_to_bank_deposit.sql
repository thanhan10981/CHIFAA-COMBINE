begin;
set local lock_timeout='5s';
-- Cash taken to the bank is one voucher with two cash-book lines: cash out, bank in.
-- transfer_id marks both lines, so neither counts as money received or spent.
alter table public.cash_ledger add column transfer_id uuid;
create unique index cash_ledger_transfer on public.cash_ledger(transfer_id,direction) where transfer_id is not null and effective;

create or replace view private.actual_cash as
 select l as ledger_row,l.* from public.cash_ledger l
 where l.effective and l.cash_count_id is null and l.reverses_id is null and l.transfer_id is null
 and not exists(select 1 from public.entry_journal j where j.action='cash'
  and j.input->>'category'='opening' and j.result->>'id'=l.id::text);

do $patch$
declare definition text;step record;begin
 for step in select * from(values
  -- The result names both lines, so the existing edit and delete already undo them together.
  ('private.submit_entry(text,date,jsonb,uuid,uuid)',$old$ elsif p_action='cash' then$old$,$new$ elsif p_action='cash' and p_input->>'category'='transfer' then
 amount=private.entry_money(p_input,'amount');
 if amount<=0 then raise exception 'INVALID_MONEY';end if;
 if p_date>(now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'TRANSFER_DATE_IN_FUTURE';end if;
 if not exists(select 1 from public.bank_accounts a where a.id=(p_input->>'account_id')::uuid and a.kind='cash')
  or not exists(select 1 from public.bank_accounts a where a.id=(p_input->>'to_account_id')::uuid and a.kind='bank' and not a.archived) then raise exception 'TRANSFER_ACCOUNTS_INVALID';end if;
 if not exists(select 1 from public.entry_journal j where j.action='cash' and j.input->>'category'='opening' and j.input->>'account_id'=p_input->>'account_id' and j.business_date<=p_date
  and not exists(select 1 from public.entry_changes c where c.journal_id=j.id)) then raise exception 'CASH_OPENING_REQUIRED';end if;
 -- Enough cash both on that day and now: a late entry must not turn today's balance negative.
 if amount>(select least(coalesce(sum(s.signed) filter(where s.occurred_on<=p_date),0),coalesce(sum(s.signed),0)) from(
  select l.occurred_on,case l.direction when 'in' then l.amount_vnd else -l.amount_vnd end signed from public.cash_ledger l where l.account_id=(p_input->>'account_id')::uuid and l.effective) s) then raise exception 'TRANSFER_EXCEEDS_CASH';end if;
 parent=gen_random_uuid();
 insert into public.cash_ledger(account_id,occurred_on,direction,amount_vnd,note,transfer_id) values((p_input->>'account_id')::uuid,p_date,'out',amount,'Nộp tiền mặt vào ngân hàng: '||(p_input->>'note'),parent) returning public.cash_ledger.id into id;
 insert into public.cash_ledger(account_id,occurred_on,direction,amount_vnd,note,transfer_id) values((p_input->>'to_account_id')::uuid,p_date,'in',amount,'Nộp tiền mặt vào ngân hàng: '||(p_input->>'note'),parent) returning public.cash_ledger.id into ledger;
 r=jsonb_build_object('id',id,'ledger_id',ledger,'transfer_id',parent);
 elsif p_action='cash' then$new$),
  ('private.cash_origin(public.cash_ledger)',$old$when l.cash_count_id is not null then$old$,$new$when l.transfer_id is not null then 'Nộp ngân hàng'
  when l.cash_count_id is not null then$new$),
  ('private.entry_workspace(text,date)',$old$l.id,l.occurred_on,private.cash_origin(l) as source_period,$old$,$new$l.id,l.occurred_on,l.transfer_id,private.cash_origin(l) as source_period,$new$)
 )v(signature,old,new) loop
  definition=pg_get_functiondef(step.signature::regprocedure);
  if (length(definition)-length(replace(definition,step.old,'')))/length(step.old)<>1 then raise exception 'CASH_DEPOSIT_PATCH_MISMATCH: %',step.signature;end if;
  execute replace(definition,step.old,step.new);
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
