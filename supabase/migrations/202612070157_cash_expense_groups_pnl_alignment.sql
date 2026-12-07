begin;
set local lock_timeout='5s';

-- 1. Expand expense_categories report buckets to support Delivery, Maintenance & Financial
-- and align built-in primary group names in Sổ quỹ thu – chi with the 7 P&L expense cards
-- (Vietnamese only, no English suffix).
do $schema_patch$
declare cname text;
begin
 for cname in
  select c.conname
  from pg_constraint c
  where c.conrelid='public.expense_categories'::regclass
    and c.contype='c'
    and pg_get_constraintdef(c.oid) like '%report_bucket%'
 loop
  execute format('alter table public.expense_categories drop constraint %I',cname);
 end loop;
end $schema_patch$;

alter table public.expense_categories
 add constraint expense_categories_report_bucket_check
 check(report_bucket in('office','marketing','fixed','delivery','recovery','maintenance','financial','other'));

do $seed_patch$
declare
 target record;
 conflict_code text;
begin
 execute 'alter table public.expense_categories disable trigger expense_categories_immutable';

 for target in
  select * from (values
   ('fixed','Chi phí cố định','fixed'),
   ('office','Chi phí văn phòng, quản lý','office'),
   ('marketing','Chi phí marketing','marketing'),
   ('delivery','Chi phí vận chuyển, giao hàng','delivery'),
   ('maintenance','Sửa chữa, bảo trì, khấu hao','maintenance'),
   ('financial','Chi phí lãi vay và tài chính','financial'),
   ('other','Thu nhập/chi phí khác','other')
  ) as t(code,name,report_bucket)
 loop
  select ec.code into conflict_code
  from public.expense_categories ec
  where lower(ec.name)=lower(target.name) and ec.code<>target.code
  limit 1;

  if conflict_code is not null then
   update public.expense_categories
   set report_bucket=target.report_bucket,active=true
   where code=conflict_code;
  else
   insert into public.expense_categories(code,name,report_bucket,active)
   values(target.code,target.name,target.report_bucket,true)
   on conflict(code) do update
   set name=excluded.name,report_bucket=excluded.report_bucket,active=true;
  end if;
 end loop;

 execute 'alter table public.expense_categories enable trigger expense_categories_immutable';
end $seed_patch$;

create or replace function public.create_expense_category(p_name text,p_report_bucket text,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb; category_code text;
begin
 if not private.can('expenses','manage') then raise exception 'FORBIDDEN';end if;
 if p_key is null or length(btrim(coalesce(p_name,''))) not between 2 and 60
  or p_report_bucket is null or p_report_bucket not in('office','marketing','fixed','delivery','recovery','maintenance','financial','other') then
  raise exception 'INVALID_EXPENSE_CATEGORY';
 end if;
 cached=private.begin_request(p_key,'expense_category:create',jsonb_build_object('name',btrim(p_name),'report_bucket',p_report_bucket));
 if cached is not null then return cached;end if;
 if exists(select 1 from public.expense_categories where lower(name)=lower(btrim(p_name))) then raise exception 'EXPENSE_CATEGORY_EXISTS';end if;
 category_code='custom_'||replace(gen_random_uuid()::text,'-','');
 insert into public.expense_categories(code,name,report_bucket,created_by) values(category_code,btrim(p_name),p_report_bucket,auth.uid());
 return private.finish_request(p_key,jsonb_build_object('code',category_code,'name',btrim(p_name),'report_bucket',p_report_bucket));
end $$;
revoke all on function public.create_expense_category(text,text,uuid) from public,anon;
grant execute on function public.create_expense_category(text,text,uuid) to authenticated;

-- 2. Include delivery, maintenance, and financial expense buckets across executive & operating summaries.
do $exec_patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.executive_finance_summary(date,date)'::regprocedure) into definition;

 old_fragment='other_cost numeric; depreciation_cost numeric;';
 new_fragment='other_cost numeric; delivery_cost numeric; maintenance_cost numeric; financial_cost numeric; depreciation_cost numeric;';
 if strpos(definition,old_fragment)=0 then raise exception 'EXEC_DECL_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment=$old$  select coalesce(sum(e.amount_vnd) filter(where c.report_bucket='office'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='fixed'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='marketing'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='recovery'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='other'),0)
   into office_cost,fixed_cost,marketing_cost,recovery_cost,other_cost
   from public.expenses e join public.expense_categories c on c.code=e.category
   where e.status='posted' and e.spent_on between p_start and p_end;
 else office_cost=null;fixed_cost=null;marketing_cost=null;recovery_cost=null;other_cost=null; end if;$old$;
 new_fragment=$new$  select coalesce(sum(e.amount_vnd) filter(where c.report_bucket='office'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='fixed'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='marketing'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='delivery'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='recovery'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='maintenance'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='financial'),0),
         coalesce(sum(e.amount_vnd) filter(where c.report_bucket='other'),0)
   into office_cost,fixed_cost,marketing_cost,delivery_cost,recovery_cost,maintenance_cost,financial_cost,other_cost
   from public.expenses e join public.expense_categories c on c.code=e.category
   where e.status='posted' and e.spent_on between p_start and p_end;
 else office_cost=null;fixed_cost=null;marketing_cost=null;delivery_cost=null;recovery_cost=null;maintenance_cost=null;financial_cost=null;other_cost=null; end if;$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'EXEC_EXPENSE_QUERY_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment=$old$ and fixed_cost is not null and marketing_cost is not null and recovery_cost is not null and other_cost is not null and depreciation_cost is not null;
 if all_costs_complete and sales_revenue is not null then
  total_costs=food_cost+staff_cost+interest_paid+office_cost+fixed_cost+marketing_cost+recovery_cost+other_cost+depreciation_cost;$old$;
 new_fragment=$new$ and fixed_cost is not null and marketing_cost is not null and delivery_cost is not null and recovery_cost is not null and maintenance_cost is not null and financial_cost is not null and other_cost is not null and depreciation_cost is not null;
 if all_costs_complete and sales_revenue is not null then
  total_costs=food_cost+staff_cost+interest_paid+office_cost+fixed_cost+marketing_cost+delivery_cost+recovery_cost+maintenance_cost+financial_cost+other_cost+depreciation_cost;$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'EXEC_TOTAL_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment=$old$'recovery_vnd',recovery_cost::text,'other_vnd',other_cost::text,'depreciation_vnd',depreciation_cost::text$old$;
 new_fragment=$new$'delivery_vnd',delivery_cost::text,'recovery_vnd',recovery_cost::text,'maintenance_vnd',maintenance_cost::text,'financial_vnd',financial_cost::text,'other_vnd',other_cost::text,'depreciation_vnd',depreciation_cost::text$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'EXEC_OUT_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;
end $exec_patch$;

do $dash_patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.dashboard_summary(date)'::regprocedure) into definition;

 old_fragment='expense_other numeric;depreciation numeric;';
 new_fragment='expense_other numeric;expense_delivery numeric;expense_maintenance numeric;expense_financial numeric;depreciation numeric;';
 if strpos(definition,old_fragment)=0 then raise exception 'DASH_DECL_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment=$old$select coalesce(sum(e.amount_vnd) filter(where c.report_bucket='office'),0),coalesce(sum(e.amount_vnd) filter(where c.report_bucket='fixed'),0),coalesce(sum(e.amount_vnd) filter(where c.report_bucket='marketing'),0),
   coalesce(sum(e.amount_vnd) filter(where c.report_bucket='recovery'),0),coalesce(sum(e.amount_vnd) filter(where c.report_bucket='other'),0)
   into expense_office,expense_fixed,expense_marketing,expense_recovery,expense_other from public.expenses e join public.expense_categories c on c.code=e.category where e.status='posted' and e.spent_on=p_date;$old$;
 new_fragment=$new$select coalesce(sum(e.amount_vnd) filter(where c.report_bucket='office'),0),coalesce(sum(e.amount_vnd) filter(where c.report_bucket='fixed'),0),coalesce(sum(e.amount_vnd) filter(where c.report_bucket='marketing'),0),
   coalesce(sum(e.amount_vnd) filter(where c.report_bucket='delivery'),0),coalesce(sum(e.amount_vnd) filter(where c.report_bucket='recovery'),0),
   coalesce(sum(e.amount_vnd) filter(where c.report_bucket='maintenance'),0),coalesce(sum(e.amount_vnd) filter(where c.report_bucket='financial'),0),
   coalesce(sum(e.amount_vnd) filter(where c.report_bucket='other'),0)
   into expense_office,expense_fixed,expense_marketing,expense_delivery,expense_recovery,expense_maintenance,expense_financial,expense_other from public.expenses e join public.expense_categories c on c.code=e.category where e.status='posted' and e.spent_on=p_date;$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'DASH_EXPENSE_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment=$old$and expense_other is not null and depreciation is not null;
 if costs_complete and revenue is not null then
  cost_total=food_cost+staff_estimate+interest_paid+expense_office+expense_fixed+expense_marketing+expense_recovery+expense_other+depreciation;$old$;
 new_fragment=$new$and expense_delivery is not null and expense_maintenance is not null and expense_financial is not null and expense_other is not null and depreciation is not null;
 if costs_complete and revenue is not null then
  cost_total=food_cost+staff_estimate+interest_paid+expense_office+expense_fixed+expense_marketing+expense_delivery+expense_recovery+expense_maintenance+expense_financial+expense_other+depreciation;$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'DASH_TOTAL_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment=$old$'recovery_expense_vnd',expense_recovery::text,'other_expense_vnd',expense_other::text,'depreciation_vnd',depreciation::text,$old$;
 new_fragment=$new$'delivery_expense_vnd',expense_delivery::text,'recovery_expense_vnd',expense_recovery::text,'maintenance_expense_vnd',expense_maintenance::text,'financial_expense_vnd',expense_financial::text,'other_expense_vnd',expense_other::text,'depreciation_vnd',depreciation::text,$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'DASH_OUT_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;
end $dash_patch$;

do $period_patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.dashboard_period_summary(date,date)'::regprocedure) into definition;

 old_fragment='other_cost numeric; depreciation numeric;';
 new_fragment='other_cost numeric; delivery numeric; maintenance numeric; financial numeric; depreciation numeric;';
 if strpos(definition,old_fragment)=0 then raise exception 'PERIOD_DECL_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment=$old$  sum((day->>'other_expense_vnd')::numeric),sum((day->>'depreciation_vnd')::numeric)
 into food,labor,staff,interest,office,fixed,marketing,recovery,other_cost,depreciation$old$;
 new_fragment=$new$  sum((day->>'delivery_expense_vnd')::numeric),sum((day->>'maintenance_expense_vnd')::numeric),
  sum((day->>'financial_expense_vnd')::numeric),sum((day->>'other_expense_vnd')::numeric),sum((day->>'depreciation_vnd')::numeric)
 into food,labor,staff,interest,office,fixed,marketing,recovery,delivery,maintenance,financial,other_cost,depreciation$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'PERIOD_SUM_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment=$old$  and bool_and((day->>'other_expense_vnd') is not null)
  and bool_and((day->>'depreciation_vnd') is not null)$old$;
 new_fragment=$new$  and bool_and((day->>'delivery_expense_vnd') is not null)
  and bool_and((day->>'maintenance_expense_vnd') is not null)
  and bool_and((day->>'financial_expense_vnd') is not null)
  and bool_and((day->>'other_expense_vnd') is not null)
  and bool_and((day->>'depreciation_vnd') is not null)$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'PERIOD_COMPLETE_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment='total_costs=food+staff+interest+office+fixed+marketing+recovery+other_cost+depreciation;';
 new_fragment='total_costs=food+staff+interest+office+fixed+marketing+delivery+recovery+maintenance+financial+other_cost+depreciation;';
 if strpos(definition,old_fragment)=0 then raise exception 'PERIOD_TOTAL_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);

 old_fragment=$old$   'marketing_vnd',case when all_costs_complete then marketing::text end,'recovery_vnd',case when all_costs_complete then recovery::text end,
   'other_vnd',case when all_costs_complete then other_cost::text end,'depreciation_vnd',case when all_costs_complete then depreciation::text end),$old$;
 new_fragment=$new$   'marketing_vnd',case when all_costs_complete then marketing::text end,'delivery_vnd',case when all_costs_complete then delivery::text end,'recovery_vnd',case when all_costs_complete then recovery::text end,
   'maintenance_vnd',case when all_costs_complete then maintenance::text end,'financial_vnd',case when all_costs_complete then financial::text end,
   'other_vnd',case when all_costs_complete then other_cost::text end,'depreciation_vnd',case when all_costs_complete then depreciation::text end),$new$;
 if strpos(definition,old_fragment)=0 then raise exception 'PERIOD_OUT_MISMATCH'; end if;
 definition=replace(definition,old_fragment,new_fragment);
 execute definition;
end $period_patch$;

notify pgrst,'reload schema';
commit;
