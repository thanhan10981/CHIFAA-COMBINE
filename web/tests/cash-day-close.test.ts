import test,{before,after} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import type {PGlite} from '@electric-sql/pglite';
import {database,asUser,identities} from './database-fixture';
import {dayCloses,monthBounds,type CloseAccount,type CloseMovement} from '../features/entry/cash-day-close';
let db:PGlite;const accounts:Record<string,string>={};
const entry=(account:string,date:string,category:string,amount:number)=>asUser(db,identities.admin,()=>db.query('select public.submit_entry($1,$2,$3,null,$4)',['cash',date,{account_id:accounts[account],category,amount:String(amount),note:'Synthetic day close'},randomUUID()]));
const balances=async(date:string)=>(await asUser(db,identities.admin,()=>db.query<{b:CloseAccount[]}>("select public.entry_workspace('cash',$1)->'options'->'balances' b",[date]))).rows[0].b;
before(async()=>{db=await database();for(const [code,kind] of [['TM','cash'],['TM2','cash'],['NH','bank']])accounts[code]=(await db.query<{id:string}>('insert into bank_accounts(code,name,kind) values($1,$1,$2) returning id',[code,kind])).rows[0].id;});
after(async()=>{await db?.close();});

test('every finished day closes at the balance the cash book reports for that day',async()=>{
 await entry('TM','2026-10-03','opening',1_000_000);await entry('NH','2026-10-05','opening',2_000_000);await entry('TM2','2026-10-06','opening',50_000);
 await entry('TM','2026-10-03','other_in',300_000);await entry('TM','2026-10-04','other_out',120_000);await entry('NH','2026-10-06','other_in',400_000);await entry('NH','2026-10-08','other_out',90_000);await entry('TM','2026-10-31','other_in',7_000);await entry('TM','2026-11-01','other_in',5_000);
 const movements=(await db.query<CloseMovement>("select account_id,occurred_on::text,direction,amount_vnd::text from cash_ledger where effective and reverses_id is null and occurred_on between '2026-10-01' and '2026-10-31'")).rows;
 const openings=new Map((await db.query<{account_id:string;day:string}>("select account_id,occurred_on::text as day from cash_ledger where note like 'opening:%'")).rows.map(row=>[row.account_id,row.day]));
 for(const anchor of ['2026-10-31','2026-10-06','2026-10-01']){
  const rows=dayCloses(await balances(anchor),movements,openings,anchor,'2026-11-10');
  assert.equal(rows[0].day,'2026-10-31');assert.equal(rows.filter(row=>row.day<'2026-10-03').length,0,'no balance is invented before the opening day');assert.equal(rows.filter(row=>row.day==='2026-10-04').length,1);
  for(const day of ['2026-10-04','2026-10-06','2026-10-07','2026-10-08','2026-10-31']){
   const book=await balances(day);
   for(const row of rows.filter(item=>item.day===day)){
    // The book's own balance on that same day is the reference. On 1 October no account is open yet.
    const expected=book.filter(account=>account.kind===row.kind&&account.balance_vnd!==null).reduce((sum,account)=>sum+BigInt(account.balance_vnd!),0n).toString();
    assert.equal(row.closing,expected,`${anchor} ${day} ${row.kind}`);
    assert.equal(BigInt(row.opening)+BigInt(row.incoming)-BigInt(row.outgoing),BigInt(row.closing));
   }
  }
 }
});
test('today stays open until midnight and a late entry corrects its own day and later ones',()=>{
 const accounts:CloseAccount[]=[{id:'a',kind:'cash',balance_vnd:'900'}],opening=new Map([['a','2026-11-30']]);
 const rows=dayCloses(accounts,[{account_id:'a',occurred_on:'2026-12-24',direction:'in',amount_vnd:100}],opening,'2026-12-25','2026-12-25');
 assert.equal(rows[0].day,'2026-12-24');assert.deepEqual(rows[0],{day:'2026-12-24',kind:'cash',opening:'800',incoming:'100',outgoing:'0',closing:'900'});assert.equal(rows[1].closing,'800');
 const late=dayCloses([{...accounts[0],balance_vnd:'940'}],[{account_id:'a',occurred_on:'2026-12-24',direction:'in',amount_vnd:100},{account_id:'a',occurred_on:'2026-12-23',direction:'in',amount_vnd:40}],opening,'2026-12-25','2026-12-25');
 assert.equal(late[0].closing,'940');assert.equal(late[1].closing,'840');assert.equal(late[2].closing,'800');
 assert.deepEqual(monthBounds('2026-12-25'),{start:'2026-12-01',end:'2026-12-31'});assert.deepEqual(monthBounds('2027-02-03'),{start:'2027-02-01',end:'2027-02-28'});
});
test('the closing amount runs on from day to day and across a new month',async()=>{
 const fresh=await database();
 try{
  const ids:Record<string,string>={};
  for(const [code,kind] of [['TM','cash'],['NH','bank']])ids[code]=(await fresh.query<{id:string}>('insert into bank_accounts(code,name,kind) values($1,$1,$2) returning id',[code,kind])).rows[0].id;
  const post=(code:string,date:string,category:string,amount:number)=>asUser(fresh,identities.admin,()=>fresh.query('select public.submit_entry($1,$2,$3,null,$4)',['cash',date,{account_id:ids[code],category,amount:String(amount),note:'Synthetic running balance'},randomUUID()]));
  await post('TM','2026-11-28','opening',18_000_000);await post('NH','2026-11-28','opening',12_000_000);await post('TM','2026-11-30','other_in',600_000);
  await post('TM','2026-12-01','other_in',1_500_000);await post('TM','2026-12-24','other_in',3_000_000);await post('TM','2026-12-24','other_out',800_000);await post('NH','2026-12-24','other_in',1_350_000);
  const book=(await asUser(fresh,identities.admin,()=>fresh.query<{b:CloseAccount[]}>("select public.entry_workspace('cash','2026-12-25')->'options'->'balances' b"))).rows[0].b;
  const movements=(await fresh.query<CloseMovement>("select account_id,occurred_on::text,direction,amount_vnd::text from cash_ledger where effective and reverses_id is null and occurred_on between '2026-12-01' and '2026-12-31'")).rows;
  const rows=dayCloses(book,movements,new Map([[ids.TM,'2026-11-28'],[ids.NH,'2026-11-28']]),'2026-12-25','2026-12-25');
  const at=(day:string,kind:string)=>rows.find(row=>row.day===day&&row.kind===kind)!;
  assert.equal(at('2026-12-01','cash').opening,'18600000','the end of November is carried into December');
  assert.equal(at('2026-12-23','cash').closing,'20100000');
  assert.deepEqual(at('2026-12-24','cash'),{day:'2026-12-24',kind:'cash',opening:'20100000',incoming:'3000000',outgoing:'800000',closing:'22300000'});
  assert.equal(at('2026-12-24','bank').closing,'13350000');
  for(const kind of ['cash','bank']){const days=rows.filter(row=>row.kind===kind);for(let i=1;i<days.length;i++)assert.equal(days[i-1].opening,days[i].closing,'each day starts at the previous closing');}
 }finally{await fresh.close();}
});
