import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {buildFinanceUpdate} from '../lib/deploy/finance-update';
import {database,identities,asUser} from './database-fixture';

const readUpdate=async()=>{
 const first=await readFile('../supabase/migrations/202612230172_finance_recognition_and_cash.sql','utf8');
 const second=await readFile('../supabase/migrations/202612230173_management_profit_model.sql','utf8');
 return {first,second,sql:buildFinanceUpdate(first,second)};
};

test('KH-08/09/10 install after 171, accept an existing cost_on and keep all data and 173 formulas on replay',async()=>{
 const db=await database('202612230171_idle_health.sql');
 try{
  const {sql,first,second}=await readUpdate();
  await db.exec("alter table public.expenses add column cost_on date; insert into public.expenses(spent_on,cost_on,category,amount_vnd,note,status) values('2026-12-02','2026-11-30','fixed',400,'Synthetic invoice','posted')");
  const result=await db.exec(sql);
  assert.equal(result.at(-1)?.rows[0].status,'FINANCE_173_READY');
  await asUser(db,identities.admin,()=>db.query("select public.save_finance_revision($1,$2)",[{kind:'water',day:'2026-12-01',estimate:'800',note:'Synthetic estimate'},randomUUID()]));
  const snapshot=async()=>(await db.query<{summary:string;entry:string;reversal:string;invoices:unknown;revisions:unknown}>(`select
   (select jsonb_agg(to_jsonb(e)) from public.expenses e) invoices,
   (select jsonb_agg(to_jsonb(r)) from private.finance_revisions r) revisions,
   pg_get_functiondef('public.executive_finance_summary(date,date)'::regprocedure) summary,
   pg_get_functiondef('public.submit_entry(text,date,jsonb,uuid,uuid)'::regprocedure) entry,
   pg_get_functiondef('private.reverse_entry(uuid)'::regprocedure) reversal`)).rows[0];
  const before=await snapshot();
  assert.match(String(before.summary),/total_costs=food_cost\+/);
  await db.exec(first);
  await db.exec(second);
  await db.exec(sql);
  assert.deepEqual(await snapshot(),before);
  const totals=await asUser(db,identities.admin,()=>db.query("select public.executive_finance_summary('2026-11-01','2026-11-30')->>'cost_total_vnd' nov, public.executive_finance_summary('2026-12-01','2026-12-31')->>'cost_total_vnd' dec"));
  assert.deepEqual(totals.rows[0],{nov:'400',dec:'800'});
 }finally{await db.close();}
});
test('KH-08/10 existing 172 upgrades without rerunning its patches, and partial 173 is rejected',async()=>{
 const db=await database('202612230172_finance_recognition_and_cash.sql');
 try{
  const {sql}=await readUpdate();
  await db.exec(sql);
  await db.exec('alter table private.finance_revisions disable trigger finance_revision_audit');
  await assert.rejects(db.exec(sql),/FINANCE_173_INCOMPLETE/);
  await db.exec('rollback');
  assert.equal((await db.query<{n:number}>("select count(*)::int n from pg_trigger where tgname='finance_revision_audit' and tgenabled='D'")).rows[0].n,1);
 }finally{await db.close();}
});
test('KH-10 incompatible cost_on and incomplete installations fail closed before altering data',async()=>{
 const db=await database('202612230171_idle_health.sql');
 try{
  const {sql,second}=await readUpdate();
  await assert.rejects(db.exec(second),/FINANCE_172_REQUIRED/);
  await db.exec('rollback');
  await db.exec('alter table public.expenses add column cost_on text');
  await assert.rejects(db.exec(sql),/FINANCE_172_COLUMN_MISMATCH/);
  await db.exec('rollback');
  assert.equal((await db.query<{x:string|null}>("select to_regclass('private.material_purchase_documents') x")).rows[0].x,null);
  await db.exec('alter table public.expenses rename column cost_on to legacy_cost_on; create view private.actual_cash as select 1 x');
  await assert.rejects(db.exec(sql),/FINANCE_172_INCOMPLETE/);
  await db.exec('rollback');
  assert.equal((await db.query<{x:number}>('select x from private.actual_cash')).rows[0].x,1);
 }finally{await db.close();}
});
