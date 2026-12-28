import {employeeTimesheet,type PayrollShift} from '../features/entry/payroll-timesheet';
import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import type {PGlite} from '@electric-sql/pglite';
import {database,asUser,identities} from './database-fixture';
import {extractDraftEntry,buildEntrySourceImport} from '../lib/deploy/draft-entry-source';
import {buildEntryUpdate} from '../lib/deploy/entry-update';
import {normalizeNumericInput} from '../lib/number-input';
let db:PGlite;const employee=randomUUID(),store=randomUUID(),product=randomUUID(),account=randomUUID();
type R=Record<string,unknown>;const submit=(action:string,date:string,input:R,previous:string|null=null,key=randomUUID(),user=identities.admin)=>asUser(db,user,async()=>(await db.query<{r:R}>('select public.submit_entry($1,$2,$3,$4,$5) r',[action,date,{note:'Synthetic evidence only',...input},previous,key])).rows[0].r);
const workspace=(module:string,date='2026-11-18',user=identities.admin)=>asUser(db,user,async()=>(await db.query<{r:{rows:R[];options:Record<string,R[]>;payroll_version?:string;advances?:R[];history:R[];sources:R[]}}>('select public.entry_workspace($1,$2) r',[module,date])).rows[0].r);
before(async()=>{db=await database();await db.exec("insert into departments(code,name) values('SX','Synthetic production');");await db.query("insert into employees(id,code,name,department_id) select $1,'EN-NV','Synthetic staff',id from departments where code='SX'",[employee]);await db.query("insert into employee_pay_rates(employee_id,hourly_vnd,effective_from) values($1,15000,'2020-01-01')",[employee]);await db.query("insert into stores(id,code,name) values($1,'EN-ST','Synthetic store')",[store]);await db.query("insert into products(id,code,name,sale_unit) values($1,'EN-P','Synthetic meal','portion')",[product]);await db.query("insert into product_prices(product_id,price_vnd,effective_from,evidence) values($1,15000,'2020-01-01','Synthetic price evidence')",[product]);await db.query("insert into store_discount_policies(store_id,effective_from,common_rate,enabled,note,evidence) values($1,'2020-01-01',0.15,true,'Synthetic','Synthetic evidence') returning id",[store]).then(async x=>{await db.query('insert into store_discount_policy_items(policy_id,product_id,eligible) values($1,$2,true)',[(x.rows[0] as {id:string}).id,product]);});await db.query("insert into bank_accounts(id,code,name,kind) values($1,'EN-C','Synthetic cash','cash')",[account]);await submit('cash','2026-11-01',{account_id:account,category:'opening',amount:'0'});});
after(async()=>{await db?.close();});
test('KH-05 sale100/80/10/10 prices on server creates debt; receipt reduces debt and adds cash once',async()=>{
 const sale=await submit('sale','2026-11-18',{store_id:store,lines:[{product_id:product,delivered:'100',sold:'80',returned:'10',store_borne:'10',price_vnd:'1'}]});assert.equal(sale.amount_vnd,'1147500');
 const debts=await workspace('receivables');const debt=debts.rows.find(r=>r.amount_vnd==='1147500')!;assert.ok(debt);const key=randomUUID();const input={store_id:store,account_id:account,amount:'500000',allocations:[{receivable_id:debt.id,amount_vnd:'500000'}]};await submit('receipt','2026-11-18',input,null,key);await submit('receipt','2026-11-18',input,null,key);
 assert.equal((await workspace('receivables')).rows.find(r=>r.id===debt.id)?.balance_vnd,'647500');assert.equal((await workspace('cash')).options.balances[0].balance_vnd,'500000');
 await submit('sale','2026-11-18',{store_id:store,lines:[{product_id:product,delivered:'100',sold:'80',returned:'10',store_borne:'10'}]},sale.journal_id as string);assert.equal((await workspace('cash')).options.balances[0].balance_vnd,'0');
 assert.equal((await workspace('sales')).rows.length,1);
});
test('KH-05 manual receivables retain and display their entered description',async()=>{
 await assert.rejects(submit('debt','2026-11-18',{store_id:store,amount:'42000',due_on:'',note:'  '}),/INVALID_DEBT_NOTE/);
 const saved=await submit('debt','2026-11-18',{store_id:store,amount:'42000',due_on:'',note:'Thu tiền hàng giao bổ sung'});
 const row=(await workspace('receivables')).rows.find(item=>item.id===saved.id);
 assert.equal(row?.note,'Thu tiền hàng giao bổ sung');
});
test('KH-04/05 receivable description identifies linked returned order and return date',async()=>{
 const debt=await submit('debt','2026-11-18',{store_id:store,amount:'42000',due_on:'',note:'Công nợ kiểm tra trả hàng'});
 const order=randomUUID(),delivery=randomUUID(),deliveryItem=randomUUID(),support=randomUUID(),supportLine=randomUUID();
 await db.query("insert into customer_orders(id,store_id,customer_id,delivery_date,shift,status) values($1,$2,$3,'2026-11-18','AM','fulfilled')",[order,store,identities.a]);
 await db.query("insert into deliveries(id,order_id,store_id,delivery_date,status) values($1,$2,$3,'2026-11-18','posted')",[delivery,order,store]);
 await db.query('insert into delivery_items(id,delivery_id,product_id,quantity) values($1,$2,$3,1)',[deliveryItem,delivery,product]);
 await db.query("insert into order_return_supports(id,delivery_id,returned_on,reason,status,disposition) values($1,$2,'2026-11-17','Hàng trả kiểm tra','posted','returned')",[support,delivery]);
 await db.query('insert into order_return_support_lines(id,support_id,delivery_item_id,quantity,support_unit_price_vnd,support_amount_vnd) values($1,$2,$3,1,12000,12000)',[supportLine,support,deliveryItem]);
 await db.query('insert into order_return_credit_applications(support_line_id,receivable_id,amount_vnd) values($1,$2,12000)',[supportLine,debt.id]);
 const row=(await workspace('receivables')).rows.find(item=>item.id===debt.id);
 assert.match(String(row?.note),new RegExp(`Trả hàng · Đơn ${order.slice(0,8).toUpperCase()} · ngày 2026-11-17`));
});
test('KH-02/09 overnight8hours, correction replaces shift; daily/month allowances counted once, payroll posts without paying twice',async()=>{
 const a={employee_id:employee,starts_at:'2026-11-17T23:00:00+07:00',ends_at:'2026-11-18T07:00:00+07:00',break_minutes:'0',daily:'10000',support:'5000',advance:'0',deduction:'0'};
 const original=await submit('attendance','2026-11-17',a);assert.equal(original.hours,'8.0000000000000000');
 await submit('attendance','2026-11-17',{...a,ends_at:'2026-11-18T08:00:00+07:00'},original.journal_id as string);
 assert.equal((await workspace('attendance','2026-11-17')).rows.length,1);
 await db.query("insert into employee_monthly_allowances(employee_id,month,amount_vnd,note) values($1,'2026-11-01',30000,'Synthetic monthly evidence')",[employee]);
 const preview=await workspace('payroll');assert.equal(Number(preview.rows[0].hours),9);assert.equal(preview.rows[0].base_vnd,'135000');const sheet=employeeTimesheet((preview as unknown as {shifts:PayrollShift[]}).shifts,String(preview.rows[0].employee_id),'2026-11','2026-11-30');assert.equal(sheet.pay.toFixed(0),preview.rows[0].base_vnd);assert.equal(Number(sheet.hours),9);assert.equal(preview.rows[0].allowance_vnd,'45000');assert.equal(preview.rows[0].payable_vnd,'180000');
 const before=(await workspace('cash')).rows.length;await submit('payroll','2026-11-18',{expected:preview.payroll_version});assert.equal((await workspace('cash')).rows.length,before);
 const posted=(await workspace('payroll')).options.posted[0];await submit('wage_payment','2026-11-18',{payroll_line_id:posted.id,account_id:account});await assert.rejects(submit('wage_payment','2026-11-18',{payroll_line_id:posted.id,account_id:account}),/unique|duplicate/i);
 await assert.rejects(submit('attendance','2026-11-17',a),/PAYROLL_MONTH_POSTED/);
});
test('KH-02 advance paid from attendance is recorded once in cash and deducted from remaining payroll; corrections reverse the old movement',async()=>{
 const shift=await submit('attendance','2026-10-18',{employee_id:employee,starts_at:'2026-10-18T00:00:00+07:00',ends_at:'2026-10-18T08:00:00+07:00',break_minutes:'0',department:'SX',daily:'0',support:'0',advance:'50000',account_id:account,deduction:'0'});
 let cash=await workspace('cash','2026-10-18');assert.equal(cash.rows.filter(r=>String(r.note).includes('Ứng lương')).length,1);assert.equal(cash.rows.find(r=>String(r.note).includes('Ứng lương'))?.amount_vnd,'50000');
 let payroll=await workspace('payroll','2026-10-18');assert.equal(payroll.rows[0].advance_vnd,'50000');assert.equal(payroll.rows[0].payable_vnd,'70000');
 const revised=await submit('attendance','2026-10-18',{employee_id:employee,starts_at:'2026-10-18T00:00:00+07:00',ends_at:'2026-10-18T08:00:00+07:00',break_minutes:'0',department:'SX',daily:'0',support:'0',advance:'60000',account_id:account,deduction:'0'},String(shift.journal_id));
 cash=await workspace('cash','2026-10-18');assert.equal(cash.rows.filter(r=>String(r.note).includes('Ứng lương')).length,1);assert.equal(cash.rows.find(r=>String(r.note).includes('Ứng lương'))?.amount_vnd,'60000');
 payroll=await workspace('payroll','2026-10-18');assert.equal(payroll.rows[0].advance_vnd,'60000');assert.equal(payroll.rows[0].payable_vnd,'60000');
 const movements=(await db.query<{direction:string;amount_vnd:string;effective:boolean}>('select direction,amount_vnd::text,effective from cash_ledger where attendance_shift_id is not null or reverses_id in (select id from cash_ledger where attendance_shift_id is not null) order by created_at, direction')).rows;assert.deepEqual(movements.map(m=>[m.direction,m.amount_vnd,m.effective]),[['out','50000',false],['in','50000',false],['out','60000',true]]);
 await asUser(db,identities.admin,()=>db.query('select public.delete_entry($1,$2)',[revised.journal_id,randomUUID()]));
 assert.equal((await db.query<{n:string}>('select coalesce(sum(amount_vnd),0)::text n from cash_ledger where attendance_shift_id is not null and effective and direction=\'out\'')).rows[0].n,'0');
});
test('KH-05 loan and payable settlements link cash, prevent principal/debt overpayment and keep interest manual',async()=>{
 const loan=await submit('loan','2026-11-18',{name:'Synthetic loan',lender:'Synthetic lender',amount:'1000000',receive_cash:false});assert.equal((await workspace('loans')).rows[0].balance_vnd,'1000000');
 await submit('loan_payment','2026-11-18',{loan_id:loan.id,account_id:account,principal:'200000',interest:'1234'});assert.equal((await workspace('loans')).rows[0].balance_vnd,'800000');await assert.rejects(submit('loan_payment','2026-11-18',{loan_id:loan.id,account_id:account,principal:'900000',interest:'0'}),/OVERPAYMENT/);
 const payable=await submit('payable','2026-11-18',{code:'Synthetic-payable',partner:'Synthetic supplier',amount:'100000',due_on:'2026-11-20'});await submit('payable_payment','2026-11-18',{payable_id:payable.id,account_id:account,amount:'30000'});assert.equal((await workspace('receivables')).rows.find(r=>r.id===payable.id)?.balance_vnd,'70000');await assert.rejects(submit('payable_payment','2026-11-18',{payable_id:payable.id,account_id:account,amount:'80000'}),/OVERPAYMENT/);
});
test('cash workspace links manual cash entries for audited edit and delete',async()=>{
 const date='2026-11-22';
 const first=await submit('cash',date,{account_id:account,category:'capital',amount:'5000'});
 let rows=await workspace('cash',date);let row=rows.rows.find(item=>item.id===first.id);
 assert.equal(row?.journal_id,first.journal_id);
 const revised=await submit('cash',date,{account_id:account,category:'capital',amount:'7000'},String(first.journal_id));
 rows=await workspace('cash',date);row=rows.rows.find(item=>item.id===revised.id);
 assert.equal(row?.amount_vnd,'7000');assert.equal(row?.journal_id,revised.journal_id);assert.equal(rows.rows.some(item=>item.id===first.id),false);
 await asUser(db,identities.admin,()=>db.query('select public.delete_entry($1,$2)',[revised.journal_id,randomUUID()]));
 rows=await workspace('cash',date);assert.equal(rows.rows.some(item=>item.id===revised.id),false);
});
test('KH-06/09 target revisions require prior ID; live permissions and closed periods protect linked writes',async()=>{
 const initial=await submit('target','2026-12-01',{metric:'foodCost',value:'32.2'});await assert.rejects(submit('target','2026-12-01',{metric:'foodCost',value:'30'}),/VERSION_CONFLICT/);await submit('target','2026-12-01',{metric:'foodCost',value:'30'},initial.journal_id as string);assert.equal((await workspace('targets','2026-12-01')).rows[0].denominator,'net_revenue');
 await assert.rejects(workspace('payroll','2026-11-18',identities.a),/FORBIDDEN/);await assert.rejects(submit('cash','2026-11-18',{account_id:account,category:'capital',amount:'100'},null,randomUUID(),identities.a),/FORBIDDEN/);
 await db.exec("insert into accounting_periods(starts_on,ends_on,status) values('2027-01-01','2027-01-31','closed')");await assert.rejects(submit('expense','2027-01-05',{account_id:account,category:'fixed',amount:'100'}),/PERIOD_CLOSED/);
});
test('KH-06 built-in target labels can be edited without changing the metric used by Dashboard',async()=>{
 const initial=await submit('target','2026-12-01',{metric:'profit',value:'3200'});
 await submit('target','2026-12-01',{metric:'profit',value:'3100',display_name:'Monthly profit goal'},initial.journal_id as string);
 const rows=await workspace('targets','2026-12-01');assert.equal(rows.rows.find(row=>row.metric==='profit')?.display_name,'Monthly profit goal');assert.equal(rows.rows.find(row=>row.metric==='profit')?.value,'3100.000000');
 const dashboard=await asUser(db,identities.admin,()=>db.query<{snapshot:{targets:Record<string,string>;target_names:Record<string,string>}}>("select public.dashboard_summary('2026-12-01') snapshot"));assert.equal(dashboard.rows[0].snapshot.targets.profit,'3100.000000');assert.equal(dashboard.rows[0].snapshot.target_names.profit,'Monthly profit goal');
});
test('KH-06 custom named target saves values above 100, revisions keep history and replay is idempotent',async()=>{
 const save=(p_name:string,p_value:string,p_previous:string|null=null,p_key=randomUUID())=>asUser(db,identities.admin,async()=>(await db.query<{r:R}>("select public.save_custom_target('2026-12-01',$1,$2,'Synthetic custom target',$3,$4) r",[p_name,p_value,p_previous,p_key])).rows[0].r);
 const first=await save('Điện nước','250');assert.ok(first.journal_id);
 const rows=await workspace('targets','2026-12-01');assert.ok(rows.rows.some(row=>row.metric==='custom:Điện nước'&&row.value==='250.000000'));
 await assert.rejects(save('Điện nước','275'),/VERSION_CONFLICT/);
 const revised=await save('Điện nước','275',String(first.journal_id));assert.ok(revised.journal_id);
 assert.equal((await workspace('targets','2026-12-01')).rows.find(row=>row.metric==='custom:Điện nước')?.value,'275.000000');
 const current=(await workspace('targets','2026-12-01')).rows.find(row=>row.metric==='custom:Điện nước')!;
 const renamed=await save('Chi phí tiện ích','280',String(current.journal_id));assert.ok(renamed.journal_id);
 assert.equal((await workspace('targets','2026-12-01')).rows.find(row=>row.metric==='custom:Chi phí tiện ích')?.value,'280.000000');
 await asUser(db,identities.admin,()=>db.query('select public.delete_entry($1,$2)',[renamed.journal_id,randomUUID()]));
 const recreated=await save('Chi phí tiện ích','290');assert.ok(recreated.journal_id);
 assert.equal((await workspace('targets','2026-12-01')).rows.find(row=>row.metric==='custom:Chi phí tiện ích')?.value,'290.000000');
 const key=randomUUID();const once=await save('Chi phí khác','12.5',null,key);const replay=await save('Chi phí khác','12.5',null,key);assert.deepEqual(replay,once);
});
test('KH-06 custom target formula is allowlisted, audited and returned to the Dashboard',async()=>{
 const formula={version:1,source_a:'maintenance_vnd',operator:'add',source_b:'depreciation_vnd',denominator:'sales_revenue_vnd',multiplier:'100'};
 const save=(p_formula:unknown)=>asUser(db,identities.admin,async()=>(await db.query<{r:R}>("select public.save_custom_target('2026-12-01','Tỷ lệ thiết bị','3','Custom formula',$1,$2,$3) r",[null,randomUUID(),p_formula])).rows[0].r);
 const result=await save(formula);assert.ok(result.journal_id);
 const stored=await asUser(db,identities.admin,()=>db.query<{formulas:Record<string,unknown>}>("select public.operations_target_formulas('2026-12-07') formulas"));
 assert.deepEqual(stored.rows[0].formulas['custom:Tỷ lệ thiết bị'],formula);
 const journal=await db.query<{formula:unknown}>("select input->'formula_config' formula from entry_journal where id=$1",[result.journal_id]);assert.deepEqual(journal.rows[0].formula,formula);
 await assert.rejects(save({...formula,source_a:'unapproved_sql'}),/INVALID_TARGET_FORMULA/);
});
test('Vietnamese numeric input strips thousands separators and preserves decimal values',()=>{
 assert.equal(normalizeNumericInput('10.000.000'),'10000000');
 assert.equal(normalizeNumericInput('32,2'),'32.2');
 assert.equal(normalizeNumericInput('1.234,56'),'1234.56');
 assert.equal(normalizeNumericInput('1.25'),'1.25');
});
test('source literals parsed without executing code; private import replay does not create operational money',async()=>{
 const html=`<script>globalThis.__EXECUTED=true; const materials=[{id:'SYN',stock:null,stockRaw:'#N/A'}];const stores=[];const dishes=[];const employees=[];const v9DefaultPlans={targets:{foodCost:32.2},months:[{month:'2026-11',revenue:null}]};const v9InitialLoans=[{id:'SYN-L',lender:'Synthetic lender',principal:100,date:'2026-11-01'}];const v9LegacyCash=[{date:'01/10/2026',amount:123,group:'?'}];const v9CashCats=[];const V14_NEW_TARGETS={returnRate:null};</script>`;
 const source=extractDraftEntry(html),archive=buildEntrySourceImport(source);assert.equal((globalThis as R).__EXECUTED,undefined);const count=(await db.query('select count(*) n from cash_ledger')).rows;await db.exec(archive.sql);await db.exec(archive.sql);assert.deepEqual((await db.query('select count(*) n from cash_ledger')).rows,count);assert.deepEqual((await workspace('cash')).sources,[]);assert.deepEqual((await workspace('payroll')).sources,[]);assert.equal((await db.query<{n:number}>('select count(*) n from private.entry_source_rows')).rows[0].n,archive.rows.length);
 await assert.rejects(asUser(db,identities.a,()=>db.query('select * from private.entry_source_rows')),/permission denied/);
 assert.throws(()=>extractDraftEntry(html.replace('const materials=[','const materials=execute([')),/Incomplete|Executable/);
});
test('032 guarded forward patch installs after031, preserves business data, rejects replay',async()=>{
 const old=await database('202611180031_plan_requirement_preview.sql');try{const migration=await fs.readFile('../supabase/migrations/202611180032_connected_entry.sql','utf8'),patch=buildEntryUpdate(migration);await old.exec(patch);await assert.rejects(old.exec(patch),/PATCH_032_ALREADY_PRESENT/);}finally{await old.close();}
});
test('KH-10 attendance-only source and history never reveal wages or allowances',async()=>{
 await db.query("insert into user_permissions(user_id,module,action,allowed) values($1,'attendance','view',true)",[identities.a]);
 await db.query("insert into private.entry_source_rows(source_hash,source_key,module,payload) values('synthetic-private','employee:1','attendance',$1)",[{id:'SYN-PRIVATE',name:'Synthetic hidden wage',hourly:999999,allowance:888888,phone:'private-phone'}]);
 const response=await workspace('attendance','2026-11-17',identities.a);const json=JSON.stringify(response);assert.ok(!json.includes('999999')&&!json.includes('888888')&&!json.includes('private-phone'));assert.ok(response.history.every(h=>!('daily' in(h.input as R))));
 await db.query("delete from user_permissions where user_id=$1 and module='attendance'",[identities.a]);
});


test('KH-02/05/08/09 standalone payroll advances post cash expense, leave earned staff cost unchanged, deduct payroll payable, and reverse cleanly',async()=>{
 const adv=await submit('payroll_advance','2026-12-03',{employee_id:employee,payroll_month:'2026-12-01',account_id:account,amount:'500000',note:'Ứng lương đầu tháng 12'});
 const cashAfterCreate=await workspace('cash','2026-12-03');
 assert.ok(cashAfterCreate.rows.some(r=>r.direction==='out'&&r.amount_vnd==='500000'&&String(r.note).includes('Ứng lương · Synthetic staff')));
 let payroll=await workspace('payroll','2026-12-01');
 const rowBeforeShift=payroll.rows.find(r=>r.employee_id===employee);
 assert.equal(rowBeforeShift?.advance_vnd,'500000');
 assert.equal(rowBeforeShift?.payable_vnd,'-500000');
 assert.equal(payroll.advances?.length,1);

 const earlyExec=(await asUser(db,identities.admin,()=>db.query<{s:{costs:Record<string,string|null>}}>("select executive_finance_summary('2026-12-01','2026-12-05') s"))).rows[0].s;
 const earlyOps=(await asUser(db,identities.admin,()=>db.query<{s:{costs:Record<string,string|null>}}>("select dashboard_period_summary('2026-12-01','2026-12-05') s"))).rows[0].s;
 assert.equal(earlyExec.costs.advance_vnd,'500000');
 assert.equal(earlyExec.costs.staff_vnd,'0');
 assert.equal(earlyOps.costs.advance_vnd,'500000');
 assert.equal(earlyOps.costs.staff_vnd,'0');

 // Record 8h shift (120.000 đ < 500.000 đ): staff cost follows 120.000 earned, independently of cash advanced
 await submit('attendance','2026-12-04',{employee_id:employee,department:'SX',starts_at:'2026-12-04T08:00:00+07:00',ends_at:'2026-12-04T16:00:00+07:00',break_minutes:'0',daily:'0',support:'0',advance:'0',deduction:'0'});
 payroll=await workspace('payroll','2026-12-01');
 assert.equal(payroll.rows.find(r=>r.employee_id===employee)?.payable_vnd,'-380000');
 const afterShiftExec=(await asUser(db,identities.admin,()=>db.query<{s:{costs:Record<string,string|null>}}>("select executive_finance_summary('2026-12-01','2026-12-05') s"))).rows[0].s;
 assert.equal(afterShiftExec.costs.staff_vnd,'120000');

 // Revise advance down to 100.000 đ: cash-out updates to 100.000 đ, payable becomes 20.000 đ, staff cost stays at earned 120.000 đ
 const edited=await submit('payroll_advance','2026-12-05',{employee_id:employee,payroll_month:'2026-12-01',account_id:account,amount:'100000',note:'Điều chỉnh mức ứng tháng 12'},String(adv.journal_id));
 payroll=await workspace('payroll','2026-12-01');
 assert.equal(payroll.rows.find(r=>r.employee_id===employee)?.advance_vnd,'100000');
 assert.equal(payroll.rows.find(r=>r.employee_id===employee)?.payable_vnd,'20000');
 const revisedExec=(await asUser(db,identities.admin,()=>db.query<{s:{costs:Record<string,string|null>}}>("select executive_finance_summary('2026-12-01','2026-12-05') s"))).rows[0].s;
 const revisedOps=(await asUser(db,identities.admin,()=>db.query<{s:{costs:Record<string,string|null>}}>("select dashboard_period_summary('2026-12-01','2026-12-05') s"))).rows[0].s;
 assert.equal(revisedExec.costs.advance_vnd,'100000');
 assert.equal(revisedExec.costs.staff_vnd,'120000');
 assert.equal(revisedOps.costs.advance_vnd,'100000');
 assert.equal(revisedOps.costs.staff_vnd,'120000');

 // Delete standalone advance reverses cash_ledger movement cleanly
 await asUser(db,identities.admin,()=>db.query('select public.delete_entry($1,$2)',[edited.journal_id,randomUUID()]));
 payroll=await workspace('payroll','2026-12-01');
 assert.equal(payroll.rows.find(r=>r.employee_id===employee)?.advance_vnd,'0');
 assert.equal(payroll.rows.find(r=>r.employee_id===employee)?.payable_vnd,'120000');
 const remainingCashOut=(await db.query<{n:string}>("select coalesce(sum(amount_vnd),0)::text n from cash_ledger where payroll_advance_id is not null and effective and direction='out'")).rows[0].n;
 assert.equal(remainingCashOut,'0');
});
