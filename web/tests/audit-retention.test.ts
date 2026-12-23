import test from 'node:test';
import assert from 'node:assert/strict';
import {database,asUser,identities} from './database-fixture';

test('KH-09/10 daily and admin cleanup only remove audit rows older than seven days',async()=>{
 const db=await database();
 try{
  await db.exec(`insert into public.audit_logs(action,table_name,at)
   values ('OLD','stores',now()-interval '8 days'),('RECENT','stores',now()-interval '6 days')`);
  const clean=()=>db.query<{result:{retention_days:number;deleted_count:number}}>('select public.clean_expired_audit_logs() as result');
  await assert.rejects(asUser(db,identities.a,clean),/FORBIDDEN/);
  assert.deepEqual((await asUser(db,identities.admin,clean)).rows[0].result,{retention_days:7,deleted_count:1});
  assert.deepEqual((await db.query("select action from audit_logs where action in ('OLD','RECENT')")).rows,[{action:'RECENT'}]);
  assert.equal((await db.query<{days:string}>("select after_row->>'retention_days' as days from audit_logs where action='AUDIT_RETENTION_PURGE'")).rows[0].days,'7');
  await db.exec(`do $$ begin
   insert into public.audit_logs(action,table_name,at) values
    ('BOUNDARY','stores',statement_timestamp()-interval '7 days'),
    ('EXPIRED','stores',statement_timestamp()-interval '7 days 1 second');
   if private.purge_expired_audit_logs()<>1 then raise exception 'wrong cutoff'; end if;
   if private.purge_expired_audit_logs()<>0 then raise exception 'repeat purge'; end if;
   if not exists(select from public.audit_logs where action='BOUNDARY') then raise exception 'boundary deleted'; end if;
  end $$`);
 }finally{await db.close();}
});
