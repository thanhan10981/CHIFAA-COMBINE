begin;
set local lock_timeout='5s';

create table public.expense_categories(
 code text primary key,
 name text not null check(length(btrim(name)) between 2 and 60),
 report_bucket text not null check(report_bucket in('office','marketing','fixed','recovery','other')),
 active boolean not null default true,
 created_at timestamptz not null default now(),
 created_by uuid references auth.users(id)
);
create unique index expense_categories_name_ci on public.expense_categories(lower(name));
insert into public.expense_categories(code,name,report_bucket) values
 ('office','Văn phòng','office'),('marketing','Marketing','marketing'),('fixed','Cố định','fixed'),
 ('recovery','Hỗ trợ thu hồi','recovery'),('other','Chi phí khác','other');
alter table public.expenses drop constraint expenses_category_check;
alter table public.expenses add constraint expenses_category_fk foreign key(category) references public.expense_categories(code) on update cascade on delete restrict;
alter table public.expense_categories enable row level security;
revoke all on public.expense_categories from public,anon,authenticated;
grant select on public.expense_categories to authenticated;
create policy expense_categories_read on public.expense_categories for select to authenticated using((select private.can('expenses','view')));
create trigger expense_categories_audit before insert or update or delete on public.expense_categories for each row execute function private.record_change('expenses');
create trigger expense_categories_immutable before update or delete on public.expense_categories for each row execute function private.production_material_immutable();

create function public.create_expense_category(p_name text,p_report_bucket text,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb; category_code text;
begin
 if not private.can('expenses','manage') then raise exception 'FORBIDDEN';end if;
 if p_key is null or length(btrim(coalesce(p_name,''))) not between 2 and 60
  or p_report_bucket is null or p_report_bucket not in('office','marketing','fixed','recovery','other') then raise exception 'INVALID_EXPENSE_CATEGORY';end if;
 cached=private.begin_request(p_key,'expense_category:create',jsonb_build_object('name',btrim(p_name),'report_bucket',p_report_bucket));
 if cached is not null then return cached;end if;
 if exists(select 1 from public.expense_categories where lower(name)=lower(btrim(p_name))) then raise exception 'EXPENSE_CATEGORY_EXISTS';end if;
 category_code='custom_'||replace(gen_random_uuid()::text,'-','');
 insert into public.expense_categories(code,name,report_bucket,created_by) values(category_code,btrim(p_name),p_report_bucket,auth.uid());
 return private.finish_request(p_key,jsonb_build_object('code',category_code,'name',btrim(p_name),'report_bucket',p_report_bucket));
end $$;
revoke all on function public.create_expense_category(text,text,uuid) from public,anon;
grant execute on function public.create_expense_category(text,text,uuid) to authenticated;

-- Keep custom expense groups inside the same reporting buckets used throughout
-- dashboards so adding a label cannot silently remove its amount from totals.
do $patch$
declare definition text; old_fragment text; new_fragment text;
begin
 select pg_get_functiondef('public.dashboard_summary(date)'::regprocedure) into definition;
 old_fragment=$old$select coalesce(sum(amount_vnd) filter(where category='office'),0),coalesce(sum(amount_vnd) filter(where category='fixed'),0),coalesce(sum(amount_vnd) filter(where category='marketing'),0),
   coalesce(sum(amount_vnd) filter(where category='recovery'),0),coalesce(sum(amount_vnd) filter(where category='other'),0)
   into expense_office,expense_fixed,expense_marketing,expense_recovery,expense_other from public.expenses where status='posted' and spent_on=p_date;$old$;
 new_fragment=$new$select coalesce(sum(e.amount_vnd) filter(where c.report_bucket='office'),0),coalesce(sum(e.amount_vnd) filter(where c.report_bucket='fixed'),0),coalesce(sum(e.amount_vnd) filter(where c.report_bucket='marketing'),0),
   coalesce(sum(e.amount_vnd) filter(where c.report_bucket='recovery'),0),coalesce(sum(e.amount_vnd) filter(where c.report_bucket='other'),0)
   into expense_office,expense_fixed,expense_marketing,expense_recovery,expense_other from public.expenses e join public.expense_categories c on c.code=e.category where e.status='posted' and e.spent_on=p_date;$new$;
 if strpos(definition,new_fragment)=0 then
  if strpos(definition,old_fragment)=0 then raise exception 'DASHBOARD_EXPENSE_CATEGORY_PATCH_MISMATCH';end if;
  definition=replace(definition,old_fragment,new_fragment);
 end if;
 execute definition;
end $patch$;

notify pgrst,'reload schema';
commit;
