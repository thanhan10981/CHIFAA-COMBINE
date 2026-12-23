import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,asUser,identities} from './database-fixture';

test('KH-05 expense categories require manager access and primary groups apply directly to expenses',async()=>{
 const db=await database();
 try{
  const account=(await db.query<{id:string}>("insert into bank_accounts(code,name,kind) values('CUSTOM-CASH','Synthetic cash','cash') returning id")).rows[0].id;
  await asUser(db,identities.admin,()=>db.query('select public.submit_entry($1,$2,$3,$4,$5)',[
   'cash','2026-11-20',{account_id:account,category:'opening',amount:'0',note:'Synthetic opening balance'},null,randomUUID()
  ]));
  const key=randomUUID();
  const created=(await asUser(db,identities.admin,()=>db.query<{r:{code:string;name:string}}>('select public.create_expense_category($1,$2,$3) r',['Vận chuyển','office',key]))).rows[0].r;
  const visible=await asUser(db,identities.admin,()=>db.query<{name:string}>('select name from public.expense_categories where code=$1',[created.code]));
  assert.equal(visible.rows[0].name,'Vận chuyển');
  const expense=(await asUser(db,identities.admin,()=>db.query<{r:{expense_id:string}}>('select public.submit_entry($1,$2,$3,$4,$5) r',[
   'expense','2026-11-20',{account_id:account,category:created.code,amount:'125000',note:'Chi phí giao nguyên liệu'},null,randomUUID()
  ]))).rows[0].r;
  const stored=(await db.query<{category:string;note:string}>('select category,note from public.expenses where id=$1',[expense.expense_id])).rows[0];
  assert.deepEqual(stored,{category:created.code,note:'Chi phí giao nguyên liệu'});
  const summary=(await asUser(db,identities.admin,()=>db.query<{snapshot:Record<string,string>}>('select dashboard_summary($1) snapshot',['2026-11-20']))).rows[0].snapshot;
  assert.equal(summary.office_expense_vnd,'125000');
  const primary=(await asUser(db,identities.admin,()=>db.query<{r:{code:string;name:string;primary:boolean}}>('select public.create_expense_group($1,$2) r',['Operations and premises',randomUUID()]))).rows[0].r;
  assert.equal(primary.primary,true);
  const primaryExpense=(await asUser(db,identities.admin,()=>db.query<{r:{expense_id:string}}>('select public.submit_entry($1,$2,$3,$4,$5) r',[
   'expense','2026-11-20',{account_id:account,category:primary.code,amount:'80000',note:'Daily operations cost'},null,randomUUID()
  ]))).rows[0].r;
  assert.equal((await db.query<{category:string}>('select category from public.expenses where id=$1',[primaryExpense.expense_id])).rows[0].category,primary.code);
  const updated=(await asUser(db,identities.admin,()=>db.query<{snapshot:Record<string,string>}>('select dashboard_summary($1) snapshot',['2026-11-20']))).rows[0].snapshot;
  assert.equal(updated.other_expense_vnd,'80000');
  await assert.rejects(asUser(db,identities.accountant,()=>db.query('select public.create_expense_group($1,$2)',['No permission',randomUUID()])),/FORBIDDEN/);
 }finally{await db.close();}
});


test('KH-05/07/08/10 aligned 7 P&L primary expense groups report delivery, maintenance, and financial expenses accurately and enforce expenses:view permission',async()=>{
 const db=await database();
 try{
  const categories=(await asUser(db,identities.admin,()=>db.query<{code:string;name:string;report_bucket:string}>('select code,name,report_bucket from public.expense_categories order by code'))).rows;
  const expected=new Map([
   ['fixed',['Chi phí cố định','fixed']],
   ['office',['Chi phí văn phòng, quản lý','office']],
   ['marketing',['Chi phí marketing','marketing']],
   ['delivery',['Chi phí vận chuyển, giao hàng','delivery']],
   ['maintenance',['Sửa chữa, bảo trì, khấu hao','maintenance']],
   ['financial',['Chi phí lãi vay và tài chính','financial']],
   ['other',['Thu nhập/chi phí khác','other']]
  ]);
  for(const [code,[name,bucket]] of expected.entries()){
   const found=categories.find(row=>row.code===code);
   assert.deepEqual(found,{code,name,report_bucket:bucket});
  }

  const account=(await db.query<{id:string}>("insert into bank_accounts(code,name,kind) values('PNL-CASH','Synthetic P&L cash','cash') returning id")).rows[0].id;
  const storeId=(await db.query<{id:string}>("insert into stores(code,name) values('PNL-ST','Synthetic P&L store') returning id")).rows[0].id;
  const prodId=(await db.query<{id:string}>("insert into products(code,name,sale_unit) values('PNL-P','Synthetic P&L meal','phần') returning id")).rows[0].id;
  const docId=(await db.query<{id:string}>("insert into sales_documents(store_id,sold_on,status) values($1,'2026-12-07','posted') returning id",[storeId])).rows[0].id;
  await db.query("insert into sales_lines(document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,10,10,0,0,100000,0,1000000)",[docId,prodId]);
  await asUser(db,identities.admin,()=>db.query('select public.submit_entry($1,$2,$3,$4,$5)',[
   'cash','2026-12-01',{account_id:account,category:'opening',amount:'5000000',note:'Opening balance for P&L test'},null,randomUUID()
  ]));
  await asUser(db,identities.admin,()=>db.query('select public.submit_entry($1,$2,$3,$4,$5)',[
   'expense','2026-12-07',{account_id:account,category:'delivery',amount:'150000',note:'Giao hàng sáng'},null,randomUUID()
  ]));
  await asUser(db,identities.admin,()=>db.query('select public.submit_entry($1,$2,$3,$4,$5)',[
   'expense','2026-12-07',{account_id:account,category:'maintenance',amount:'250000',note:'Sửa tủ mát'},null,randomUUID()
  ]));
  await asUser(db,identities.admin,()=>db.query('select public.submit_entry($1,$2,$3,$4,$5)',[
   'expense','2026-12-07',{account_id:account,category:'financial',amount:'100000',note:'Phí chuyển khoản ngân hàng'},null,randomUUID()
  ]));

  // Only the unrelated expense belongs in P&L, even with identical notes.
  for(const [category,amount] of [['purchase','700000'],['other','20000']]){
   await asUser(db,identities.admin,()=>db.query('select public.submit_entry($1,$2,$3,$4,$5)',[
    'expense','2026-12-07',{account_id:account,category,amount,note:'Synthetic mixed expenses'},null,randomUUID()
   ]));
  }
  const exec=(await asUser(db,identities.admin,()=>db.query<{s:{costs_complete:boolean;cost_total_vnd:string;revenue_after_costs_vnd:string;costs:Record<string,string|null>}}>("select public.executive_finance_summary('2026-12-07','2026-12-07') s"))).rows[0].s;
  assert.equal(exec.costs.other_vnd,'20000');
  assert.equal(exec.costs_complete,true);
  assert.equal(exec.costs.delivery_vnd,'150000');
  assert.equal(exec.costs.maintenance_vnd,'250000');
  assert.equal(exec.costs.financial_vnd,'100000');
  assert.equal(exec.cost_total_vnd,'520000');
  assert.equal(exec.revenue_after_costs_vnd,'480000');

  const daily=(await asUser(db,identities.admin,()=>db.query<{s:Record<string,string|null>}>("select public.dashboard_summary('2026-12-07') s"))).rows[0].s;
  assert.equal(daily.delivery_expense_vnd,'150000');
  assert.equal(daily.maintenance_expense_vnd,'250000');
  assert.equal(daily.financial_expense_vnd,'100000');
  assert.equal(daily.cost_total_vnd,'520000');
  assert.equal(daily.revenue_after_costs_vnd,'480000');

  const period=(await asUser(db,identities.admin,()=>db.query<{s:{costs_complete:boolean;cost_total_vnd:string;revenue_after_costs_vnd:string;costs:Record<string,string|null>}}>("select public.dashboard_period_summary('2026-12-07','2026-12-07') s"))).rows[0].s;
  assert.equal(period.costs_complete,true);
  assert.equal(period.costs.delivery_vnd,'150000');
  assert.equal(period.costs.maintenance_vnd,'250000');
  assert.equal(period.costs.financial_vnd,'100000');
  assert.equal(period.cost_total_vnd,'520000');
  assert.equal(period.revenue_after_costs_vnd,'480000');

  await db.query("insert into user_permissions(user_id,module,action,allowed) values($1,'dashboard','view',true)",[identities.a]);
  try{
   const restricted=(await asUser(db,identities.a,()=>db.query<{s:{costs:Record<string,string|null>}}>("select public.executive_finance_summary('2026-12-07','2026-12-07') s"))).rows[0].s;
   assert.equal(restricted.costs.delivery_vnd,null);
   assert.equal(restricted.costs.maintenance_vnd,null);
   assert.equal(restricted.costs.financial_vnd,null);
  }finally{
   await db.query("delete from user_permissions where user_id=$1 and module='dashboard'",[identities.a]);
  }
 }finally{
  await db.close();
 }
});
