begin;

create or replace function public.cash_count_workspace(p_date date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if p_date is null or p_date<>(now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'INVALID_ENTRY';end if;
 if not private.can('cash','view') then raise exception 'FORBIDDEN';end if;
 select jsonb_build_object(
  'accounts',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'code',a.code,'name',a.name,'kind',a.kind,'balance_vnd',case when exists(select 1 from public.entry_journal j where j.action='cash' and j.input->>'category'='opening' and j.input->>'account_id'=a.id::text and j.business_date<=p_date and not exists(select 1 from public.entry_changes c where c.journal_id=j.id)) then coalesce((select sum(case when l.direction='in' then l.amount_vnd else -l.amount_vnd end)::text from public.cash_ledger l where l.account_id=a.id and l.effective and l.occurred_on<=p_date),'0') end) order by a.code),'[]') from public.bank_accounts a where not a.archived),
  'counts',(select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'account_id',c.account_id,'account',a.name,'counted_on',c.counted_on,'book_balance_vnd',c.book_balance_vnd::text,'actual_vnd',c.actual_vnd::text,'difference_vnd',c.difference_vnd::text,'adjustment_ledger_id',c.adjustment_ledger_id,'adjustment_reversed',exists(select 1 from public.cash_ledger r where r.reverses_id=c.adjustment_ledger_id and c.adjustment_ledger_id is not null),'reversal_note',(select r.note from public.cash_ledger r where r.reverses_id=c.adjustment_ledger_id order by r.created_at desc limit 1),'note',c.note,'created_at',c.created_at) order by c.created_at desc),'[]') from (select * from public.cash_counts where counted_on=p_date order by created_at desc limit 50)c join public.bank_accounts a on a.id=c.account_id)
 ) into result;
 return result;
end $$;

create function public.reverse_cash_count_adjustment(p_count uuid,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare check_row public.cash_counts%rowtype;original public.cash_ledger%rowtype;reversal_id uuid;already_reversed boolean;
begin
 if p_count is null or length(trim(coalesce(p_reason,'')))<3 then raise exception 'INVALID_ENTRY';end if;
 if not private.can('cash','create') or not private.can('cash','approve') then raise exception 'FORBIDDEN';end if;
 select * into check_row from public.cash_counts where id=p_count for update;
 if not found then raise exception 'CASH_COUNT_NOT_FOUND';end if;
 perform pg_advisory_xact_lock(hashtext(check_row.account_id::text));
 select id into reversal_id from public.cash_ledger where reverses_id=check_row.adjustment_ledger_id order by created_at desc limit 1;
 already_reversed=reversal_id is not null;
 if already_reversed then return jsonb_build_object('cash_count_id',check_row.id,'reversal_ledger_id',reversal_id,'already_reversed',true);end if;
 if check_row.adjustment_ledger_id is null then raise exception 'CASH_COUNT_HAS_NO_ADJUSTMENT';end if;
 select * into original from public.cash_ledger where id=check_row.adjustment_ledger_id and cash_count_id=check_row.id for update;
 if not found or not original.effective then raise exception 'CASH_COUNT_ADJUSTMENT_NOT_EFFECTIVE';end if;
 perform private.assert_open(check_row.counted_on);
 if exists(select 1 from public.accounting_periods where status='closed' and starts_on<=check_row.counted_on and ends_on>=check_row.counted_on) then raise exception 'PERIOD_CLOSED';end if;
 update public.cash_ledger set effective=false where id=original.id;
 insert into public.cash_ledger(account_id,occurred_on,direction,amount_vnd,reverses_id,note,effective)
 values(original.account_id,original.occurred_on,case original.direction when 'in' then 'out' else 'in' end,original.amount_vnd,original.id,'Hoàn tác điều chỉnh kiểm quỹ · Lý do: '||trim(p_reason),false)
 returning id into reversal_id;
 return jsonb_build_object('cash_count_id',check_row.id,'reversal_ledger_id',reversal_id,'already_reversed',false);
end $$;

revoke all on function public.reverse_cash_count_adjustment(uuid,text) from public,anon;
grant execute on function public.reverse_cash_count_adjustment(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
