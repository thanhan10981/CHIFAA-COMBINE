begin;
set local lock_timeout='5s';

alter table public.targets add column if not exists display_name text;
alter table public.targets drop constraint if exists targets_display_name_length;
alter table public.targets add constraint targets_display_name_length check(display_name is null or length(btrim(display_name)) between 2 and 80);

do $migration$
declare definition text; updated text;
begin
 definition=pg_get_functiondef('private.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure);
 updated=replace(definition,
  'insert into public.targets(period_id,metric,value,denominator) values(parent,p_input->>''metric'',(p_input->>''value'')::numeric,case when p_input->>''metric'' in(''foodCost'',''productionLabor'',''managementLabor'',''fixedRate'',''depreciationRate'',''marketingRate'') then ''net_revenue'' else null end) on conflict(period_id,metric) do update set value=excluded.value,denominator=excluded.denominator returning public.targets.id into id;r=jsonb_build_object(''id'',id);',
  'insert into public.targets(period_id,metric,value,denominator,display_name) values(parent,p_input->>''metric'',(p_input->>''value'')::numeric,case when p_input->>''metric'' in(''foodCost'',''productionLabor'',''managementLabor'',''fixedRate'',''depreciationRate'',''marketingRate'') then ''net_revenue'' else null end,nullif(btrim(p_input->>''display_name''),'''')) on conflict(period_id,metric) do update set value=excluded.value,denominator=excluded.denominator,display_name=coalesce(excluded.display_name,public.targets.display_name) returning public.targets.id into id;r=jsonb_build_object(''id'',id);');
 if updated=definition then
  if position('display_name=coalesce(excluded.display_name,public.targets.display_name)' in definition)=0 then raise exception 'TARGET_SAVE_SOURCE_MISMATCH';end if;
 else execute updated;end if;

 definition=pg_get_functiondef('private.entry_workspace(text,date)'::regprocedure);
 updated=replace(definition,'select t.id,t.metric,t.value::text,t.denominator,p.starts_on,p.ends_on from public.targets t','select t.id,t.metric,t.value::text,t.denominator,t.display_name,p.starts_on,p.ends_on from public.targets t');
 if updated=definition and position('t.display_name,p.starts_on,p.ends_on' in definition)=0 then raise exception 'TARGET_WORKSPACE_SOURCE_MISMATCH';end if;
 if updated<>definition then execute updated;end if;

 definition=pg_get_functiondef('public.dashboard_summary(date)'::regprocedure);
 updated=replace(definition,'''targets'',target_values,','''targets'',target_values,''target_names'',(select coalesce(jsonb_object_agg(n.metric,n.name),''{}''::jsonb) from (select distinct on(t.metric) t.metric,coalesce(nullif(btrim(t.display_name),''''),case when t.metric like ''custom:%'' then substr(t.metric,8) else null end) name from public.targets t join public.target_periods p on p.id=t.period_id where t.active and p.starts_on<=p_date and p.ends_on>=p_date order by t.metric,p.starts_on desc,p.created_at desc) n),');
 if updated=definition and position('target_names' in definition)=0 then raise exception 'DASHBOARD_TARGET_NAMES_SOURCE_MISMATCH';end if;
 if updated<>definition then execute updated;end if;
end $migration$;

notify pgrst,'reload schema';
commit;
