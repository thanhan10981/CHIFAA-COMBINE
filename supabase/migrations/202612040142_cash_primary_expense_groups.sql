begin;
set local lock_timeout='5s';

-- Create a first-class expense category directly, without requiring users to
-- map it to one of the existing dashboard buckets in the entry form. The
-- current financial summary has a fixed set of buckets, so independent groups
-- are included in its general expense bucket while retaining their own name
-- and expense category in cash history.
create function public.create_expense_group(p_name text,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb; group_code text;
begin
 if not private.can('expenses','manage') then raise exception 'FORBIDDEN';end if;
 if p_key is null or length(btrim(coalesce(p_name,''))) not between 2 and 60 then
  raise exception 'INVALID_EXPENSE_GROUP';
 end if;
 cached=private.begin_request(p_key,'expense_group:create',jsonb_build_object('name',btrim(p_name)));
 if cached is not null then return cached;end if;
 if exists(select 1 from public.expense_categories where lower(name)=lower(btrim(p_name))) then
  raise exception 'EXPENSE_CATEGORY_EXISTS';
 end if;
 group_code='custom_'||replace(gen_random_uuid()::text,'-','');
 insert into public.expense_categories(code,name,report_bucket,created_by)
 values(group_code,btrim(p_name),'other',auth.uid());
 return private.finish_request(p_key,jsonb_build_object('code',group_code,'name',btrim(p_name),'primary',true));
end $$;
revoke all on function public.create_expense_group(text,uuid) from public,anon;
grant execute on function public.create_expense_group(text,uuid) to authenticated;

notify pgrst,'reload schema';
commit;
