'use client';
import {useState} from 'react';
import Decimal from 'decimal.js';
import {useMutation} from '@tanstack/react-query';
import {browserSupabase} from '@/lib/supabase/browser';
import {formatQuantity,formatVndCurrency} from '@/lib/format';
import {normalizeNumericInput} from '@/lib/number-input';
import {ActionDialog} from '@/components/feedback';
import type {PayrollSummaryRow} from './payroll-summary';
import type {PayrollShift} from './payroll-timesheet';
import {defaultPayrollWeek,payrollWeekLabel,payrollWeeks} from './payroll-week';
import './payroll-week.css';

const money=(value:Decimal|string)=>`${formatVndCurrency(new Decimal(value).toFixed(0))} đ`;
const shortDate=(date:string)=>`${date.slice(8)}/${date.slice(5,7)}`;
const messages:Record<string,string>={WEEKLY_PAY_EXCEEDS_DUE:'Số tiền lớn hơn phần lương còn phải trả đến hết tuần này. Có thể tuần này vừa được trả ở máy khác; đóng cửa sổ và mở lại.',PAYROLL_MONTH_POSTED:'Tháng này vừa được chốt lương. Đóng cửa sổ và mở lại.',PERIOD_CLOSED:'Kỳ kế toán đã khóa.',FORBIDDEN:'Tài khoản chưa đủ quyền trả lương.',INVALID_ENTRY:'Kiểm tra nhân viên, ngày trả và tài khoản chi.',ACTIVE_CASH_ACCOUNT_REQUIRED:'Chọn tài khoản quỹ hoặc ngân hàng còn hoạt động.',ADVANCE_CASH_ACCOUNT_REQUIRED:'Chọn tài khoản chi và kiểm tra quyền Sổ quỹ.'};
type Request={p_action:string;p_date:string;p_input:Record<string,string>;p_previous:null;p_key:string};

/** Pays one employee for the week. An open month uses a weekly voucher; a posted month settles its payroll line. */
export function WeeklyPayroll({month,today,initialEmployee,employees,shifts,posted,accounts,allowed,onClose,onSaved}:{month:string;today:string;initialEmployee:string;employees:PayrollSummaryRow[];shifts:PayrollShift[];posted:{id:string;employee_id:string}[];accounts:{id:string;code:string;name:string}[];allowed:boolean;onClose:()=>void;onSaved:(message:string)=>void}){
 const [employeeId,setEmployee]=useState(initialEmployee),[weekEnd,setWeek]=useState(''),[paidOn,setPaidOn]=useState(today),[account,setAccount]=useState(accounts.length===1?accounts[0].id:''),[typed,setTyped]=useState<string|null>(null),[pending,setPending]=useState<Request|null>(null),[error,setError]=useState('');
 const employee=employees.find(item=>item.employee_id===employeeId),weeks=employee?payrollWeeks(employee,shifts,month,today):[];
 const week=weeks.find(item=>item.end===(weekEnd||defaultPayrollWeek(weeks,today)));
 const monthPosted=posted.length>0,line=posted.find(item=>item.employee_id===employeeId);
 const due=!employee||!week?new Decimal(0):monthPosted?Decimal.max(0,employee.payable_vnd):week.due,carried=week?due.minus(week.earned):new Decimal(0);
 const raw=normalizeNumericInput(typed??due.toFixed(0)),amount=/^\d+$/.test(raw)?new Decimal(raw):new Decimal(0);
 const nextMonth=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5))+1,0)).toISOString().slice(0,10),latest=!monthPosted&&nextMonth<today?nextMonth:today;
 const pay=useMutation({retry:false,mutationFn:async()=>{
  let request=pending;
  if(!request){
   if(!employee||!week)throw new Error('Chọn nhân viên và tuần cần trả.');
   if(!account)throw new Error('Chọn tài khoản chi tiền.');
   if(amount.lte(0)||amount.gt(due))throw new Error(`Số tiền phải lớn hơn 0 và không quá ${money(due)}.`);
   if(!paidOn||paidOn>latest||paidOn<`${month}-01`)throw new Error('Ngày trả phải từ đầu tháng lương đến hôm nay.');
   const note=monthPosted?`Trả lương còn lại tháng ${month.slice(5)}/${month.slice(0,4)} · ${employee.name}`:`Lương tuần ${payrollWeekLabel(week)}`;
   request=monthPosted?{p_action:'wage_payment',p_date:paidOn,p_input:{payroll_line_id:line?.id??'',account_id:account,note},p_previous:null,p_key:crypto.randomUUID()}
    :{p_action:'payroll_advance',p_date:paidOn,p_input:{employee_id:employeeId,account_id:account,amount:amount.toFixed(0),note,payroll_month:`${month}-01`,week_end:week.end},p_previous:null,p_key:crypto.randomUUID()};
   setPending(request);
  }
  const {error:failure}=await browserSupabase().rpc('submit_entry',request);
  if(failure){const refused=failure.code==='P0001'||failure.code?.startsWith('22')||failure.code?.startsWith('23');if(refused)setPending(null);throw new Error(messages[failure.message]??(refused?'Chưa trả được lương. Kiểm tra số tiền, ngày trả và quyền.':'Chưa xác nhận lưu. Bấm lại để kiểm tra; phiếu không bị ghi hai lần.'));}
  return `Đã trả ${money(amount)} cho ${employee?.name}. Bảng lương và Sổ quỹ đã cập nhật.`;
 },onSuccess:onSaved,onError:failure=>setError(failure.message)});
 const busy=pay.isPending||!!pending,select=(id:string)=>{setEmployee(id);setWeek('');setTyped(null);setError('');};
 return <ActionDialog className="entry-dialog payroll-week-dialog" title={`Trả lương tuần · tháng ${month.slice(5)}/${month.slice(0,4)}`} busy={pay.isPending} onClose={onClose}>
  <form onSubmit={event=>{event.preventDefault();setError('');pay.mutate();}}><fieldset disabled={busy}>
   <div className="form-grid"><label className="entry-field-wide">Nhân viên<select aria-label="Nhân viên nhận lương tuần" value={employeeId} onChange={event=>select(event.target.value)}><option value="">Chọn nhân viên…</option>{employees.map(item=><option key={item.employee_id} value={item.employee_id}>{item.name}{item.code?` · ${item.code}`:''}</option>)}</select></label></div>
   {employee&&<div className="payroll-week-list" role="group" aria-label="Chọn tuần">{weeks.map(item=>{const paid=item.due.isZero(),future=item.start>today,empty=!item.days.length&&item.earned.isZero();return <button type="button" key={item.end} aria-pressed={item.end===week?.end} disabled={future} onClick={()=>{setWeek(item.end);setTyped(null);setError('');}}><b>{payrollWeekLabel(item)}</b><span>{money(item.earned)}</span><small className={future||empty?undefined:paid?'paid':'due'}>{future?'Chưa tới':empty?'Không có ca':paid?'Đã trả đủ':'Còn phải trả'}</small></button>;})}</div>}
   {employee&&week&&<>
    <dl className="payroll-week-sum">{week.days.map(day=><div key={day.date}><dt>{day.weekday} {shortDate(day.date)} · {formatQuantity(day.hours.toDecimalPlaces(2).toString())} giờ</dt><dd>{money(day.earned)}</dd></div>)}
     <div className="total"><dt>Lương tuần {payrollWeekLabel(week)}</dt><dd>{money(week.earned)}</dd></div>
     {!monthPosted&&!carried.isZero()&&<div><dt>{carried.isNegative()?'Đã trả hoặc đã ứng trước':'Cộng phần tuần trước còn thiếu'}</dt><dd>{carried.isNegative()?'−':'+'}{money(carried.abs())}</dd></div>}
     <div className="due"><dt>{monthPosted?'Còn phải trả của cả tháng':'Còn phải trả đến hết tuần'}</dt><dd>{money(due)}</dd></div></dl>
    {due.isZero()?<p className="payroll-week-done" role="status">Đã trả đủ, không còn khoản nào phải trả.</p>:<div className="form-grid">
     <label>Số tiền trả (đ)<input aria-label="Số tiền trả" inputMode="numeric" disabled={monthPosted} value={monthPosted?formatVndCurrency(due.toFixed(0)):typed??formatVndCurrency(due.toFixed(0))} onChange={event=>setTyped(event.target.value)}/><small className="entry-field-help">{monthPosted?'Tháng đã chốt lương nên trả hết phần còn lại một lần.':`Sau khi trả còn ${money(Decimal.max(0,due.minus(amount)))}.`}</small></label>
     <label>Ngày trả<input aria-label="Ngày trả" type="date" required min={`${month}-01`} max={latest} value={paidOn>latest?latest:paidOn} onChange={event=>setPaidOn(event.target.value)}/></label>
     <label className="entry-field-wide">Chi từ<select aria-label="Chi từ" value={account} onChange={event=>setAccount(event.target.value)}><option value="">Chọn tài khoản…</option>{accounts.map(item=><option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select></label>
    </div>}
   </>}
   {!allowed&&<p className="attendance-permission">Cần quyền xem, ghi và duyệt Sổ quỹ để trả lương.</p>}
  </fieldset>
  {error&&<p role="alert" className="payroll-week-error">{error}</p>}
  <footer className="entry-dialog-footer"><button type="button" className="button" disabled={pay.isPending} onClick={onClose}>Đóng</button>{!due.isZero()&&<button className="button primary" disabled={pay.isPending||!allowed||monthPosted&&!line}>{pay.isPending?'Đang lưu…':pending?'Kiểm tra lại lần lưu':`Trả ${money(amount)}`}</button>}</footer></form>
 </ActionDialog>;
}
