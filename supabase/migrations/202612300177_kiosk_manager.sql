begin;
set local lock_timeout='5s';
-- A manager runs one kiosk: every tool of that shop, nothing of the rest of the
-- company. Two kiosk buttons reach outside it and stay with the owner: handing
-- money into the company cash book, and choosing shifts among all employees. Only an administrator names or changes a manager.
alter table public.kiosk_shop_members add column manager boolean not null default false;
create or replace function private.kiosk_shop_role(p_store uuid) returns text language sql stable security definer set search_path='' as $$
 select case when not exists(select 1 from public.stores where id=p_store and active and kiosk_stock_destination) then null
  when private.can('kiosk','approve') then 'owner'
  else (select case when manager then 'manager' else 'seller' end from public.kiosk_shop_members where store_id=p_store and user_id=(select auth.uid()) and active) end
$$;
create or replace function private.kiosk_shop_sees(p_store uuid,p_what text) returns boolean language sql stable security definer set search_path='' as $$
 select case private.kiosk_shop_role(p_store) when 'owner' then p_what<>'wage' or private.can('payroll','view') when 'manager' then true
  when 'seller' then exists(select 1 from public.kiosk_shop_members where store_id=p_store and user_id=(select auth.uid()) and active and case p_what when 'wage' then can_wage else can_profit end) else false end
$$;
do $patch$
declare definition text;target text;step record;begin
 foreach target in array array['public.kiosk_shop_action(uuid,text,date,jsonb,uuid)','public.kiosk_shop_day(uuid,date)'] loop
 definition=pg_get_functiondef(target::regprocedure);
 for step in select * from(values
  ('public.kiosk_shop_action(uuid,text,date,jsonb,uuid)',$old$if role<>'owner' and(p_action in($old$,$new$if role='manager' and p_action in('remit','shifts') then raise exception 'OUTSIDE_KIOSK';end if;
 if role='seller' and(p_action in($new$),
  ('public.kiosk_shop_action(uuid,text,date,jsonb,uuid)',$old$if not private.can('admin','manage') then raise exception 'OWNER_ONLY';end if;$old$,$new$if role<>'manager' and not private.can('admin','manage') then raise exception 'OWNER_ONLY';end if;$new$),
  ('public.kiosk_shop_action(uuid,text,date,jsonb,uuid)',$old$raise exception 'ACCOUNT_NOT_FOUND';end if;$old$,$new$raise exception 'ACCOUNT_NOT_FOUND';end if;
  if role='manager' and(target=auth.uid() or coalesce((p_input->>'manager')::boolean,false) or exists(select 1 from public.kiosk_shop_members where store_id=p_store and user_id=target and manager)) then raise exception 'MANAGER_BY_OWNER';end if;$new$),
  ('public.kiosk_shop_action(uuid,text,date,jsonb,uuid)',$old$kiosk_shop_members(store_id,user_id,name,can_profit,can_wage,active) values($old$,$new$kiosk_shop_members(manager,store_id,user_id,name,can_profit,can_wage,active) values(coalesce((p_input->>'manager')::boolean,false),$new$),
  ('public.kiosk_shop_action(uuid,text,date,jsonb,uuid)',$old$do update set name=excluded.name,can_profit$old$,$new$do update set manager=case when p_input?'manager' then excluded.manager else public.kiosk_shop_members.manager end,name=excluded.name,can_profit$new$),
  ('public.kiosk_shop_action(uuid,text,date,jsonb,uuid)',$old$if role<>'owner' and cat in($old$,$new$if role='seller' and cat in($new$),
  -- Saving a change to an existing item always failed: "kind" also names a column there.
  ('public.kiosk_shop_action(uuid,text,date,jsonb,uuid)',$old$recipe=l,published=kind<>'dish'$old$,$new$recipe=l,published=i.kind<>'dish'$new$),
  ('public.kiosk_shop_day(uuid,date)',$old$(role='owner' or v.category not in($old$,$new$(role<>'seller' or v.category not in($new$),
  ('public.kiosk_shop_day(uuid,date)',$old$'fund',case when role='owner' then$old$,$new$'fund',case when role<>'seller' then$new$),
  ('public.kiosk_shop_day(uuid,date)',$old$'members',case when private.can('admin','manage') then$old$,$new$'members',case when role='manager' or private.can('admin','manage') then$new$),
  ('public.kiosk_shop_day(uuid,date)',$old$'name',m.name,'can_profit',m.can_profit$old$,$new$'name',m.name,'manager',m.manager,'can_profit',m.can_profit$new$),
  ('public.kiosk_shop_day(uuid,date)',$old$'shifts',case when role='owner' and private.can('attendance','view') then$old$,$new$'shifts',case when role='manager' or(role='owner' and private.can('attendance','view')) then$new$),
  -- Only shifts the owner has already placed at this kiosk.
  ('public.kiosk_shop_day(uuid,date)',$old$where a.status='posted' and (a.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between first_day$old$,$new$where a.status='posted' and (role='owner' or(k.active and k.store_id=p_store)) and (a.starts_at at time zone 'Asia/Ho_Chi_Minh')::date between first_day$new$)
 )v(signature,old,new) where signature=target loop
  if (length(definition)-length(replace(definition,step.old,'')))/length(step.old)<>1 then raise exception 'KIOSK_MANAGER_PATCH_MISMATCH: % %',step.signature,left(step.old,60);end if;
  definition=replace(definition,step.old,step.new);
 end loop;
 execute definition;
 end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
