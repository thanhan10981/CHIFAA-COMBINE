import Decimal from 'decimal.js';

export type PayrollShift={id:string;employee_id:string;date:string;starts_at:string;ends_at:string;department:string;department_name?:string|null;role_changed:boolean;hourly_vnd:string;journal_id:string|null;input:Record<string,unknown>|null};
export type TimesheetShift={shift:PayrollShift;start:string;end:string;overnight:boolean;breakMinutes:number|null;hours:Decimal;pay:Decimal;allowance:Decimal;advance:Decimal;deduction:Decimal};
export type TimesheetDay={date:string;day:number;weekday:string;sunday:boolean;state:'worked'|'off'|'future';shifts:TimesheetShift[];hours:Decimal};
export type EmployeeTimesheet={days:TimesheetDay[];workedDays:number;hours:Decimal;pay:Decimal;allowance:Decimal;advance:Decimal;deduction:Decimal;missingBreak:boolean};

const zone='Asia/Ho_Chi_Minh';
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),localDate=new Intl.DateTimeFormat('en-CA',{timeZone:zone});
const weekdays=['CN','T2','T3','T4','T5','T6','T7'];
const zero=()=>new Decimal(0);
const amount=(value:unknown)=>/^\d+(\.\d+)?$/.test(String(value??''))?new Decimal(String(value)):zero();

function readShift(shift:PayrollShift):TimesheetShift{
 const input=shift.input??{},rawBreak=String(input.break_minutes??''),breakMinutes=/^\d+$/.test(rawBreak)?Number(rawBreak):null;
 const minutes=new Decimal(Date.parse(shift.ends_at)-Date.parse(shift.starts_at)).div(60000).minus(breakMinutes??0),hours=Decimal.max(0,minutes).div(60);
 return {shift,start:clock.format(new Date(shift.starts_at)),end:clock.format(new Date(shift.ends_at)),overnight:localDate.format(new Date(shift.starts_at))!==localDate.format(new Date(shift.ends_at)),breakMinutes,hours,
  // Same rounding as the payroll total: each shift is rounded to a whole đồng.
  pay:hours.times(shift.hourly_vnd).toDecimalPlaces(0,Decimal.ROUND_HALF_UP),allowance:amount(input.daily).plus(amount(input.support)),advance:amount(input.advance),deduction:amount(input.deduction)};
}

export function employeeTimesheet(shifts:PayrollShift[],employeeId:string,month:string,today:string):EmployeeTimesheet{
 const [year,monthNumber]=month.split('-').map(Number),length=new Date(Date.UTC(year,monthNumber,0)).getUTCDate();
 const own=shifts.filter(shift=>shift.employee_id===employeeId&&shift.date.startsWith(month)).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at)).map(readShift);
 const days=Array.from({length},(_,index):TimesheetDay=>{
  const day=index+1,date=`${month}-${String(day).padStart(2,'0')}`,items=own.filter(item=>item.shift.date===date),weekday=new Date(Date.UTC(year,monthNumber-1,day)).getUTCDay();
  return {date,day,weekday:weekdays[weekday],sunday:weekday===0,state:items.length?'worked':date>today?'future':'off',shifts:items,hours:items.reduce((sum,item)=>sum.plus(item.hours),zero())};
 });
 const sum=(key:'hours'|'pay'|'allowance'|'advance'|'deduction')=>own.reduce((total,item)=>total.plus(item[key]),zero());
 return {days,workedDays:days.filter(day=>day.shifts.length).length,hours:sum('hours'),pay:sum('pay'),allowance:sum('allowance'),advance:sum('advance'),deduction:sum('deduction'),missingBreak:own.some(item=>item.breakMinutes===null)};
}
