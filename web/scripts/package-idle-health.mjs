import {readFile,writeFile,mkdir} from 'node:fs/promises';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,'');
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))throw Error('Expected a Supabase project URL and publishable key');
const migration=await readFile('../supabase/migrations/202612230171_idle_health.sql','utf8');
await mkdir('../output',{recursive:true});
await writeFile('../output/chifaa-idle-health.sql',migration.replace(/commit;\s*$/,()=>`
do $$ begin
 if not exists(select from pg_extension where extname='pg_cron') then raise exception 'pg_cron required'; end if;
end $$;
insert into private.health_probe(project_url,api_key) values('${url}','${key}')
on conflict(singleton) do update set project_url=excluded.project_url,api_key=excluded.api_key;
commit;
select jobname,schedule,active from cron.job where jobname='chifaa-idle-health';
`));
