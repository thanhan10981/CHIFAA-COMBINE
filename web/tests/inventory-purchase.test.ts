import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {PGlite} from '@electric-sql/pglite';
import {database,asUser,identities} from './database-fixture';
import {dayCloses,type CloseAccount,type CloseMovement} from '../features/entry/cash-day-close';

let db:PGlite;const kg=randomUUID(),warehouse=randomUUID(),first=randomUUID(),second=randomUUID(),cash=randomUUID(),bank=randomUUID();
const rpc=async(name:string,args:unknown[],user=identities.admin)=>(await asUser(db,user,()=>db.query<{r:Record<string,unknown>}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args))).rows[0].r;
before(async()=>{db=await database();await db.query("insert into material_units(id,code,name,dimension) values($1,'PUR-KG','kg','mass')",[kg]);await db.query("insert into warehouses(id,code,name,kind) values($1,'PUR-W','Synthetic purchase warehouse','ingredient')",[warehouse]);await db.query("insert into materials(id,code,name,usage_unit_id) values($1,'PUR-A','Synthetic purchase A',$3),($2,'PUR-B','Synthetic purchase B',$3)",[first,second,kg]);await db.query("insert into bank_accounts(id,code,name,kind) values($1,'PUR-CASH','Synthetic cash','cash'),($2,'PUR-BANK','Synthetic bank','bank')",[cash,bank]);});
after(async()=>{await db?.close();});

test('multi-item bank purchase atomically records receipt, expense and one cash outflow; retries replay once',async()=>{
 const key=randomUUID(),lines=[{material_id:first,unit_id:kg,quantity:'2',unit_cost:'500'},{material_id:second,unit_id:kg,quantity:'1',unit_cost:'300'}],args=[warehouse,'2026-11-18',lines,'bank',bank,'',null, 'Nhập nguyên liệu theo đơn NCC',key];
 const result=await rpc('post_inventory_purchase',args);assert.equal(result.amount_vnd,'1300');assert.deepEqual(await rpc('post_inventory_purchase',args),result);
 const report=await rpc('executive_finance_summary',['2026-11-18','2026-11-18']);
 const costs=report.costs as Record<string,string>;
 assert.equal(costs.other_vnd,'0');
 assert.equal(costs.food_vnd,'0');
 assert.equal(costs.purchases_vnd,'1300');
 assert.equal(report.cost_total_vnd,'0');
 assert.equal(report.cash_out_vnd,'1300');
 const stocks=(await db.query<{n:number}>('select count(*)::int n from inventory_movements where kind=\'receipt\' and note like \'Nhập hàng ·%\'')).rows[0].n;assert.equal(stocks,1);
 const expenses=await db.query<{amount_vnd:string;category:string;note:string}>('select amount_vnd::text,category,note from expenses where category=\'purchase\'');assert.deepEqual(expenses.rows,[{amount_vnd:'1300',category:'purchase',note:'Nhập hàng kho nguyên liệu · Nhập nguyên liệu theo đơn NCC'}]);
 const ledger=await db.query<{amount_vnd:string;direction:string;account_id:string}>('select amount_vnd::text,direction,account_id from cash_ledger where expense_id is not null');assert.deepEqual(ledger.rows,[{amount_vnd:'1300',direction:'out',account_id:bank}]);
});

test('KH-08 only production consumption enters cost, purchases are inventory',async()=>{
 const day='2026-11-21';
 await rpc('post_inventory_purchase',[warehouse,day,[{material_id:first,unit_id:kg,quantity:'10',unit_cost:'500'}],'cash',cash,'',null,'Synthetic partial issue',randomUUID()]);
 const batch=(await db.query<{id:string}>("insert into production_batches(produced_on,warehouse_id,status) values($1,$2,'posted') returning id",[day,warehouse])).rows[0].id;
 const issue=(await db.query<{id:string}>("insert into inventory_movements(warehouse_id,moved_on,kind,note,source_batch_id,status) values($1,$2,'issue','Synthetic production issue',$3,'posted') returning id",[warehouse,day,batch])).rows[0].id;
 await db.query("insert into inventory_movement_lines(movement_id,material_id,unit_id,quantity,unit_cost) values($1,$2,$3,-4,500)",[issue,first,kg]);
 const report=await rpc('executive_finance_summary',[day,day]);
 const costs=report.costs as Record<string,string>;
 assert.match(costs.food_vnd,/^2000(?:\.0+)?$/);
 assert.equal(costs.purchases_vnd,'5000');
 const production=await rpc('finance_period_documents',[day,day,'production',0]);
 assert.equal(Number((production as unknown as {amount_vnd:string}[])[0].amount_vnd),2000);
 assert.equal(Number(report.cost_total_vnd),2000);
 assert.equal(costs.other_vnd,'0');
});

test('credit purchase records one payable with supplier and does not create a cash expense',async()=>{
 const args=[warehouse,'2026-11-19',[{material_id:first,unit_id:kg,quantity:'3',unit_cost:'700'}],'credit',null,'Synthetic supplier','2026-11-30','Nhập hàng nguyên liệu đợt tháng 11',randomUUID()];
 const result=await rpc('post_inventory_purchase',args);assert.equal(result.amount_vnd,'2100');
 const payable=(await db.query<{code:string;partner:string;amount_vnd:string;note:string}>('select code,partner,amount_vnd::text,note from entry_payables where partner=\'Synthetic supplier\'')).rows[0];assert.match(payable.code,/^NH-20261119-[0-9A-F]{6}$/);assert.equal(payable.amount_vnd,'2100');assert.match(payable.note,/NCC: Synthetic supplier/);
 assert.equal((await db.query('select id from expenses where spent_on=\'2026-11-19\'')).rows.length,0);assert.equal((await db.query('select id from cash_ledger where occurred_on=\'2026-11-19\'')).rows.length,0);
 const payableId=(result.finance as {id:string}).id;
 await rpc('submit_entry',['payable_payment','2026-12-15',{payable_id:payableId,amount:'2100',account_id:bank,note:'Thanh toán nợ nguyên liệu tháng 11'},null,randomUUID()]);
 const bought=await rpc('executive_finance_summary',['2026-11-19','2026-11-19']);
 const paid=await rpc('executive_finance_summary',['2026-12-15','2026-12-15']);
 assert.equal(bought.cost_total_vnd,'0');assert.equal(bought.cash_out_vnd,'0');
 assert.equal(paid.cost_total_vnd,'0');assert.equal(paid.cash_out_vnd,'2100');
 const sources=await rpc('finance_period_documents',['2026-12-15','2026-12-15','out',0]);
 assert.match(String((sources[0] as {origin:string}).origin),/19\/11\/2026/);
});

test('two forgotten purchases entered later land on the day they were paid, not the day they were typed in',async()=>{
 const account=(await db.query<{id:string}>("insert into bank_accounts(code,name,kind) values('PUR-LATE','Synthetic late cash','cash') returning id")).rows[0].id;
 const cashEntry=(date:string,category:string,amount:string)=>rpc('submit_entry',['cash',date,{account_id:account,category,amount,note:'Synthetic late purchase'},null,randomUUID()]);
 await cashEntry('2026-12-20','opening','20100000');await cashEntry('2026-12-24','other_in','2200000');
 const closes=async()=>{
  const book=(await rpc('entry_workspace',['cash','2026-12-24'])).options as {balances:CloseAccount[]};
  const movements=(await db.query<CloseMovement>("select account_id,occurred_on::text,direction,amount_vnd::text from cash_ledger where effective and reverses_id is null and account_id=$1",[account])).rows;
  const rows=dayCloses(book.balances.filter(row=>row.id===account),movements,new Map([[account,'2026-12-20']]),'2026-12-24','2026-12-25');
  return Object.fromEntries(rows.map(row=>[row.day,row]));
 };
 const earlier=await closes();assert.equal(earlier['2026-12-23'].closing,'20100000');assert.equal(earlier['2026-12-24'].closing,'22300000');
 for(let i=0;i<2;i++)await rpc('post_inventory_purchase',[warehouse,'2026-12-23',[{material_id:first,unit_id:kg,quantity:'10',unit_cost:'105000'}],'cash',account,'',null,'Nhập đơn hàng',randomUUID()]);
 const later=await closes();
 assert.equal(later['2026-12-22'].closing,'20100000','days before the purchase stay as they were');
 assert.deepEqual([later['2026-12-23'].outgoing,later['2026-12-23'].closing],['2100000','18000000']);
 assert.deepEqual([later['2026-12-24'].opening,later['2026-12-24'].outgoing,later['2026-12-24'].closing],['18000000','0','20200000']);
 const rows=(await db.query<{day:string;n:number}>("select occurred_on::text as day,count(*)::int n from cash_ledger where account_id=$1 and direction='out' group by 1",[account])).rows;assert.deepEqual(rows,[{day:'2026-12-23',n:2}]);
 const received=(await db.query<{n:number}>("select count(*)::int n from inventory_movements where kind='receipt' and moved_on='2026-12-23'")).rows[0].n;assert.equal(received,2);
});
