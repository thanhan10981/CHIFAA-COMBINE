begin;
set local lock_timeout='5s';
-- What customers really paid at a kiosk in one day, split into cash and transfers.
-- Bills of the POS give both by themselves. A day sold without bills is typed in here.
-- For reading only: never enters the cash book, revenue, stock or the day close.
create table public.kiosk_shop_takings(
 id uuid primary key default gen_random_uuid(),store_id uuid not null references private.store_identities(id),day date not null,
 cash_vnd bigint not null check(cash_vnd>=0),bank_vnd bigint not null check(bank_vnd>=0),name text not null,active boolean not null default true,
 version bigint not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),created_by uuid references auth.users(id),updated_by uuid references auth.users(id),
 unique(store_id,day));
alter table public.kiosk_shop_takings enable row level security;
revoke all on public.kiosk_shop_takings from public,anon,authenticated;
insert into private.table_modules values('kiosk_shop_takings','kiosk');
create trigger kiosk_shop_takings_audit before insert or update or delete on public.kiosk_shop_takings for each row execute function private.record_change('kiosk');

do $patch$
declare definition text;step record;begin
 for step in select * from(values
  ('public.kiosk_shop_action(uuid,text,date,jsonb,uuid)',$old$ elsif p_action='reopen' then$old$,$new$ elsif p_action='takings' then
  -- "clear" goes back to the figures of the bills.
  if coalesce((p_input->>'clear')::boolean,false) then update public.kiosk_shop_takings set active=false where store_id=p_store and day=p_date and active;
  else
   insert into public.kiosk_shop_takings(store_id,day,cash_vnd,bank_vnd,name) values(p_store,p_date,private.kiosk_shop_money(p_input,'cash'),private.kiosk_shop_money(p_input,'bank'),who)
   on conflict(store_id,day) do update set cash_vnd=excluded.cash_vnd,bank_vnd=excluded.bank_vnd,name=excluded.name,active=true;
  end if;
 elsif p_action='reopen' then$new$),
  ('public.kiosk_shop_day(uuid,date)',$old$'expected_cash',private.kiosk_shop_expected(p_store,p_date)::text,$old$,$new$'takings',(select jsonb_build_object('cash',cash_vnd::text,'bank',bank_vnd::text,'who',name,'at',updated_at) from public.kiosk_shop_takings where store_id=p_store and day=p_date and active),
 -- What the kitchen already booked for this kiosk's rice that day, to compare with.
 'rice_paid',(select jsonb_build_object('cash',coalesce(sum(p.amount_vnd) filter(where b.kind='cash'),0)::text,'bank',coalesce(sum(p.amount_vnd) filter(where b.kind<>'cash'),0)::text) from public.payment_receipts p join public.bank_accounts b on b.id=p.account_id where p.store_id=p_store and p.received_on=p_date and p.status='posted'),
 'expected_cash',private.kiosk_shop_expected(p_store,p_date)::text,$new$)
 )v(signature,old,new) loop
  definition=pg_get_functiondef(step.signature::regprocedure);
  if (length(definition)-length(replace(definition,step.old,'')))/length(step.old)<>1 then raise exception 'KIOSK_TAKINGS_PATCH_MISMATCH: %',step.signature;end if;
  execute replace(definition,step.old,step.new);
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
