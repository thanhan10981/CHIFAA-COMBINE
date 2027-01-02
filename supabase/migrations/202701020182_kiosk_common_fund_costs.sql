begin;
set local lock_timeout='5s';
-- A kiosk cost already paid from the company cash book: it counts in the kiosk's
-- result but never touches the kiosk's own fund. "common" marks that fund.
-- The payment itself stays one voucher in the company cash book.
alter table public.kiosk_shop_vouchers drop constraint kiosk_shop_vouchers_fund_check;
alter table public.kiosk_shop_vouchers add constraint kiosk_shop_vouchers_fund_check check(fund in('cash','bank','common'));
do $patch$
declare definition text;step record;begin
 for step in select * from(values
  ('public.kiosk_shop_action(uuid,text,date,jsonb,uuid)',$old$if p_input->>'fund' not in('cash','bank','none') or(cat in('capital','other_in') and p_input->>'fund'='none') then raise exception 'INVALID_ENTRY';end if;$old$,$new$if p_input->>'fund' not in('cash','bank','none','common') or(cat in('capital','other_in') and p_input->>'fund' in('none','common')) then raise exception 'INVALID_ENTRY';end if;
  if p_input->>'fund'='common' and role<>'owner' then raise exception 'OUTSIDE_KIOSK';end if;$new$),
  ('public.kiosk_shop_action(uuid,text,date,jsonb,uuid)',$old$if v.paid_on is not null or p_date<v.entered_on or p_input->>'fund' not in('cash','bank') then raise exception 'VERSION_CONFLICT';end if;$old$,$new$if p_input->>'fund'='common' and(role<>'owner' or v.category='purchase') then raise exception 'OUTSIDE_KIOSK';end if;
   if v.paid_on is not null or p_date<v.entered_on or p_input->>'fund' not in('cash','bank','common') then raise exception 'VERSION_CONFLICT';end if;$new$),
  ('public.kiosk_shop_day(uuid,date)',$old$'expected_cash',private.kiosk_shop_expected(p_store,p_date)::text,$old$,$new$-- Money laid out ahead (rent, renovation, assets), whatever month it was entered in.
 'invested',case when role<>'seller' and profit then (select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'on',v.entered_on,'paid_on',v.paid_on,'fund',v.fund,'direction',v.direction,'category',v.category,'amount',v.amount_vnd::text,'month',v.month,'spread',v.spread,'note',v.note,'status',v.status) order by v.month,v.created_at),'[]') from public.kiosk_shop_vouchers v where v.store_id=p_store and v.status='posted' and v.category in('rent','asset','renovation') and v.entered_on<=p_date) end,
 'expected_cash',private.kiosk_shop_expected(p_store,p_date)::text,$new$)
 )v(signature,old,new) loop
  definition=pg_get_functiondef(step.signature::regprocedure);
  if (length(definition)-length(replace(definition,step.old,'')))/length(step.old)<>1 then raise exception 'KIOSK_COMMON_PATCH_MISMATCH: %',step.signature;end if;
  execute replace(definition,step.old,step.new);
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
