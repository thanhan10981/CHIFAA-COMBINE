import test,{before,after} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import type {PGlite} from '@electric-sql/pglite';
import {asUser,database,identities} from './database-fixture';
import {applyWagePayments,defaultPayrollWeek,payrollWeeks} from '../features/entry/payroll-week';
import {summarizePayrollByEmployee} from '../features/entry/payroll-summary';
// KH-02: wages already paid lower what is owed, and one employee can be settled week by week.
type Json=Record<string,any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let db:PGlite,employee:string,account:string;
const today='2026-12-31';
const one=async(sql:string,args:unknown[]=[])=>(await db.query<Json>(sql,args)).rows[0];
const call=async(name:string,args:unknown[],user=identities.admin)=>(await asUser(db,user,()=>db.query<Json>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args))).rows[0].r;
const submit=(action:string,day:string,input:Json,key:string=randomUUID(),user=identities.admin)=>call('submit_entry',[action,day,{note:'Phiếu thử',...input},null,key],user);
const shift=(day:string)=>submit('attendance',day,{employee_id:employee,starts_at:`${day}T07:00:00+07:00`,ends_at:`${day}T14:00:00+07:00`,break_minutes:'0',daily:'0',support:'0',advance:'0',deduction:'0'});
const week=(end:string,amount:string,day=end,month=end.slice(0,7),key?:string)=>submit('payroll_advance',day,{employee_id:employee,account_id:account,amount,payroll_month:`${month}-01`,week_end:end,note:`Lương tuần đến ${end}`},key);
const view=async(month:string)=>{const data=await call('entry_workspace',['payroll',`${month}-01`]),rows=applyWagePayments(data.rows,data.payments,data.advances),row=summarizePayrollByEmployee(rows).find(item=>item.employee_id===employee)!;return {data,row,weeks:payrollWeeks(row,data.shifts,month,today).map(item=>[item.end,item.earned.toFixed(0),item.due.toFixed(0)])};};
const staff=async()=>(await call('executive_finance_summary',['2026-12-01','2026-12-31'])).staff_vnd;
before(async()=>{db=await database();
 const department=(await one("insert into departments(code,name,hourly_rate_vnd) values('TU','Tổ thử',25000) returning id")).id;
 employee=(await one("insert into employees(code,name,department_id) values('TU1','Người thử',$1) returning id",[department])).id;
 account=(await one("insert into bank_accounts(code,name,kind) values('TM-T','Tiền mặt thử','cash') returning id")).id;
 for(const day of ['2026-11-30','2026-12-01','2026-12-02','2026-12-07','2026-12-08','2026-12-28','2026-12-29'])await shift(day);
});
after(async()=>{await db?.close();});

test('a week is settled once, lowers the balance and adds no staff cost',async()=>{
 const cost=await staff(),key=randomUUID();
 assert.deepEqual((await view('2026-12')).weeks,[['2026-12-06','350000','350000'],['2026-12-13','350000','700000'],['2026-12-20','0','700000'],['2026-12-27','0','700000'],['2026-12-31','350000','1050000']]);
 const first=await week('2026-12-06','350000','2026-12-05','2026-12',key);assert.deepEqual(await week('2026-12-06','350000','2026-12-05','2026-12',key),first);
 await assert.rejects(()=>week('2026-12-06','1'),/WEEKLY_PAY_EXCEEDS_DUE/);await assert.rejects(()=>week('2026-12-13','350001'),/WEEKLY_PAY_EXCEEDS_DUE/);
 const {row,weeks,data}=await view('2026-12');assert.deepEqual([row.advance_vnd,row.paid_vnd,row.payable_vnd],['0','350000','700000']);assert.deepEqual(weeks.map(item=>item[2]),['0','350000','350000','350000','700000']);
 assert.equal(data.advances[0].week_end,'2026-12-06');assert.match((await one('select note from cash_ledger where payroll_advance_id is not null')).note,/^Trả lương tuần · Người thử/);
 assert.equal(await staff(),cost);
});

test('an ordinary advance is taken off the next weekly payment',async()=>{
 await submit('payroll_advance','2026-12-10',{employee_id:employee,account_id:account,amount:'100000',payroll_month:'2026-12-01'});
 const {row,weeks}=await view('2026-12');assert.deepEqual([row.advance_vnd,row.paid_vnd],['100000','350000']);assert.equal(weeks[1][2],'250000');await week('2026-12-13','250000','2026-12-12');assert.equal((await view('2026-12')).weeks[1][2],'0');
});

test('the last days of a month can be paid in the next month, and deleting restores them',async()=>{
 const paid=await week('2026-11-30','175000','2026-12-04');assert.equal((await view('2026-11')).row.payable_vnd,'0');
 await assert.rejects(()=>submit('payroll_advance','2026-12-04',{employee_id:employee,account_id:account,amount:'1000',payroll_month:'2026-11-01'}),/INVALID_ENTRY/);
 await assert.rejects(()=>week('2026-11-30','1000','2026-12-04','2026-12'),/INVALID_ENTRY/);
 await call('delete_entry',[paid.journal_id,randomUUID()]);assert.equal((await view('2026-11')).row.payable_vnd,'175000');
});

test('paying the posted line brings the payroll table to zero; undoing it restores the balance',async()=>{
 const before=await view('2026-12');await submit('payroll','2026-12-31',{expected:before.data.payroll_version});
 await assert.rejects(()=>week('2026-12-31','350000'),/PAYROLL_MONTH_POSTED/);
 const line=(await view('2026-12')).data.options.posted.find((item:Json)=>item.employee_id===employee),paid=await submit('wage_payment','2026-12-31',{payroll_line_id:line.id,account_id:account});
 const done=await view('2026-12');assert.deepEqual([done.row.paid_vnd,done.row.payable_vnd],['950000','0']);assert.ok(done.weeks.every(item=>item[2]==='0'));assert.equal(done.data.payroll_version,before.data.payroll_version);
 // A November week removed now must not reopen December.
 const november=await week('2026-11-30','175000','2026-12-04');await call('delete_entry',[november.journal_id,randomUUID()]);assert.equal((await one("select status from payroll_periods where starts_on='2026-12-01'")).status,'posted');
 await call('delete_entry',[paid.journal_id,randomUUID()]);assert.equal((await view('2026-12')).row.payable_vnd,'350000');
});

test('payments are spread over departments and the week of today is chosen first',()=>{
 const rows=applyWagePayments([{employee_id:'a',department:'SX',advance_vnd:'50',payable_vnd:'100'},{employee_id:'a',department:'VP',advance_vnd:'0',payable_vnd:'40'},{employee_id:'b',advance_vnd:'0',payable_vnd:'9'}],[{employee_id:'a',paid_on:today,amount_vnd:'140'}],[{employee_id:'a',amount_vnd:'30',week_end:today},{employee_id:'a',amount_vnd:'20'}]);
 assert.deepEqual(rows.map(row=>[row.advance_vnd,row.paid_vnd,row.payable_vnd]),[['20','130','0'],['0','40','0'],['0','0','9']]);
 const [person]=summarizePayrollByEmployee([{employee_id:'a'}]);assert.equal(defaultPayrollWeek(payrollWeeks(person,[],'2026-12','2026-12-16'),'2026-12-16'),'2026-12-20');
});
