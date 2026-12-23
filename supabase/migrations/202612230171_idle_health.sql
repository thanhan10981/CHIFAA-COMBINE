-- KH-10. Configure the project URL and publishable key separately, outside Git.
begin;
create table if not exists private.health_probe (
 singleton boolean primary key default true check(singleton),
 project_url text not null check(project_url ~ '^https://[a-z0-9]+[.]supabase[.]co$'),
 api_key text not null check(api_key ~ '^sb_publishable_[A-Za-z0-9_-]+$'),
 last_success timestamptz
);
alter table private.health_probe enable row level security;
revoke all on private.health_probe from public,anon,authenticated;

-- Read-only Data API endpoint. Never return customer data.
create or replace function public.chifaa_health() returns integer
language sql stable security invoker set search_path='' as 'select 1';
revoke all on function public.chifaa_health() from public;
grant execute on function public.chifaa_health() to anon,authenticated;

create or replace function private.check_idle_project() returns void
language plpgsql security invoker set search_path='' as $$
declare cfg private.health_probe%rowtype; cutoff timestamptz:=now()-interval '72 hours'; response record;
begin
 select * into cfg from private.health_probe for update skip locked;
 if not found or cfg.last_success>cutoff then return; end if;
 if exists(select from public.audit_logs where at>cutoff and action<>'AUDIT_RETENTION_PURGE')
    or exists(select from auth.users where last_sign_in_at>cutoff)
    or exists(select from auth.sessions where updated_at>cutoff or created_at>cutoff)
 then return; end if;
 perform set_config('http.curlopt_timeout_ms','5000',true);
 select status,content into response from extensions.http((
  'GET',cfg.project_url||'/rest/v1/rpc/chifaa_health',
  array[extensions.http_header('apikey',cfg.api_key)],null,null
 )::extensions.http_request);
 if response.status is distinct from 200 or btrim(response.content) is distinct from '1' then
  raise exception 'Health check failed (HTTP %)',response.status;
 end if;
 update private.health_probe set last_success=clock_timestamp() where singleton;
end $$;
revoke all on function private.check_idle_project() from public,anon,authenticated;

do $job$
begin
 -- Embedded PostgreSQL has neither extension.
 if not exists(select from pg_available_extensions where name='pg_cron') then return; end if;
 create extension if not exists pg_cron with schema pg_catalog;
 create extension if not exists http with schema extensions;
 perform cron.schedule('chifaa-idle-health','17 * * * *','select private.check_idle_project();');
end $job$;
commit;
