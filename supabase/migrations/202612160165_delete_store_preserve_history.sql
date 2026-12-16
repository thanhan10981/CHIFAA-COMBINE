begin;
set local lock_timeout='5s';
lock table public.stores in share row exclusive mode;

-- The catalog row can be physically deleted. Historical documents retain their
-- original UUID and all amounts, versions and snapshots, referencing this private
-- identity instead. Deleted identities can never be reused for a new catalog row.
create table private.store_identities (
 id uuid primary key,
 snapshot jsonb not null,
 deleted_at timestamptz,
 deleted_by uuid references auth.users(id),
 check(snapshot->>'id'=id::text)
);
alter table private.store_identities enable row level security;
revoke all on private.store_identities from public,anon,authenticated;
insert into private.store_identities(id,snapshot) select id,to_jsonb(s) from public.stores s;

create function private.sync_store_identity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if TG_OP='DELETE' then
  update private.store_identities set snapshot=to_jsonb(old),deleted_at=now(),deleted_by=auth.uid() where id=old.id;
  return old;
 end if;
 insert into private.store_identities(id,snapshot) values(new.id,to_jsonb(new))
 on conflict(id) do update set snapshot=excluded.snapshot
 where store_identities.deleted_at is null;
 if not found then raise exception 'DELETED_STORE_IDENTITY';end if;
 return new;
end $$;
create trigger stores_identity_sync after insert or update or delete on public.stores
 for each row execute function private.sync_store_identity();
revoke all on function private.sync_store_identity() from public,anon,authenticated;

-- Repoint, never drop, referential integrity. Do not change document rows or
-- their immutable/audit triggers, and do not cascade-delete anything.
do $repoint$
declare fk record;definition text;
begin
 for fk in select c.oid,c.conrelid::regclass relation,c.conname,c.confkey
  from pg_constraint c where c.contype='f' and c.confrelid='public.stores'::regclass
 loop
  if array_length(fk.confkey,1)<>1 or fk.confkey[1]<>(select attnum from pg_attribute where attrelid='public.stores'::regclass and attname='id') then
   raise exception 'STORE_HISTORY_FK_SCHEMA_MISMATCH';
  end if;
  definition=pg_get_constraintdef(fk.oid);
  definition=regexp_replace(definition,'REFERENCES (public\.)?stores\(id\)','REFERENCES private.store_identities(id)');
  if definition not like '%REFERENCES private.store_identities(id)%' then raise exception 'STORE_HISTORY_FK_PATCH_MISMATCH';end if;
  execute format('alter table %s drop constraint %I',fk.relation,fk.conname);
  execute format('alter table %s add constraint %I %s',fk.relation,fk.conname,definition);
 end loop;
end $repoint$;

-- Used only inside existing permission-checked history/report RPCs. No API role
-- gets access to the private snapshot or this view directly. active=false keeps
-- removed identities out of operational choices even in mixed-purpose RPCs.
create view private.stores_with_history as
 select s.* from public.stores s
 union all
 select (jsonb_populate_record(null::public.stores,i.snapshot||'{"active":false}'::jsonb)).*
 from private.store_identities i where i.deleted_at is not null;
revoke all on private.stores_with_history from public,anon,authenticated;

-- Read projections need historical names, not just the current catalog. Patch
-- an explicit allowlist of RPCs; never substitute catalog writes or access checks.
do $reports$
declare fn record;definition text;
begin
 for fn in select p.oid,p.proname,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where (n.nspname='private' and p.proname='entry_workspace')
 or (n.nspname='public' and p.proname=any(array[
  'dashboard_waste_support_evidence','dashboard_waste_support_evidence_range',
  'kiosk_daily_product_summary','kiosk_internal_order_history','kiosk_report',
  'kiosk_store_daily_product_summary','order_customer_summary','order_review_queue',
  'public_customer_order_history','public_order_links','strategy_sales_breakdown']))
 loop
  definition=pg_get_functiondef(fn.oid);
  if strpos(lower(definition),'join public.stores')=0 then raise exception 'STORE_HISTORY_REPORT_PATCH_MISMATCH: %',fn.proname;end if;
  definition=replace(definition,'join public.stores','join private.stores_with_history');
  if fn.proname='order_customer_summary' then
   -- Includes the old store's column when the selected day has historical orders.
   definition=replace(definition,'into store_columns from public.stores s where s.active and exists(',
    'into store_columns from private.stores_with_history s where exists(');
  end if;
  execute definition;
 end loop;
 definition=pg_get_functiondef('public.order_delivery_detail(uuid)'::regprocedure);
 if strpos(definition,'select name from public.stores where id=current_order.store_id')=0 then raise exception 'STORE_HISTORY_DETAIL_PATCH_MISMATCH';end if;
 execute replace(definition,'select name from public.stores where id=current_order.store_id',
  'select name from private.stores_with_history where id=current_order.store_id');

 definition=pg_get_functiondef('public.operations_store_performance(date)'::regprocedure);
 if strpos(definition,'where s.active')=0 then raise exception 'STORE_HISTORY_PERFORMANCE_PATCH_MISMATCH';end if;
 definition=replace(definition,'public.stores s','private.stores_with_history s');
 definition=replace(definition,'and s.active and s.kiosk_stock_destination','and s.kiosk_stock_destination');
 definition=replace(definition,'where s.active',
  'where s.active or exists(select 1 from private.store_identities hi where hi.id=s.id and hi.deleted_at is not null)');
 execute definition;
 definition=pg_get_functiondef('private.commercial_catalog(text,date,text,text,integer,integer)'::regprocedure);
 if strpos(definition,'count(distinct store_id) from public.store_discount_policies where effective_from<=p_date')=0 then raise exception 'STORE_HISTORY_CATALOG_METRIC_PATCH_MISMATCH';end if;
 execute replace(definition,'count(distinct store_id) from public.store_discount_policies where effective_from<=p_date',
  'count(distinct store_id) from public.store_discount_policies where effective_from<=p_date and store_id in(select id from public.stores)');
 for fn in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname=any(array['kiosk_store_report','kiosk_store_return_quantity_totals','kiosk_store_daily_product_summary'])
 loop
  definition=pg_get_functiondef(fn.oid);
  if strpos(definition,'from public.stores where id=p_store and active and kiosk_stock_destination')=0 then raise exception 'STORE_HISTORY_KIOSK_PATCH_MISMATCH';end if;
  execute replace(definition,'from public.stores where id=p_store and active and kiosk_stock_destination',
   'from private.stores_with_history where id=p_store and kiosk_stock_destination');
 end loop;
end $reports$;

-- Prevent new catalog/access/order references to a deleted identity. Lock the
-- live row so deletion and concurrent submissions cannot pass each other.
create function private.require_current_store() returns trigger
language plpgsql security definer set search_path='' as $$
declare store_id uuid;
begin
 store_id=(to_jsonb(new)->>TG_ARGV[0])::uuid;
 if store_id is null then return new;end if;
 if TG_OP='UPDATE' then
  if (to_jsonb(old)->>TG_ARGV[0]) is not distinct from store_id::text then
   if TG_TABLE_NAME<>'customer_orders' then return new;end if;
   if new.status in ('cancelled','rejected') or new.status=old.status then return new;end if;
  end if;
 end if;
 perform 1 from public.stores where id=store_id for key share;
 if not found then raise exception 'STORE_DELETED';end if;
 return new;
end $$;
create trigger orders_current_store before insert or update on public.customer_orders
 for each row execute function private.require_current_store('store_id');
create trigger users_current_store before insert or update on public.store_users
 for each row execute function private.require_current_store('store_id');
create trigger links_current_store before insert or update on private.public_order_links
 for each row execute function private.require_current_store('store_id');
create trigger prices_current_store before insert on public.store_product_prices
 for each row execute function private.require_current_store('store_id');
create trigger discounts_current_store before insert on public.store_discounts
 for each row execute function private.require_current_store('store_id');
create trigger policies_current_store before insert on public.store_discount_policies
 for each row execute function private.require_current_store('store_id');
create trigger parent_current_store before insert or update of parent_store_id on public.stores
 for each row execute function private.require_current_store('parent_store_id');
revoke all on function private.require_current_store() from public,anon,authenticated;

create or replace function public.delete_store(p_id uuid,p_expected_version bigint,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb;current_store public.stores;result jsonb;link record;
begin
 if not private.can('stores','edit') then raise exception 'FORBIDDEN';end if;
 if p_id is null or p_expected_version is null or p_key is null then raise exception 'INVALID_REQUEST';end if;
 cached=private.begin_request(p_key,'store:delete',jsonb_build_object('id',p_id,'version',p_expected_version));
 if cached is not null then return cached;end if;
 select * into current_store from public.stores where id=p_id for update;
 if not found then raise exception 'STORE_NOT_FOUND';end if;
 if current_store.version<>p_expected_version then raise exception 'VERSION_CONFLICT';end if;
 -- These are capabilities, not business documents. Revoke with audit, retaining
 -- the historical association to its private identity. Child stores stay usable.
 update public.store_users set active=false where store_id=p_id and active;
 for link in update private.public_order_links set revoked_at=now()
  where store_id=p_id and revoked_at is null returning id,revoked_at
 loop
  insert into public.audit_logs(actor_id,action,table_name,record_id,after_row)
  values(auth.uid(),'REVOKE','public_order_links',link.id,
   jsonb_build_object('store_id',p_id,'revoked_at',link.revoked_at,'reason','store_deleted'));
 end loop;
 perform set_config('app.store_delete_id',p_id::text,true);
 delete from public.stores where id=p_id;
 perform set_config('app.store_delete_id','',true);
 result=jsonb_build_object('id',p_id,'deleted',true,'history_preserved',true);
 return private.finish_request(p_key,result);
end $$;
revoke all on function public.delete_store(uuid,bigint,uuid) from public,anon;
grant execute on function public.delete_store(uuid,bigint,uuid) to authenticated;

commit;
