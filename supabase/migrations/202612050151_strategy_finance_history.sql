begin;
set local lock_timeout='5s';

-- The strategy page needs twelve monthly points. Reuse the set-based finance
-- summary instead of invoking the daily operations summary for every day in
-- every month.
create or replace function public.strategy_finance_history(p_as_of date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 month_offset integer;
 month_start date;
 month_end date;
 summary jsonb;
 history jsonb='[]'::jsonb;
begin
 if not private.can('dashboard','view') then raise exception 'FORBIDDEN'; end if;
 if p_as_of is null or not isfinite(p_as_of) then raise exception 'INVALID_STRATEGY_DATE'; end if;

 for month_offset in 0..11 loop
  month_start=(date_trunc('month',p_as_of)::date+make_interval(months=>month_offset-11))::date;
  month_end=least((month_start+interval '1 month - 1 day')::date,p_as_of);
  summary=public.executive_finance_summary(month_start,month_end);
  history=history||jsonb_build_array(jsonb_build_object(
   'start',month_start,'end',month_end,
   'sales_revenue_vnd',summary->'sales_revenue_vnd',
   'cost_total_vnd',summary->'cost_total_vnd',
   'revenue_after_costs_vnd',summary->'revenue_after_costs_vnd',
   'costs_complete',coalesce((summary->>'costs_complete')::boolean,false)
  ));
 end loop;
 return jsonb_build_object('as_of',p_as_of,'months',history,'updated_at',now());
end $$;

revoke all on function public.strategy_finance_history(date) from public,anon;
grant execute on function public.strategy_finance_history(date) to authenticated;
notify pgrst,'reload schema';
commit;
