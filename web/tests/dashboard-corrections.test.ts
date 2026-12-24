import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {asUser,database,identities} from './database-fixture';
import {testReader} from './board-reader';
import {loadBoard} from '../features/dashboard/board-source';
import type {CompareMode} from '../features/dashboard/board-model';

test('KH-01/06 the board built from existing reads matches finance revenue',async()=>{
 const db=await database();
 try{
  const rpc=async<T>(name:string,args:unknown[],user=identities.admin)=>asUser(db,user,async()=>(await db.query<{r:T}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args)).rows[0].r);
  const account=randomUUID(),product=randomUUID(),stores=[randomUUID(),randomUUID()];
  await db.query("insert into bank_accounts(id,code,name,kind) values($1,'B','Synthetic account','bank')",[account]);
  await db.query("insert into products(id,code,name,sale_unit) values($1,'P','Test product','unit')",[product]);
  for(const [i,id] of stores.entries())await db.query('insert into stores(id,code,name) values($1,$2,$2)',[id,'ST'+(i+1)]);
  const sale=async(day:string,store:string,quantity:number)=>{
   const doc=(await db.query<{id:string}>("insert into sales_documents(store_id,sold_on,status) values($1,$2,'posted') returning id",[store,day])).rows[0].id;
   await db.query('insert into sales_lines(document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,$3,$3,0,0,1000,0,$4)',[doc,product,quantity,quantity*1000]);
  };
  // Thứ hai 14/12 và 21/12: kỳ này 21–22/12, kỳ trước 14–15/12.
  await sale('2026-12-14',stores[0],10);await sale('2026-12-15',stores[1],4);
  await sale('2026-12-21',stores[0],7);await sale('2026-12-21',stores[1],9);await sale('2026-12-22',stores[1],5);

  const submit=(action:string,day:string,category:string,amount:string)=>rpc<{expense_id:string}>('submit_entry',[action,day,{note:'Synthetic entry',account_id:account,category,amount},null,randomUUID()]);
  const expense=await submit('expense','2026-12-20','office','2000');
  await rpc('save_finance_revision',[{day:'2026-11-30',kind:'power_kitchen',expense_id:expense.expense_id,note:'Điện tháng 11'},randomUUID()]);

  // Mở lúc rạng sáng 24/12, dữ liệu mới có đến 22/12.
  const reader=testReader(db,identities.admin),board=await loadBoard(reader,'2026-12-24','week');
  assert.equal(board.as_of,'2026-12-22');
  assert.deepEqual(board.periods!.map(p=>[p.start,p.end,p.days,p.revenue]),[['2026-12-21','2026-12-22',2,'21000'],['2026-12-14','2026-12-15',2,'14000']]);
  assert.deepEqual(board.totals!.map(t=>Number(t.sold)),[21,14]);
  assert.deepEqual(board.stores!.map(s=>[s.name,s.revenue,s.revenue_before,s.days,s.days_before]),[['ST2','14000','4000',2,1],['ST1','7000','10000',1,1]]);
  assert.equal(board.stores!.reduce((n,s)=>n+Number(s.revenue),0),Number(board.periods![0].revenue));
  assert.equal(board.products!.reduce((n,p)=>n+Number(p.revenue),0),Number(board.periods![0].revenue));
  assert.equal(board.daily!.length,23);assert.equal(board.daily!.at(-1)!.day,'2026-12-22');
  assert.equal(board.daily!.find(x=>x.day==='2026-12-16')!.revenue,null);
  assert.deepEqual(board.months!.map(x=>[x.month,x.revenue,x.costs]),[['2026-12-01','35000',{}],['2026-11-01','0',{power_kitchen:'2000'}]]);
  const finance=await rpc<{sales_revenue_vnd:string}>('executive_finance_summary',['2026-12-01','2026-12-31']);
  assert.equal(finance.sales_revenue_vnd,board.months![0].revenue);
  for(const mode of ['day','weekday','last_week','month','four'])assert.equal((await loadBoard(reader,'2026-12-24',mode as CompareMode)).as_of,'2026-12-22');
  await assert.rejects(loadBoard(testReader(db,identities.a),'2026-12-24','week'),/FORBIDDEN/);
 }finally{await db.close();}
});
