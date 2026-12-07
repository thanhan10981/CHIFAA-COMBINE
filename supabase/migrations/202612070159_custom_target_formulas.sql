begin;
set local lock_timeout='5s';

alter table public.targets add column if not exists formula_config jsonb;

create or replace function public.save_custom_target(
 p_date date,p_name text,p_value text,p_note text,p_previous uuid,p_key uuid,p_formula jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 first_day date=date_trunc('month',p_date)::date;
 last_day date=(date_trunc('month',p_date)+interval '1 month -1 day')::date;
 metric_name text='custom:'||trim(coalesce(p_name,''));
 prior public.entry_journal;
 parent uuid;
 target_id uuid;
 cached jsonb;
 result jsonb;
 input_data jsonb;
 allowed_sources text[]:=array['sales_revenue_vnd','food_vnd','staff_vnd','interest_paid_vnd','office_vnd','fixed_vnd','marketing_vnd','delivery_vnd','recovery_vnd','maintenance_vnd','financial_vnd','other_vnd','depreciation_vnd'];
begin
 if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
 if not private.can('targets','view') or not private.can('targets','create') or not private.can('targets','approve') then raise exception 'FORBIDDEN'; end if;
 if p_date is null or not isfinite(p_date) or length(trim(coalesce(p_name,''))) not between 2 and 80 or coalesce(p_value,'') !~ '^\d{1,15}(\.\d{1,6})?$' then raise exception 'INVALID_TARGET'; end if;
 if jsonb_typeof(p_formula)<>'object' or p_formula->>'version'<>'1'
  or p_formula->>'source_a' is null or not (p_formula->>'source_a'=any(allowed_sources))
  or p_formula->>'denominator' is null or not (p_formula->>'denominator'=any(allowed_sources))
  or coalesce(p_formula->>'multiplier','') !~ '^\d{1,9}(\.\d{1,6})?$'
  or (p_formula->>'multiplier')::numeric<=0
  or coalesce(p_formula->>'operator','') not in('none','add','subtract')
  or (p_formula->>'operator'='none' and p_formula->'source_b' is distinct from 'null'::jsonb)
  or (p_formula->>'operator'<>'none' and (p_formula->>'source_b' is null or not (p_formula->>'source_b'=any(allowed_sources))))
 then raise exception 'INVALID_TARGET_FORMULA'; end if;
 input_data=jsonb_build_object('metric',metric_name,'custom_name',trim(p_name),'value',p_value,'note',coalesce(nullif(trim(p_note),''),'Mục tiêu tùy chỉnh'),'formula_config',p_formula);
 cached=private.begin_request(p_key,'target:custom',jsonb_build_object('date',p_date,'input',input_data,'previous',p_previous));
 if cached is not null then return cached; end if;
 perform private.assert_open(first_day);
 perform private.assert_open(last_day);
 perform pg_advisory_xact_lock(170032);
 if exists(select 1 from public.accounting_periods where status='closed' and starts_on<=last_day and ends_on>=first_day) then raise exception 'PERIOD_CLOSED'; end if;
 select j.* into prior from public.entry_journal j where j.action='target' and date_trunc('month',j.business_date)::date=first_day and j.input->>'metric'=metric_name and not exists(select 1 from public.entry_journal n where n.replaces_id=j.id) order by j.created_at desc limit 1 for update;
 if (prior.id is null) is distinct from (p_previous is null) or prior.id is distinct from p_previous then raise exception 'VERSION_CONFLICT'; end if;
 if p_previous is not null and not private.can('targets','edit') then raise exception 'FORBIDDEN'; end if;
 insert into public.target_periods(starts_on,ends_on,name) values(first_day,last_day,to_char(first_day,'MM/YYYY')) on conflict(starts_on,ends_on) do update set name=excluded.name returning id into parent;
 insert into public.targets(period_id,metric,value,denominator,formula_config) values(parent,metric_name,p_value::numeric,null,p_formula)
 on conflict(period_id,metric) do update set value=excluded.value,denominator=null,formula_config=excluded.formula_config returning id into target_id;
 result=jsonb_build_object('id',target_id);
 insert into public.entry_journal(module,action,business_date,input,result,replaces_id) values('targets','target',p_date,input_data,result,p_previous) returning id into parent;
 return private.finish_request(p_key,result||jsonb_build_object('journal_id',parent));
end $$;

revoke all on function public.save_custom_target(date,text,text,text,uuid,uuid,jsonb) from public,anon;
grant execute on function public.save_custom_target(date,text,text,text,uuid,uuid,jsonb) to authenticated;

create or replace function public.operations_target_formulas(p_date date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
 if not private.can('dashboard','view') or not private.can('targets','view') then raise exception 'FORBIDDEN'; end if;
 if p_date is null or not isfinite(p_date) then raise exception 'INVALID_DATE'; end if;
 return (select coalesce(jsonb_object_agg(active.metric,active.formula_config),'{}'::jsonb)
  from(select distinct on(t.metric)t.metric,t.formula_config from public.targets t join public.target_periods p on p.id=t.period_id
   where t.active and t.formula_config is not null and p.starts_on<=p_date and p.ends_on>=p_date
   order by t.metric,p.starts_on desc,p.created_at desc) active);
end $$;
revoke all on function public.operations_target_formulas(date) from public,anon;
grant execute on function public.operations_target_formulas(date) to authenticated;

notify pgrst,'reload schema';
commit;
