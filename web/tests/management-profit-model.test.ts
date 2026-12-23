import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {asUser,database,identities} from './database-fixture';

test('KH-01/02/04/05/07/08/09/10 reconcile allocations, monthly estimates, actual invoices, cash and versioned adjustments',async()=>{
 const db=await database();
 try{
  const rpc=async<T>(name:string,args:unknown[],user=identities.admin)=>asUser(db,user,async()=>
   (await db.query<{r:T}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args)).rows[0].r);
  const account=randomUUID(),store=randomUUID(),product=randomUUID();
  await db.query("insert into bank_accounts(id,code,name,kind) values($1,'B','Synthetic account','bank')",[account]);
  await db.query("insert into stores(id,code,name) values($1,'ST','Test store')",[store]);
  await db.query("insert into products(id,code,name,sale_unit) values($1,'P','Test product','unit')",[product]);
  for(const day of ['2026-12-02','2027-01-01']){
   const doc=(await db.query<{id:string}>("insert into sales_documents(store_id,sold_on,status) values($1,$2,'posted') returning id",[store,day])).rows[0].id;
   await db.query('insert into sales_lines(document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,1,1,0,0,200000,0,200000)',[doc,product]);
  }
  const dec=['2026-12-01','2026-12-31'],jan=['2027-01-01','2027-01-31'];
  const report=(period=dec)=>rpc<{costs:Record<string,string>;cost_total_vnd:string;cash_out_vnd:string;estimated_count:number;pending_loans:number;tax_months:Array<{whole:boolean;annual:string|null;vat_cut:string}>}>('executive_finance_summary',period);
  const detail=()=>rpc<{cash:{opening:string;closing:string;outgoing:string;initialized:boolean}[];allocation:Record<string,string>;fixed:{kind:string;invoice:string}[];can_edit:boolean;tax:{annual:string}}>('finance_model_detail',dec);
  const submit=(action:string,day:string,category:string,amount:string)=>rpc<{expense_id:string;journal_id:string}>('submit_entry',[action,day,{note:'Synthetic expense',account_id:account,category,amount},null,randomUUID()]);
  const save=(data:Record<string,unknown>,key=randomUUID(),user=identities.admin)=>rpc<{id:string}>('save_finance_revision',[{day:dec[0],note:'Synthetic allocation',...data},key],user);
  await submit('cash',dec[0],'opening','600000');
  const rent={kind:'rent_kitchen',estimate:'10000'};
  await assert.rejects(save(rent,randomUUID(),identities.a),/FORBIDDEN/);
  const key=randomUUID(),revision=await save(rent,key);
  assert.deepEqual(await save(rent,key),revision);
  await assert.rejects(save(rent),/ALLOCATION_CHANGED/);
  await assert.rejects(save({...rent,actual:'500'},key),/IDEMPOTENCY_CONFLICT/);
  await save({kind:'water',estimate:'300',actual:'0'});
  await save({kind:'power_kiosk',estimate:'1500'});
  assert.equal((await report()).cost_total_vnd,'11500');
  assert.equal((await report()).estimated_count,2);
  assert.equal((await report()).cash_out_vnd,'0');
  const electricity=await submit('expense','2027-01-03','other','1000');
  await save({kind:'power_kiosk',expense_id:electricity.expense_id,day:dec[1]});
  assert.equal((await report()).cost_total_vnd,'11000');
  assert.equal((await report()).estimated_count,1);
  assert.equal((await report(jan)).cash_out_vnd,'1000');
  assert.equal((await report(jan)).cost_total_vnd,'0');
  const split=await submit('expense',dec[1],'financial','12000');
  const loan=await save({kind:'loan_pending',expense_id:split.expense_id});
  assert.equal((await report()).pending_loans,1);
  assert.equal((await detail()).allocation.pending,'12000');
  await assert.rejects(save({kind:'interest',expense_id:split.expense_id,actual:'14000',previous:loan.id}),/INVALID_INTEREST/);
  await save({kind:'interest',expense_id:split.expense_id,actual:'2000',previous:loan.id});
  for(const [kind,amount] of [['deducted','1500'],['personal','200'],['salary','500'],['materials','900'],['maintenance','600'],['prepaid','60000']]){
   const e=await submit('expense',dec[1],kind==='deducted'?'recovery':'other',amount);
   await save({kind,expense_id:e.expense_id,once:kind==='maintenance',day:['materials','salary'].includes(kind)?'2026-11-30':dec[0]});
  }
  const costs=await report();
  assert.equal(costs.costs.fixed_vnd,'11000');assert.equal(costs.costs.financial_vnd,'0');assert.equal(costs.costs.interest_paid_vnd,'2000');
  assert.equal(costs.costs.recovery_vnd,'0');assert.equal(costs.costs.other_vnd,'0');assert.equal(costs.costs.maintenance_vnd,'600');
  assert.equal(costs.cost_total_vnd,'13600');assert.equal(costs.cash_out_vnd,'75700');
  const rowsByBucket=await rpc<{amount_vnd:string}[]>('finance_bucket_rows',[...dec,'fixed',0]);
  assert.equal(rowsByBucket.reduce((n,x)=>n+Number(x.amount_vnd),0),11000);
  const compare=(d:string,mode:string)=>rpc<{as_of:string;periods:{start:string;end:string;days:number;revenue:string|null}[]}>('operations_comparison',[d,mode]);
  const week=await compare('2026-12-04','week');
  assert.equal(week.as_of,'2026-12-02');assert.equal(week.periods[0].start,'2026-11-30');
  assert.equal(week.periods[0].days,1);assert.equal(week.periods[0].revenue,'200000');assert.equal(week.periods[1].revenue,null);
  for(const mode of ['day','weekday','week','last_week','month','four']){
   const [x,y]=(await compare('2027-01-02',mode)).periods;
   assert.equal(Date.parse(x.end)-Date.parse(x.start),Date.parse(y.end)-Date.parse(y.start));
  }
  await assert.rejects(rpc('operations_comparison',[dec[0],'week'],identities.a),/FORBIDDEN/);
  const view=await detail();
  assert.equal(view.fixed.find(x=>x.kind==='power_kiosk')?.invoice,'1000');
  assert.equal(view.cash[0].opening,'600000');assert.equal(view.cash[0].closing,'524300');assert.equal(view.cash[0].initialized,true);
  assert.deepEqual(view.allocation,{prior:'1400',current:'2600',future:'0',excluded:'71700',pending:'0'});
  const rows=await rpc<{amount_vnd:string}[]>('finance_period_documents',[...dec,'expense',0]);
  assert.equal(rows.reduce((s,r)=>s+Number(r.amount_vnd),0),3600);
  assert.equal((await rpc<unknown[]>('finance_period_documents',[...dec,'review',0])).length,7);
  await save({kind:'tax',day:'2026-01-01',actual:'1400000000',vat_cut:'20',pit_cut:'0'});
  assert.equal((await detail()).tax.annual,'1400000000');
  const combined=await report([dec[0],jan[1]]);
  assert.equal(combined.tax_months.length,2);assert.equal(combined.tax_months[0].vat_cut,'20');assert.equal(combined.tax_months[1].annual,null);
  assert.equal((await report([dec[0],'2026-12-15'])).tax_months[0].whole,false);
  const cashExpense=(interest:string)=>rpc('submit_entry',['expense','2027-01-03',{note:'Split lending payment',account_id:account,category:'financial',amount:'15000',finance_kind:'interest',finance_interest:interest},null,randomUUID()]);
  await assert.rejects(cashExpense('15500'),/INVALID_INTEREST/);
  await cashExpense('2500');
  assert.equal((await report(jan)).cash_out_vnd,'16000');
  assert.equal((await report(jan)).cost_total_vnd,'2500');
  await db.exec("insert into accounting_periods(starts_on,ends_on,status) values('2026-12-01','2026-12-31','closed')");
  await assert.rejects(save({...rent,actual:'12000',previous:revision.id}),/PERIOD_CLOSED/);
  await assert.rejects(rpc('delete_entry',[electricity.journal_id,randomUUID()]),/PERIOD_CLOSED/);
  assert.equal((await report()).cost_total_vnd,'13600');
 }finally{await db.close();}
});
