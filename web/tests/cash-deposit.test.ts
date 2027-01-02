import test,{before,after} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import type {PGlite} from '@electric-sql/pglite';
import {database,asUser,identities} from './database-fixture';
// Cash taken to the bank moves between two funds and is neither income nor spending.
type Json=Record<string,any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let db:PGlite,cash:string,bank:string,today:string,yesterday:string,tomorrow:string;
const one=async(sql:string,args:unknown[]=[])=>(await db.query<Json>(sql,args)).rows[0];
const call=async(name:string,args:unknown[],user=identities.admin)=>(await asUser(db,user,()=>db.query<Json>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args))).rows[0].r;
const enter=(day:string,input:Json,previous:string|null=null,key:string=randomUUID(),user=identities.admin)=>call('submit_entry',['cash',day,input,previous,key],user);
const deposit=(amount:string,day=today,previous:string|null=null,key?:string,user?:string)=>enter(day,{account_id:cash,to_account_id:bank,category:'transfer',amount,note:'Nộp tiền bán hàng'},previous,key,user);
const balances=async()=>Object.fromEntries((await call('entry_workspace',['cash',today])).options.balances.map((row:Json)=>[row.id,row.balance_vnd]));
const journalOf=async(id:string)=>(await one("select id from public.entry_journal where action='cash' and result->>'id'=$1",[id])).id;
const totals=async()=>{const s=await call('executive_finance_summary',[yesterday,today]);return JSON.stringify(s,(key,value)=>key==='updated_at'?undefined:value);};
before(async()=>{db=await database();({today,yesterday,tomorrow}=await one("select d::text today,(d-1)::text yesterday,(d+1)::text tomorrow from (select (now() at time zone 'Asia/Ho_Chi_Minh')::date d) x") as {today:string;yesterday:string;tomorrow:string});
 cash=(await one("insert into public.bank_accounts(code,name,kind) values('TM-T','Tiền mặt thử','cash') returning id")).id;bank=(await one("insert into public.bank_accounts(code,name,kind) values('NH-T','Ngân hàng thử','bank') returning id")).id;
 for(const [id,amount] of [[cash,'1000000'],[bank,'500000']])await enter(yesterday,{account_id:id,category:'opening',amount,note:'Đầu kỳ thử'});
 await enter(today,{account_id:cash,category:'other_in',amount:'200000',note:'Thu thử'});
});
after(async()=>{await db?.close();});

test('a deposit moves the money, keeps income, spending and profit unchanged, and replays safely',async()=>{
 const before=await totals(),activity=await call('dashboard_cash_activity',[today]),key=randomUUID();
 const first=await deposit('700000',today,null,key),again=await deposit('700000',today,null,key);assert.deepEqual(again,first);
 assert.deepEqual(await balances(),{[cash]:'500000',[bank]:'1200000'});
 assert.equal(await totals(),before);assert.deepEqual(await call('dashboard_cash_activity',[today]),activity);
 const book=await call('entry_workspace',['cash',today]),lines=book.rows.filter((row:Json)=>row.transfer_id===first.transfer_id);
 assert.deepEqual(lines.map((row:Json)=>[row.direction,row.amount_vnd,row.source_period]).sort(),[['in','700000','Nộp ngân hàng'],['out','700000','Nộp ngân hàng']]);
 const detail=(await call('finance_model_detail',[today,today])).cash as Json[];assert.equal(detail.find(row=>row.kind==='cash')?.closing,'500000');assert.equal(detail.find(row=>row.kind==='bank')?.closing,'1200000');
 for(const kind of ['in','out'])assert.ok(!(await call('finance_period_documents',[today,today,kind,0])).some((row:Json)=>row.amount_vnd==='700000'));
});

test('editing and deleting a deposit change both lines together',async()=>{
 const first=await one("select result->>'id' id from public.entry_journal where input->>'category'='transfer'");
 const changed=await deposit('300000',today,await journalOf(first.id));assert.deepEqual(await balances(),{[cash]:'900000',[bank]:'800000'});
 await call('delete_entry',[await journalOf(changed.id),randomUUID()]);assert.deepEqual(await balances(),{[cash]:'1200000',[bank]:'500000'});
 assert.equal((await one('select count(*)::int n from public.cash_ledger where transfer_id is not null and effective')).n,0);
});

test('a deposit is refused when it cannot be true',async()=>{
 await assert.rejects(()=>deposit('1200001'),/TRANSFER_EXCEEDS_CASH/);
 // Yesterday held 1,000,000 only, although today holds more.
 await assert.rejects(()=>deposit('1100000',yesterday),/TRANSFER_EXCEEDS_CASH/);
 await assert.rejects(()=>deposit('1000',tomorrow),/TRANSFER_DATE_IN_FUTURE/);await assert.rejects(()=>deposit('0'),/INVALID_MONEY/);
 for(const [account_id,to_account_id] of [[bank,cash],[cash,cash]])await assert.rejects(()=>enter(today,{account_id,to_account_id,category:'transfer',amount:'1000',note:'Sai quỹ'}),/TRANSFER_ACCOUNTS_INVALID/);
 await assert.rejects(()=>enter(today,{account_id:cash,category:'transfer',amount:'1000',note:'Thiếu quỹ'}),/TRANSFER_ACCOUNTS_INVALID/);
 await assert.rejects(()=>deposit('1000',today,null,undefined,identities.a),/FORBIDDEN/);
 assert.deepEqual(await balances(),{[cash]:'1200000',[bank]:'500000'});
});
