import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {asUser,database,identities} from './database-fixture';

type Summary={sales_revenue_vnd:string|null;cost_total_vnd:string|null;revenue_after_costs_vnd:string|null;cash_in_vnd:string|null;cash_out_vnd:string|null;cash_net_vnd:string|null;costs:Record<string,string|null>};
type Row={day:string;origin:string|null;amount_vnd:string;note:string};
test('KH-02/05/07/08/09/10 cash dates, service dates, supplier payments and prior payroll reconcile across periods',async()=>{
 const db=await database();
 try{
  const rpc=async<T>(name:string,args:unknown[],user=identities.admin)=>asUser(db,user,async()=>
   (await db.query<{r:T}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args)).rows[0].r);
  const account=randomUUID(),employee=randomUUID(),store=randomUUID(),product=randomUUID();
  const submit=(action:string,date:string,input:Record<string,unknown>,prev:string|null=null,key=randomUUID())=>
   rpc<Record<string,string>>('submit_entry',[action,date,{note:'Synthetic period test',account_id:account,...input},prev,key]);
  const nov=['2026-11-01','2026-11-30'],dec=['2026-12-01','2026-12-31'];
  const finance=(dates:string[])=>rpc<Summary>('executive_finance_summary',dates);
  await db.query("insert into bank_accounts(id,code,name,kind) values($1,'AC','Test bank','bank')",[account]);
  await db.query("insert into stores(id,code,name) values($1,'ST','Test store')",[store]);
  await db.query("insert into products(id,code,name,sale_unit) values($1,'P','Test product','unit')",[product]);
  for(const [day,amount] of [['2026-11-20',200000],['2026-12-12',50000]]){
   const doc=(await db.query<{id:string}>("insert into sales_documents(store_id,sold_on,status) values($1,$2,'posted') returning id",[store,day])).rows[0].id;
   await db.query('insert into sales_lines(document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,1,1,0,0,$3,0,$3)',[doc,product,amount]);
  }
  await submit('cash','2026-11-01',{category:'opening',amount:'1000000'});
  await submit('cash','2026-11-02',{category:'other_out',amount:'5000'});
  await db.query("insert into departments(code,name) values('SX','Production')");
  await db.query("insert into employees(id,code,name,department_id) select $1,'NV','Test employee',id from departments where code='SX'",[employee]);
  await db.query("insert into employee_pay_rates(employee_id,hourly_vnd,effective_from) values($1,15000,'2020-01-01')",[employee]);
  await submit('attendance','2026-11-18',{employee_id:employee,starts_at:'2026-11-18T00:00:00+07:00',ends_at:'2026-11-18T08:00:00+07:00',break_minutes:'0',department:'SX',daily:'0',support:'0',advance:'0',deduction:'0'});
  const payroll=()=>rpc<{payroll_version:string;options:{posted:{id:string}[]}}>('entry_workspace',['payroll',nov[0]]);
  await submit('payroll',nov[0],{expected:(await payroll()).payroll_version});
  await submit('wage_payment','2026-12-10',{payroll_line_id:(await payroll()).options.posted[0].id,note:'Salary November'});
  const electricity={category:'fixed',amount:'20000',recognized_on:'2026-11-30',note:'Electricity November'};
  const key=randomUUID();
  const bill=await submit('expense','2026-12-05',electricity,null,key);
  assert.deepEqual(await submit('expense','2026-12-05',electricity,null,key),bill);
  await assert.rejects(submit('expense','2026-12-05',{...electricity,recognized_on:'2026-12-01'},null,key),/IDEMPOTENCY_CONFLICT/);
  await submit('expense','2026-12-06',{category:'office',amount:'10000',recognized_on:'2027-01-04'});
  await submit('expense','2026-12-12',{category:'office',amount:'80000',recognized_on:'2026-12-12'});
  await submit('cash','2026-12-15',{category:'other_in',amount:'300000'});
  const n=await finance(nov),d=await finance(dec);
  assert.equal(n.costs.staff_vnd,'120000');assert.equal(n.costs.fixed_vnd,'20000');
  assert.equal(n.revenue_after_costs_vnd,'60000');assert.equal(n.cash_net_vnd,'-5000');
  assert.equal(d.costs.staff_vnd,'0');assert.equal(d.cost_total_vnd,'80000');
  assert.equal(d.revenue_after_costs_vnd,'-30000');assert.equal(d.cash_net_vnd,'70000');
  assert.equal((await finance(['2027-01-01','2027-01-31'])).cost_total_vnd,'10000');
  for(const dates of [nov,dec]){
   const period=await rpc<Summary>('dashboard_period_summary',dates);
   const summary=await finance(dates);
   for(const k of ['sales_revenue_vnd','cost_total_vnd','revenue_after_costs_vnd','cash_in_vnd','cash_out_vnd','cash_net_vnd'] as const)assert.equal(period[k],summary[k],k);
  }
  const day=await rpc<Summary>('dashboard_summary',['2026-12-05']);
  assert.equal(day.cash_out_vnd,'20000');assert.equal(day.cost_total_vnd,'0');
  const payments=await rpc<Row[]>('finance_period_documents',[...dec,'out',0]);
  const ledger=await rpc<{rows:{source_period:string;occurred_on:string}[]}>('entry_workspace',['cash',dec[0]]);
  assert.equal(ledger.rows.find(row=>row.occurred_on==='2026-12-10')?.source_period,'Lương 11/2026');
  assert.equal(payments.find(p=>p.day==='2026-12-10')?.origin,'Lương 11/2026');
  assert.equal(payments.find(p=>p.day==='2026-12-05')?.origin,'Chi phí 30/11/2026');
  assert.equal((await rpc<Row[]>('finance_period_documents',[...nov,'expense',0]))[0].origin,'Chi 05/12/2026');
  await assert.rejects(rpc('finance_period_documents',[...dec,'out',0],identities.a),/FORBIDDEN/);
  const replaced=await submit('expense','2026-12-05',{...electricity,recognized_on:'2026-12-05'},bill.journal_id);
  assert.equal((await finance(nov)).costs.fixed_vnd,'0');
  assert.equal((await finance(dec)).cash_out_vnd,'230000');
  await db.exec("insert into accounting_periods(starts_on,ends_on,status) values('2026-11-01','2026-11-30','closed'),('2027-01-01','2027-01-31','closed')");
  await assert.rejects(submit('expense','2026-12-05',electricity,replaced.journal_id),/PERIOD_CLOSED/);
  await assert.rejects(submit('expense','2027-01-05',{...electricity,recognized_on:'2026-12-05'}),/PERIOD_CLOSED/);
  assert.equal((await finance(dec)).costs.fixed_vnd,'20000');
  await db.query("insert into user_permissions(user_id,module,action,allowed) values($1,'dashboard','view',true)",[identities.a]);
  const restricted=await rpc<Summary>('executive_finance_summary',dec,identities.a);
  assert.equal(restricted.cash_in_vnd,null);assert.equal(restricted.cash_out_vnd,null);
  assert.equal(restricted.cost_total_vnd,null);assert.equal(restricted.costs.purchases_vnd,null);
  await assert.rejects(rpc('finance_period_documents',[...dec,'out',0],identities.a),/FORBIDDEN/);
 }finally{await db.close();}
});

test('KH-05/09/10 backfill only linked receipts, interest accrual, closed period reversal and 100 expense documents',async()=>{
 const db=await database('202612230171_idle_health.sql');
 try{
  const rpc=async<T>(name:string,args:unknown[])=>asUser(db,identities.admin,async()=>
   (await db.query<{r:T}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args)).rows[0].r);
  const wh=randomUUID(),material=randomUUID(),unit=randomUUID(),bank=randomUUID();
  await db.query("insert into warehouses(id,code,name,kind) values($1,'W','Test','ingredient')",[wh]);
  await db.query("insert into bank_accounts(id,code,name,kind) values($1,'B','Test bank','bank')",[bank]);
  await db.query("insert into material_units(id,code,name,dimension) values($1,'K','kg','mass')",[unit]);
  await db.query("insert into materials(id,code,name,usage_unit_id) values($1,'M','Material',$2)",[material,unit]);
  const args=[wh,'2026-11-14',[{material_id:material,unit_id:unit,quantity:'5',unit_cost:'100'}],'credit',null,'Supplier',null,'Test purchase',randomUUID()];
  const old=await rpc('post_inventory_purchase',args);
  await db.exec("insert into expenses(spent_on,category,amount_vnd,note,status) values('2026-11-01','other',100,'Old document','posted')");
  await db.exec(await readFile('../supabase/migrations/202612230172_finance_recognition_and_cash.sql','utf8'));
  await db.exec(await readFile('../supabase/migrations/202612230173_management_profit_model.sql','utf8'));
  assert.deepEqual(await rpc('post_inventory_purchase',args),old);
  const nov=['2026-11-01','2026-11-30'],dec=['2026-12-01','2026-12-31'];
  const loan=await rpc<{id:string}>('submit_entry',['loan','2026-11-02',{name:'Test loan',lender:'Test lender',amount:'100000',receive_cash:false},null,randomUUID()]);
  const payment=await rpc<{journal_id:string}>('submit_entry',['loan_payment','2026-12-08',{loan_id:loan.id,account_id:bank,principal:'10000',interest:'600',recognized_on:'2026-11-30'},null,randomUUID()]);
  const summary=await rpc<Summary&{unconfirmed_expenses:number}>('executive_finance_summary',nov);
  assert.equal(summary.costs.purchases_vnd,'500');assert.equal(summary.costs.interest_paid_vnd,'600');
  assert.equal(summary.unconfirmed_expenses,1);assert.equal(summary.cost_total_vnd,'700');
  assert.equal((await rpc<Summary>('executive_finance_summary',dec)).cash_out_vnd,'10600');
  assert.equal((await rpc<Row[]>('finance_period_documents',[...nov,'purchase',0]))[0].amount_vnd,'500');
  await asUser(db,identities.admin,()=>db.query(`select public.submit_entry('expense','2026-12-05',jsonb_build_object(
    'category','office','amount','10','note','Bill '||i,'account_id',$1::uuid,'recognized_on','2026-11-30'),null,gen_random_uuid()) from generate_series(1,100) i`,[bank]));
  assert.equal((await rpc<Summary>('executive_finance_summary',nov)).cost_total_vnd,'1700');
  assert.equal((await rpc<Summary>('executive_finance_summary',dec)).cash_out_vnd,'11600');
  assert.equal((await rpc<Summary>('executive_finance_summary',dec)).cost_total_vnd,'0');
  const first=await rpc<Row[]>('finance_period_documents',[...nov,'expense',0]);
  const second=await rpc<Row[]>('finance_period_documents',[...nov,'expense',50]);
  assert.equal(first.length,51);assert.equal(second.length,51);
  assert.equal(new Set([...first.slice(0,50),...second].map(r=>r.note)).size,101);
  await db.exec("insert into accounting_periods(starts_on,ends_on,status) values('2026-11-01','2026-11-30','closed')");
  await assert.rejects(rpc('delete_entry',[payment.journal_id,randomUUID()]),/PERIOD_CLOSED/);
 }finally{await db.close();}
});
