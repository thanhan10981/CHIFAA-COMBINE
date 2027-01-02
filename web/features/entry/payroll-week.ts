import Decimal from 'decimal.js';
import type {PayrollSummaryRow} from './payroll-summary';
import {employeeTimesheet,type PayrollShift} from './payroll-timesheet';

type Row=Record<string,unknown>;
export type WagePayment={employee_id:string;paid_on:string;amount_vnd:string};
export type PayrollWeek={start:string;end:string;days:{date:string;weekday:string;hours:Decimal;earned:Decimal}[];earned:Decimal;due:Decimal};
const zero=()=>new Decimal(0);
const total=(items:{employee_id:string;amount_vnd:string}[],employee:string)=>items.filter(item=>item.employee_id===employee).reduce((sum,item)=>sum.plus(item.amount_vnd),zero());

/** Adds paid_vnd to payroll rows and lowers payable_vnd by it. Weekly payments move from "advance" to "paid". */
export function applyWagePayments(rows:Row[],payments:WagePayment[],advances:{employee_id:string;amount_vnd:string;week_end?:string|null}[]):Row[]{
 const weekly=new Map<string,Decimal>(),wages=new Map<string,Decimal>(),last=new Map<string,number>();
 rows.forEach((row,index)=>{const id=String(row.employee_id);last.set(id,index);if(!weekly.has(id)){weekly.set(id,total(advances.filter(item=>item.week_end),id));wages.set(id,total(payments,id));}});
 return rows.map((row,index)=>{
  const id=String(row.employee_id),advance=new Decimal(String(row.advance_vnd??0)),payable=new Decimal(String(row.payable_vnd??0));
  const moved=Decimal.min(advance,weekly.get(id)!),left=wages.get(id)!,paid=last.get(id)===index?left:Decimal.min(Decimal.max(payable,0),left);
  weekly.set(id,weekly.get(id)!.minus(moved));wages.set(id,left.minus(paid));
  return {...row,advance_vnd:advance.minus(moved).toFixed(0),paid_vnd:moved.plus(paid).toFixed(0),payable_vnd:payable.minus(paid).toFixed(0)};
 });
}

/** Monday to Sunday weeks inside one payroll month. `due` is everything earned up to the week's end and not yet received. */
export function payrollWeeks(employee:PayrollSummaryRow,shifts:PayrollShift[],month:string,today:string):PayrollWeek[]{
 const sheet=employeeTimesheet(shifts,employee.employee_id,month,today),weeks:PayrollWeek[]=[];
 const monthAllowance=new Decimal(employee.allowance_vnd).minus(sheet.allowance);
 // Shift advances and deductions already lower the earnings of their own day.
 const received=new Decimal(employee.advance_vnd).minus(sheet.advance).plus(employee.paid_vnd);
 let running=zero();
 sheet.days.forEach((day,index)=>{
  if(!weeks.length||day.weekday==='T2')weeks.push({start:day.date,end:day.date,days:[],earned:zero(),due:zero()});
  const week=weeks[weeks.length-1],earned=day.shifts.reduce((sum,item)=>sum.plus(item.pay).plus(item.allowance).minus(item.advance).minus(item.deduction),zero()).plus(index===sheet.days.length-1?monthAllowance:0);
  week.end=day.date;week.earned=week.earned.plus(earned);running=running.plus(earned);week.due=Decimal.max(0,running.minus(received));
  if(day.shifts.length)week.days.push({date:day.date,weekday:day.weekday,hours:day.hours,earned:day.shifts.reduce((sum,item)=>sum.plus(item.pay).plus(item.allowance).minus(item.advance).minus(item.deduction),zero())});
 });
 return weeks;
}
export const payrollWeekLabel=(week:Pick<PayrollWeek,'start'|'end'>)=>`${week.start.slice(8)}/${week.start.slice(5,7)} – ${week.end.slice(8)}/${week.end.slice(5,7)}`;
/** The week of today, else the last week with work. */
export const defaultPayrollWeek=(weeks:PayrollWeek[],today:string)=>(weeks.find(week=>week.start<=today&&today<=week.end)??[...weeks].reverse().find(week=>week.days.length)??weeks[0])?.end??'';
