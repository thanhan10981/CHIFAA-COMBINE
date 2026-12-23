import test from 'node:test';
import assert from 'node:assert/strict';
import {database,asUser,identities} from './database-fixture';

test('executive dashboard reads posted sales and active targets from source modules',async()=>{
 const db=await database();try{
  const store=(await db.query<{id:string}>("insert into stores(code,name) values('DASH-S','Dashboard store') returning id")).rows[0].id;
  const product=(await db.query<{id:string}>("insert into products(code,name,sale_unit,published) values('DASH-P','Dashboard product','phần',true) returning id")).rows[0].id;
  const document=(await db.query<{id:string}>("insert into sales_documents(store_id,sold_on,status) values($1,'2026-11-19','posted') returning id",[store])).rows[0].id;
  await db.query("insert into sales_lines(document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,2,2,0,0,15000,0,30000)",[document,product]);
  const receivable=(await db.query<{id:string}>("insert into receivables(store_id,sales_document_id,incurred_on,amount_vnd) values($1,$2,'2026-11-19',30000) returning id",[store,document])).rows[0].id;
  const cashAccount=(await db.query<{id:string}>("insert into bank_accounts(code,name,kind) values('DASH-CASH','Dashboard cash','cash') returning id")).rows[0].id;
  const bankAccount=(await db.query<{id:string}>("insert into bank_accounts(code,name,kind) values('DASH-BANK','Dashboard bank','bank') returning id")).rows[0].id;
  await db.query("insert into cash_ledger(account_id,occurred_on,direction,amount_vnd,note) values($1,'2026-11-19','in',5000,'fixture cash in'),($2,'2026-11-19','out',2000,'fixture cash out')",[cashAccount,bankAccount]);
  const cashReceipt=(await db.query<{id:string}>("insert into payment_receipts(store_id,account_id,received_on,amount_vnd,status) values($1,$2,'2026-11-19',10000,'posted') returning id",[store,cashAccount])).rows[0].id;
  const bankReceipt=(await db.query<{id:string}>("insert into payment_receipts(store_id,account_id,received_on,amount_vnd,status) values($1,$2,'2026-11-19',20000,'posted') returning id",[store,bankAccount])).rows[0].id;
  await db.query("insert into receipt_allocations(receipt_id,receivable_id,amount_vnd) values($1,$3,10000),($2,$3,20000)",[cashReceipt,bankReceipt,receivable]);
  await db.query("insert into expenses(spent_on,category,amount_vnd,note,status) values('2026-11-19','office',10000,'fixture','posted'),('2026-11-19','recovery',2500,'fixture','posted')");
  const loan=(await db.query<{id:string}>("insert into loans(name,lender,borrowed_on,principal_vnd) values('Fixture loan','Fixture lender','2026-01-01',1000000) returning id")).rows[0].id;
  await db.query("insert into loan_payments(loan_id,paid_on,principal_vnd,interest_vnd) values($1,'2026-11-19',0,1000)",[loan]);
  const period=(await db.query<{id:string}>("insert into target_periods(starts_on,ends_on,name) values('2026-11-01','2026-11-30','November') returning id")).rows[0].id;
  await db.query("insert into targets(period_id,metric,value) values($1,'revenue',300000),($1,'foodCost',32.2),($1,'minCash',15000),($1,'custom:tesst',100000)",[period]);
  await db.query("update targets set active=false where period_id=$1 and metric='custom:tesst'",[period]);
  const result=(await asUser(db,identities.admin,()=>db.query<{summary:Record<string,unknown>}>('select dashboard_summary($1) summary',['2026-11-19']))).rows[0].summary;
  assert.equal(result.net_revenue_vnd,'30000');
  assert.equal(Number(result.revenue_target_daily_vnd),10000);
  assert.equal((result.targets as Record<string,string>).foodCost,'32.200000');
  assert.equal((result.targets as Record<string,string>)['custom:tesst'],undefined,'deleted targets stay in history but do not reappear on the dashboard');
  assert.equal(result.revenue_yesterday_vnd,null);
  assert.equal(result.cash_balance_vnd,null);
  const activity=(await asUser(db,identities.admin,()=>db.query<{activity:Record<string,string|null>}>('select dashboard_cash_activity($1) activity',['2026-11-19']))).rows[0].activity;
  assert.equal(activity.cash_in_vnd,'5000');
  assert.equal(activity.cash_out_vnd,'2000');
  assert.equal(result.order_cash_bank_vnd,'30000');
  assert.equal(result.costs_complete,true);
  assert.equal(result.cost_total_vnd,'13500');
  assert.equal(result.revenue_after_costs_vnd,'16500');
  await db.query("update loan_payments set active=false where loan_id=$1",[loan]);
  const afterVoid=(await asUser(db,identities.admin,()=>db.query<{summary:Record<string,unknown>}>('select dashboard_summary($1) summary',['2026-11-19']))).rows[0].summary;
  assert.equal(afterVoid.cost_total_vnd,'12500');
  assert.equal(afterVoid.revenue_after_costs_vnd,'17500');
 }finally{await db.close();}
});

test('operating dashboard returns permission-aware daily snapshots for a selected range',async()=>{
 const db=await database();try{
  const store=(await db.query<{id:string}>("insert into stores(code,name) values('RANGE-S','Range dashboard store') returning id")).rows[0].id;
  const product=(await db.query<{id:string}>("insert into products(code,name,sale_unit,published) values('RANGE-P','Range dashboard product','phần',true) returning id")).rows[0].id;
  const document=(await db.query<{id:string}>("insert into sales_documents(store_id,sold_on,status) values($1,'2026-11-18','posted') returning id",[store])).rows[0].id;
  await db.query("insert into sales_lines(document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,1,1,0,0,25000,0,25000)",[document,product]);
  const result=(await asUser(db,identities.admin,()=>db.query<{summary:Record<string,unknown>}>('select dashboard_period_summary($1,$2) summary',['2026-11-17','2026-11-19']))).rows[0].summary;
  const days=result.days as Array<Record<string,unknown>>;
  assert.equal(days.length,3);
  assert.deepEqual(days.map(day=>day.date),['2026-11-17','2026-11-18','2026-11-19']);
  assert.equal(days[1].net_revenue_vnd,'25000');
  assert.equal(days[0].net_revenue_vnd,null);
  assert.equal(result.sales_revenue_vnd,'25000');
  assert.equal(result.costs_complete,true);
  assert.equal(result.cost_total_vnd,'0');
  assert.equal(result.revenue_after_costs_vnd,'25000');
  await assert.rejects(()=>asUser(db,identities.admin,()=>db.query('select dashboard_period_summary($1,$2)',['2025-01-01','2026-11-19'])),/INVALID_DASHBOARD_PERIOD/);
 }finally{await db.close();}
});

test('KH-02/KH-08 executive and operating dashboards show the same gross staff cost and the advance as an included detail',async()=>{
 const db=await database();try{
  const employee=(await db.query<{id:string}>("with d as (insert into departments(code,name) values('ADV-SX','Advance fixture') returning id) insert into employees(code,name,department_id) select 'ADV-EMP','Advance fixture employee',id from d returning id")).rows[0].id;
  const shift=(await db.query<{id:string}>("insert into attendance_shifts(employee_id,starts_at,ends_at,break_minutes,department_snapshot,status) values($1,'2026-11-18T00:00:00+07:00','2026-11-18T08:00:00+07:00',0,'SX','posted') returning id",[employee])).rows[0].id;
  await db.query('insert into attendance_pay_snapshots(shift_id,hourly_rate_vnd,default_daily_allowance_vnd) values($1,15000,0)',[shift]);
  await db.query("insert into attendance_allowances(shift_id,kind,amount_vnd,business_date,note) values($1,'advance',50000,'2026-11-18','fixture advance')",[shift]);
  const account=(await db.query<{id:string}>("insert into bank_accounts(code,name,kind) values('ADV-EVIDENCE','Advance evidence cash','cash') returning id")).rows[0].id;
  await db.query("insert into cash_ledger(account_id,occurred_on,direction,amount_vnd,note,attendance_shift_id) values($1,'2026-11-18','out',50000,'fixture linked advance',$2)",[account,shift]);
  const executive=(await asUser(db,identities.admin,()=>db.query<{summary:{costs:Record<string,string|null>}}>('select executive_finance_summary($1,$2) summary',['2026-11-18','2026-11-18']))).rows[0].summary;
  const operations=(await asUser(db,identities.admin,()=>db.query<{summary:{costs:Record<string,string|null>}}>('select dashboard_period_summary($1,$2) summary',['2026-11-18','2026-11-18']))).rows[0].summary;
  assert.equal(executive.costs.staff_vnd,'120000');assert.equal(executive.costs.advance_vnd,'50000');
  assert.equal(operations.costs.staff_vnd,executive.costs.staff_vnd);
  assert.equal(Number(executive.costs.staff_vnd),120000,'advance remains part of gross payroll and is not added twice');
  const evidence=(await asUser(db,identities.admin,()=>db.query<{evidence:{total_vnd:string;rows:{cash_ledger_id:string;cash_amount_vnd:string;base_vnd:string;remaining_vnd:string}[]}}>('select payroll_advance_evidence($1,$2) evidence',['2026-11-18','2026-11-18']))).rows[0].evidence;
  assert.equal(evidence.total_vnd,executive.costs.advance_vnd);
  assert.equal(evidence.rows[0].base_vnd,'120000');assert.equal(evidence.rows[0].remaining_vnd,'70000');assert.equal(evidence.rows[0].cash_amount_vnd,'50000');assert.ok(evidence.rows[0].cash_ledger_id);
 }finally{await db.close();}
});

test('executive staff cost includes monthly payroll allowance only for complete months',async()=>{
 const db=await database();try{
  const employee=(await db.query<{id:string}>("with d as (insert into departments(code,name) values('MONTH-SX','Monthly fixture') returning id) insert into employees(code,name,department_id) select 'MONTH-EMP','Monthly fixture employee',id from d returning id")).rows[0].id;
  const shift=(await db.query<{id:string}>("insert into attendance_shifts(employee_id,starts_at,ends_at,break_minutes,department_snapshot,status) values($1,'2026-11-18T00:00:00+07:00','2026-11-18T08:00:00+07:00',0,'SX','posted') returning id",[employee])).rows[0].id;
  await db.query('insert into attendance_pay_snapshots(shift_id,hourly_rate_vnd,default_daily_allowance_vnd) values($1,15000,0)',[shift]);
  await db.query("insert into employee_monthly_allowances(employee_id,month,amount_vnd,note) values($1,'2026-11-01',30000,'Synthetic monthly allowance')",[employee]);
  const unit=(await db.query<{id:string}>("insert into material_units(code,name,dimension) values('MONTH-UNIT','portion','count') returning id")).rows[0].id;
  const product=(await db.query<{id:string}>("insert into products(code,name,sale_unit) values('MONTH-PRODUCT','Monthly allowance fixture','portion') returning id")).rows[0].id;
  const warehouse=(await db.query<{id:string}>("insert into warehouses(code,name,kind) values('MONTH-WH','Monthly allowance fixture','ingredient') returning id")).rows[0].id;
  const recipe=(await db.query<{id:string}>("insert into recipes(code,name,kind) values('MONTH-RECIPE','Monthly allowance fixture','product') returning id")).rows[0].id;
  const version=(await db.query<{id:string}>("insert into recipe_versions(recipe_id,revision,effective_from,output_quantity,output_unit_id,status) values($1,1,'2026-11-01',1,$2,'published') returning id",[recipe,unit])).rows[0].id;
  const batch=(await db.query<{id:string}>("insert into production_batches(produced_on,warehouse_id,status) values('2026-11-19',$1,'posted') returning id",[warehouse])).rows[0].id;
  await db.query("insert into production_batch_lines(batch_id,product_id,recipe_version_id,main_quantity,extra_quantity,rejected_quantity) values($1,$2,$3,1,0,0)",[batch,product,version]);
  const full=(await asUser(db,identities.admin,()=>db.query<{summary:{costs:Record<string,string|null>}}>('select executive_finance_summary($1,$2) summary',['2026-11-01','2026-11-30']))).rows[0].summary;
  const partial=(await asUser(db,identities.admin,()=>db.query<{summary:{costs:Record<string,string|null>}}>('select executive_finance_summary($1,$2) summary',['2026-11-18','2026-11-18']))).rows[0].summary;
  assert.equal(full.costs.staff_vnd,'150000','a production day without an attendance shift does not erase recorded payroll elsewhere in the month');
  assert.equal(partial.costs.staff_vnd,null,'monthly allowance is not arbitrarily prorated into a partial month');
 }finally{await db.close();}
});

test('KH-07/KH-08 strategy finance history returns twelve monthly summaries and caps the current month at the reference date',async()=>{
 const db=await database();try{
  const history=(await asUser(db,identities.admin,()=>db.query<{result:{months:{start:string;end:string}[]}}>('select strategy_finance_history($1) result',['2026-12-05']))).rows[0].result;
  assert.equal(history.months.length,12);
  assert.equal(history.months[0].start,'2026-01-01');
  assert.equal(history.months.at(-1)?.start,'2026-12-01');
  assert.equal(history.months.at(-1)?.end,'2026-12-05');
 }finally{await db.close();}
});

test('KH-04/KH-08 waste-support evidence follows the exact selected date range',async()=>{
 const db=await database();try{
  const unit=(await db.query<{id:string}>("insert into material_units(code,name,dimension) values('WASTE-UNIT','phần','count') returning id")).rows[0].id;
  const product=(await db.query<{id:string}>("insert into products(code,name,sale_unit,published) values('WASTE-PRODUCT','Waste fixture product','phần',true) returning id")).rows[0].id;
  const warehouse=(await db.query<{id:string}>("insert into warehouses(code,name,kind) values('WASTE-WH','Waste fixture warehouse','ingredient') returning id")).rows[0].id;
  const recipe=(await db.query<{id:string}>("insert into recipes(code,name,kind) values('WASTE-RECIPE','Waste fixture recipe','product') returning id")).rows[0].id;
  const version=(await db.query<{id:string}>("insert into recipe_versions(recipe_id,revision,effective_from,output_quantity,output_unit_id,status) values($1,1,'2026-11-01',1,$2,'published') returning id",[recipe,unit])).rows[0].id;
  const priorBatch=(await db.query<{id:string}>("insert into production_batches(produced_on,warehouse_id,status) values('2026-11-17',$1,'posted') returning id",[warehouse])).rows[0].id;
  const selectedBatch=(await db.query<{id:string}>("insert into production_batches(produced_on,warehouse_id,status) values('2026-11-19',$1,'posted') returning id",[warehouse])).rows[0].id;
  const priorLine=(await db.query<{id:string}>("insert into production_batch_lines(batch_id,product_id,recipe_version_id,main_quantity,extra_quantity,rejected_quantity) values($1,$2,$3,1,0,0) returning id",[priorBatch,product,version])).rows[0].id;
  const selectedLine=(await db.query<{id:string}>("insert into production_batch_lines(batch_id,product_id,recipe_version_id,main_quantity,extra_quantity,rejected_quantity) values($1,$2,$3,1,0,0) returning id",[selectedBatch,product,version])).rows[0].id;
  await db.query("insert into production_waste(batch_line_id,quantity,reason) values($1,2,'outside selected period'),($2,5,'inside selected period')",[priorLine,selectedLine]);
  const evidence=(await asUser(db,identities.admin,()=>db.query<{evidence:{start:string;end:string;available:{production:boolean};production_waste:{product:string;unit:string;quantity:string}[];store_destroyed:unknown[]}}>('select dashboard_waste_support_evidence_range($1,$2) evidence',['2026-11-18','2026-11-19']))).rows[0].evidence;
  assert.equal(evidence.start,'2026-11-18');assert.equal(evidence.end,'2026-11-19');assert.equal(evidence.available.production,true);
  assert.equal(evidence.production_waste.length,1);assert.equal(evidence.production_waste[0].product,'Waste fixture product');assert.equal(evidence.production_waste[0].unit,'phần');assert.equal(Number(evidence.production_waste[0].quantity),5);
  assert.deepEqual(evidence.store_destroyed,[]);
 }finally{await db.close();}
});

test('KH-02/08 payroll_advance_evidence merges standalone advances with shift advances and masks cash details without cash:view',async()=>{
 const db=await database();try{
  const dept=(await db.query<{id:string}>("insert into departments(code,name) values('EVID-SX','Evidence dept') returning id")).rows[0].id;
  const employee=(await db.query<{id:string}>("insert into employees(code,name,department_id) values('EVID-NV','Evidence employee',$1) returning id",[dept])).rows[0].id;
  const account=(await db.query<{id:string}>("insert into bank_accounts(code,name,kind) values('EVID-CASH','Evidence cash','cash') returning id")).rows[0].id;
  const advance=(await db.query<{id:string}>("insert into payroll_advances(employee_id,payroll_month,advanced_on,amount_vnd,account_id,note,status) values($1,'2026-12-01','2026-12-02',250000,$2,'Ứng lương giữa kỳ','posted') returning id",[employee,account])).rows[0].id;
  await db.query("insert into cash_ledger(account_id,occurred_on,direction,amount_vnd,note,payroll_advance_id) values($1,'2026-12-02','out',250000,'Ứng lương · Evidence employee',$2)",[account,advance]);
  const summary=(await asUser(db,identities.admin,()=>db.query<{summary:{costs:Record<string,string|null>}}>('select executive_finance_summary($1,$2) summary',['2026-12-01','2026-12-05']))).rows[0].summary;
  assert.equal(summary.costs.advance_vnd,'250000');
  assert.equal(summary.costs.staff_vnd,'0','a cash advance alone does not establish earned wages');
  const evidence=(await asUser(db,identities.admin,()=>db.query<{e:{total_vnd:string;cash_visible:boolean;rows:{source:string;base_vnd:string|null;remaining_vnd:string|null;advance_vnd:string;cash_ledger_id:string|null}[]}}>('select payroll_advance_evidence($1,$2) e',['2026-12-01','2026-12-05']))).rows[0].e;
  assert.equal(evidence.total_vnd,'250000');
  assert.equal(evidence.cash_visible,true);
  assert.equal(evidence.rows[0].source,'payroll');
  assert.equal(evidence.rows[0].base_vnd,null);
  assert.equal(evidence.rows[0].remaining_vnd,null);
  assert.equal(evidence.rows[0].advance_vnd,'250000');
  assert.ok(evidence.rows[0].cash_ledger_id);
  await db.query("insert into user_permissions(user_id,module,action,allowed) values($1,'payroll','view',true),($1,'attendance','view',true)",[identities.a]);
  const masked=(await asUser(db,identities.a,()=>db.query<{e:{cash_visible:boolean;rows:{cash_ledger_id:string|null}[]}}>('select payroll_advance_evidence($1,$2) e',['2026-12-01','2026-12-05']))).rows[0].e;
  assert.equal(masked.cash_visible,false);
  assert.equal(masked.rows[0].cash_ledger_id,null);
 }finally{await db.close();}
});
