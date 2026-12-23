import test from 'node:test';
import assert from 'node:assert/strict';
import {database,identities} from './database-fixture';

test('KH-10 probe only after 72 idle hours, retry failures, no business writes',async()=>{
 const db=await database();
 try{
  await db.exec(`
   alter table auth.users add column last_sign_in_at timestamptz;
   create table auth.sessions(created_at timestamptz,updated_at timestamptz);
   create schema if not exists extensions;
   create type extensions.http_request as (method text,uri text,headers text[],mime text,body text);
   create function extensions.http_header(text,text) returns text language sql as 'select $1||$2';
   create table calls(uri text);
   create function extensions.http(req extensions.http_request) returns table(status int,content text)
   language plpgsql as $$begin
    insert into public.calls values(req.uri);
    return query select coalesce(current_setting('test.status',true)::int,200),'1'::text;
   end$$;
   set role anon; select public.chifaa_health(); reset role;
   insert into private.health_probe(project_url,api_key) values('https://example.supabase.co','sb_publishable_test');
   update audit_logs set at=now()-interval '4 days';
   insert into audit_logs(action,table_name) values('AUDIT_RETENTION_PURGE','audit_logs');
  `);
  assert.deepEqual((await db.query(`select relrowsecurity,
   has_table_privilege('anon',oid,'SELECT') as guest,
   has_table_privilege('authenticated',oid,'SELECT') as member_access
   from pg_class where oid='private.health_probe'::regclass`)).rows,
   [{relrowsecurity:true,guest:false,member_access:false}]);
  const probe=async(expected:number)=>{
   await db.exec('select private.check_idle_project()');
   assert.equal((await db.query('select * from calls')).rows.length,expected);
  };
  await db.exec("insert into audit_logs(action,table_name) values('UPDATE','stores')");
  await probe(0);
  await db.exec("update audit_logs set at=now()-interval '73 hours' where action='UPDATE';insert into auth.sessions values(now(),now())");
  await probe(0);
  await db.exec("delete from auth.sessions;update auth.users set last_sign_in_at=now() where id='"+identities.admin+"'");
  await probe(0);
  await db.exec("update auth.users set last_sign_in_at=null;set test.status='503'");
  await assert.rejects(probe(0),/HTTP 503/);
  await db.exec("set test.status='200'");
  await probe(1);
  await probe(1);
  await db.exec("update private.health_probe set last_success=now()-interval '72 hours'");
  await probe(2);
  assert.equal((await db.query<{uri:string}>('select uri from calls')).rows[0].uri,'https://example.supabase.co/rest/v1/rpc/chifaa_health');
 }finally{await db.close();}
});
