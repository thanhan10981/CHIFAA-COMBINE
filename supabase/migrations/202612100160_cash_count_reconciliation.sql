begin;

create table public.cash_counts(
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references public.bank_accounts(id),
 counted_on date not null,
 book_balance_vnd bigint not null,
 actual_vnd bigint not null check(actual_vnd>=0),
 difference_vnd bigint not null,
 adjustment_ledger_id uuid unique references public.cash_ledger(id),
 request_key uuid not null unique,
 note text not null,
 version bigint not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 created_by uuid references auth.users(id),
 updated_by uuid references auth.users(id),
 check(difference_vnd=actual_vnd-book_balance_vnd)
);
alter table public.cash_ledger add column cash_count_id uuid unique references public.cash_counts(id);
alter table public.cash_counts enable row level security;
revoke all on public.cash_counts from public,anon,authenticated;
grant select on public.cash_counts to authenticated;
create policy cash_counts_read on public.cash_counts for select to authenticated using((select private.can('cash','view')));
insert into private.table_modules values('cash_counts','cash');
create trigger cash_counts_audit before insert or update or delete on public.cash_counts for each row execute function private.record_change('cash');

create function private.cash_count_immutable() returns trigger language plpgsql set search_path='' as $$begin
 if tg_op='DELETE' then raise exception 'CASH_COUNT_IMMUTABLE';end if;
 if (to_jsonb(new)-array['adjustment_ledger_id','version','updated_at','updated_by']) is distinct from (to_jsonb(old)-array['adjustment_ledger_id','version','updated_at','updated_by']) or old.adjustment_ledger_id is not null or new.adjustment_ledger_id is null then raise exception 'CASH_COUNT_IMMUTABLE';end if;
 return new;
end $$;
create trigger cash_counts_immutable before update or delete on public.cash_counts for each row execute function private.cash_count_immutable();

create function private.cash_ledger_account_lock() returns trigger language plpgsql set search_path='' as $$begin
 perform pg_advisory_xact_lock(hashtext(new.account_id::text));return new;
end $$;
create trigger cash_ledger_account_lock before insert on public.cash_ledger for each row execute function private.cash_ledger_account_lock();

create function public.cash_count_workspace(p_date date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if p_date is null or p_date<>(now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'INVALID_ENTRY';end if;
 if not private.can('cash','view') then raise exception 'FORBIDDEN';end if;
 select jsonb_build_object(
  'accounts',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'code',a.code,'name',a.name,'kind',a.kind,'balance_vnd',case when exists(select 1 from public.entry_journal j where j.action='cash' and j.input->>'category'='opening' and j.input->>'account_id'=a.id::text and j.business_date<=p_date) then coalesce((select sum(case when l.direction='in' then l.amount_vnd else -l.amount_vnd end)::text from public.cash_ledger l where l.account_id=a.id and l.occurred_on<=p_date),'0') end) order by a.code),'[]') from public.bank_accounts a where not a.archived),
  'counts',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'account_id',c.account_id,'account',a.name,'counted_on',c.counted_on,'book_balance_vnd',c.book_balance_vnd::text,'actual_vnd',c.actual_vnd::text,'difference_vnd',c.difference_vnd::text,'adjustment_ledger_id',c.adjustment_ledger_id,'note',c.note,'created_at',c.created_at) order by c.created_at desc),'[]') from (select * from public.cash_counts where counted_on=p_date order by created_at desc limit 50)c join public.bank_accounts a on a.id=c.account_id)
 ) into result;
 return result;
end $$;
revoke all on function public.cash_count_workspace(date) from public,anon;
grant execute on function public.cash_count_workspace(date) to authenticated;

create function public.create_cash_count(p_account uuid,p_actual text,p_expected_book text,p_note text,p_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare counted date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;book bigint;actual bigint;difference bigint;count_id uuid;ledger_id uuid;account_name text;prior public.cash_counts%rowtype;
begin
 if p_key is null or p_account is null or length(trim(coalesce(p_note,'')))<3 or coalesce(p_actual,'')!~'^\d{1,15}$' or coalesce(p_expected_book,'')!~'^-?\d{1,15}$' then raise exception 'INVALID_ENTRY';end if;
 if not private.can('cash','create') or not private.can('cash','approve') then raise exception 'FORBIDDEN';end if;
 perform pg_advisory_xact_lock(hashtext(p_account::text));
 select * into prior from public.cash_counts where request_key=p_key;
 if found then return jsonb_build_object('id',prior.id,'account_id',prior.account_id,'account', (select name from public.bank_accounts where id=prior.account_id),'counted_on',prior.counted_on,'book_balance_vnd',prior.book_balance_vnd::text,'actual_vnd',prior.actual_vnd::text,'difference_vnd',prior.difference_vnd::text,'adjustment_ledger_id',prior.adjustment_ledger_id,'note',prior.note);end if;
 perform private.assert_open(counted);
 if exists(select 1 from public.accounting_periods where status='closed' and starts_on<=counted and ends_on>=counted) then raise exception 'PERIOD_CLOSED';end if;
 select name into account_name from public.bank_accounts where id=p_account and not archived for update;
 if account_name is null then raise exception 'ACTIVE_CASH_ACCOUNT_REQUIRED';end if;
 if not exists(select 1 from public.entry_journal j where j.action='cash' and j.input->>'category'='opening' and j.input->>'account_id'=p_account::text and j.business_date<=counted) then raise exception 'CASH_OPENING_REQUIRED';end if;
 select coalesce(sum(case when direction='in' then amount_vnd else -amount_vnd end),0)::bigint into book from public.cash_ledger where account_id=p_account and occurred_on<=counted;
 if book<>(p_expected_book)::bigint then raise exception 'CASH_BALANCE_CHANGED';end if;
 actual=p_actual::bigint;difference=actual-book;count_id=gen_random_uuid();
 insert into public.cash_counts(id,account_id,counted_on,book_balance_vnd,actual_vnd,difference_vnd,request_key,note,created_by)
 values(count_id,p_account,counted,book,actual,difference,p_key,trim(p_note),auth.uid());
 if difference<>0 then
  insert into public.cash_ledger(account_id,occurred_on,direction,amount_vnd,cash_count_id,note)
  values(p_account,counted,case when difference>0 then 'in' else 'out' end,abs(difference),count_id,'Điều chỉnh kiểm quỹ: '||trim(p_note)) returning id into ledger_id;
  update public.cash_counts set adjustment_ledger_id=ledger_id where id=count_id;
 end if;
 return jsonb_build_object('id',count_id,'account_id',p_account,'account',account_name,'counted_on',counted,'book_balance_vnd',book::text,'actual_vnd',actual::text,'difference_vnd',difference::text,'adjustment_ledger_id',ledger_id,'note',trim(p_note));
end $$;
revoke all on function public.create_cash_count(uuid,text,text,text,uuid) from public,anon;
grant execute on function public.create_cash_count(uuid,text,text,text,uuid) to authenticated;

notify pgrst,'reload schema';
commit;
