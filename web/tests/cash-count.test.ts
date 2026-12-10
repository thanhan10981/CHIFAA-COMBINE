import test,{before,after} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import type {PGlite} from '@electric-sql/pglite';
import {database,asUser,identities} from './database-fixture';
let db:PGlite;let today:string;let account:string;
before(async()=>{db=await database();today=(await db.query<{today:string}>("select (now() at time zone 'Asia/Ho_Chi_Minh')::date::text today")).rows[0].today;account=(await db.query<{id:string}>("insert into public.bank_accounts(code,name,kind) values('COUNT-'||substr(gen_random_uuid()::text,1,8),'Synthetic cash count','cash') returning id")).rows[0].id;await asUser(db,identities.admin,()=>db.query('select public.submit_entry($1,$2,$3,$4,$5)',['cash',today,{account_id:account,category:'opening',amount:'1000',note:'Synthetic opening for cash count'},null,randomUUID()]));await db.query("insert into public.cash_ledger(account_id,occurred_on,direction,amount_vnd,effective,note) values($1,$2,'out',87528330,false,'Synthetic reversed cash movement')",[account,today]);});after(async()=>{await db?.close();});

test('cash count reports exact difference, posts one linked cash adjustment and replays idempotently',async()=>{
 const balances=await asUser(db,identities.admin,()=>db.query<{count_balance:string;ledger_balance:string}>("select (select x->>'balance_vnd' from jsonb_array_elements(public.cash_count_workspace($1)->'accounts') x where x->>'id'=$2) count_balance,(select x->>'balance_vnd' from jsonb_array_elements(public.entry_workspace('cash',$1)->'options'->'balances') x where x->>'id'=$2) ledger_balance",[today,account]));assert.equal(balances.rows[0].count_balance,'1000');assert.equal(balances.rows[0].ledger_balance,'1000');
 const key=randomUUID();const run=()=>asUser(db,identities.admin,()=>db.query<{result:{id:string;book_balance_vnd:string;actual_vnd:string;difference_vnd:string;adjustment_ledger_id:string}}>('select public.create_cash_count($1,$2,$3,$4,$5) result',[account,'850','1000','Synthetic count shortage',key]));
 const first=(await run()).rows[0].result,again=(await run()).rows[0].result;assert.equal(first.book_balance_vnd,'1000');assert.equal(first.actual_vnd,'850');assert.equal(first.difference_vnd,'-150');assert.ok(first.adjustment_ledger_id);assert.equal(again.id,first.id);assert.equal(again.adjustment_ledger_id,first.adjustment_ledger_id);
 const ledger=await db.query<{direction:string;amount_vnd:string;cash_count_id:string}>('select direction,amount_vnd::text,cash_count_id from public.cash_ledger where cash_count_id=$1',[first.id]);assert.deepEqual(ledger.rows,[{direction:'out',amount_vnd:'150',cash_count_id:first.id}]);
 const balance=await asUser(db,identities.admin,()=>db.query<{balance:string}>('select (public.entry_workspace($1,$2)->\'options\'->\'balances\'->0->>\'balance_vnd\')::text balance',['cash',today]));assert.equal(balance.rows[0].balance,'850');
 const report=await asUser(db,identities.admin,()=>db.query<{counts:unknown[]}>("select public.cash_count_workspace($1)->'counts' counts",[today]));assert.equal(report.rows[0].counts.length,1);
});

test('cash count rejects stale preview and does not create an expense',async()=>{
 const key=randomUUID();await asUser(db,identities.admin,()=>db.query('select public.submit_entry($1,$2,$3,$4,$5)',['cash',today,{account_id:account,category:'other_in',amount:'50',note:'Synthetic receipt after preview'},null,randomUUID()]));
 await assert.rejects(()=>asUser(db,identities.admin,()=>db.query('select public.create_cash_count($1,$2,$3,$4,$5)',[account,'900','850','Stale count preview',key])),/CASH_BALANCE_CHANGED/);
 assert.equal((await db.query<{n:number}>("select count(*)::int n from public.expenses where note like 'Điều chỉnh kiểm quỹ:%'")).rows[0].n,0);
});

test('zero difference stores a check report without a cash movement',async()=>{
 const before=await db.query<{n:number}>("select count(*)::int n from public.cash_ledger where account_id=$1",[account]);const result=await asUser(db,identities.admin,()=>db.query<{r:{difference_vnd:string;adjustment_ledger_id:null|string}}>('select public.create_cash_count($1,$2,$3,$4,$5) r',[account,'900','900','Synthetic balanced count',randomUUID()]));assert.equal(result.rows[0].r.difference_vnd,'0');assert.equal(result.rows[0].r.adjustment_ledger_id,null);assert.equal((await db.query<{n:number}>("select count(*)::int n from public.cash_ledger where account_id=$1",[account])).rows[0].n,before.rows[0].n);
});
