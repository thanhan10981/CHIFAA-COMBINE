begin;

-- Physically remove a store only when no business or access record references it.
-- The stores audit trigger records successful deletes; foreign keys preserve all history.
drop trigger stores_audit on public.stores;
create trigger stores_audit before insert or update on public.stores
 for each row execute function private.record_change('stores');

create function private.record_store_delete() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if current_setting('app.store_delete_id',true) is distinct from old.id::text or not private.can('stores','edit') then
  raise exception 'HISTORY_IMMUTABLE: store deletion requires the audited delete workflow';
 end if;
 insert into public.audit_logs(actor_id,action,table_name,record_id,before_row,after_row)
 values(auth.uid(),'DELETE',TG_TABLE_NAME,old.id,to_jsonb(old),null);
 insert into public.data_versions(module) values('stores') on conflict(module) do update set version=public.data_versions.version+1,updated_at=now();
 return old;
end $$;
create trigger stores_delete_audit before delete on public.stores
 for each row execute function private.record_store_delete();

create function public.delete_store(p_id uuid,p_expected_version bigint,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cached jsonb;current_version bigint;result jsonb;
begin
 if not private.can('stores','edit') then raise exception 'FORBIDDEN';end if;
 if p_id is null or p_expected_version is null or p_key is null then raise exception 'INVALID_REQUEST';end if;
 cached=private.begin_request(p_key,'store:delete',jsonb_build_object('id',p_id,'version',p_expected_version));
 if cached is not null then return cached;end if;
 select version into current_version from public.stores where id=p_id for update;
 if current_version is null then raise exception 'STORE_NOT_FOUND';end if;
 if current_version<>p_expected_version then raise exception 'VERSION_CONFLICT';end if;
 perform set_config('app.store_delete_id',p_id::text,true);
 begin
  delete from public.stores where id=p_id;
 exception when foreign_key_violation then
  raise exception 'STORE_REFERENCED';
 end;
 result=jsonb_build_object('id',p_id,'deleted',true);
 return private.finish_request(p_key,result);
end $$;

revoke all on function private.record_store_delete(),public.delete_store(uuid,bigint,uuid) from public,anon,authenticated;
grant execute on function public.delete_store(uuid,bigint,uuid) to authenticated;

commit;
