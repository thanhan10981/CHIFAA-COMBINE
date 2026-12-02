begin;

-- Daily posted cash movements are useful even when the combined account
-- balance is unknown because an opening balance has not been verified.
create function public.dashboard_cash_activity(p_date date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare cash_in bigint; cash_out bigint;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN';end if;
 if p_date is null then raise exception 'INVALID_DATE';end if;
 if not private.can('cash','view') then
  return jsonb_build_object('date',p_date,'cash_in_vnd',null,'cash_out_vnd',null);
 end if;
 select coalesce(sum(amount_vnd) filter(where direction='in'),0),
        coalesce(sum(amount_vnd) filter(where direction='out'),0)
 into cash_in,cash_out from public.cash_ledger
 where effective and occurred_on=p_date;
 return jsonb_build_object('date',p_date,'cash_in_vnd',cash_in::text,'cash_out_vnd',cash_out::text);
end $$;

revoke all on function public.dashboard_cash_activity(date) from public,anon;
grant execute on function public.dashboard_cash_activity(date) to authenticated;

notify pgrst,'reload schema';
commit;
