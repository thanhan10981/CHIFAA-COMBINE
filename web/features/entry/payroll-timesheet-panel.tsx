'use client';
import {Fragment,useState,type ReactNode} from 'react';
import Decimal from 'decimal.js';
import {formatQuantity,formatVndCurrency} from '@/lib/format';
import {Icon} from '@/components/icons';
import type {PayrollSummaryRow} from './payroll-summary';
import {employeeTimesheet,type PayrollShift} from './payroll-timesheet';
import './payroll-timesheet.css';

const money=(value:Decimal|string)=>`${formatVndCurrency(new Decimal(value).toFixed(0))} đ`;
const hoursText=(value:Decimal)=>formatQuantity(value.toDecimalPlaces(2).toString());
const departmentNames:Record<string,string>={SX:'Sản xuất',VP:'Văn phòng',BH:'Bán hàng'};
const shiftDepartment=(shift:PayrollShift)=>shift.department_name||departmentNames[shift.department]||shift.department;

export function PayrollTimesheet({month,today,employees,shifts,renderTools}:{month:string;today:string;employees:PayrollSummaryRow[];shifts:PayrollShift[];renderTools:(shift:PayrollShift)=>ReactNode}){
 const [selected,setSelected]=useState('');
 const sheets=employees.map(employee=>({employee,sheet:employeeTimesheet(shifts,employee.employee_id,month,today)}));
 const current=sheets.find(item=>item.employee.employee_id===selected);
 const days=sheets[0]?.sheet.days??[];
 const monthLabel=`${month.slice(5,7)}/${month.slice(0,4)}`;
 return <section className="panel payroll-timesheet">
  <header className="payroll-timesheet-head"><div><h2>Chấm công từng ngày · tháng {monthLabel}</h2><p>{current?'Giờ vào ca, giờ kết ca và tiền công từng ngày.':'Mỗi ô là giờ vào ca, giờ kết ca và số giờ công. Bấm tên nhân viên để xem tiền công từng ngày.'}</p></div>
   <label>Nhân viên<select aria-label="Nhân viên xem chấm công" value={current?selected:''} onChange={event=>setSelected(event.target.value)}><option value="">Tất cả nhân viên</option>{employees.map(employee=><option key={employee.employee_id} value={employee.employee_id}>{employee.name}{employee.code?` · ${employee.code}`:''}</option>)}</select></label></header>
  {!employees.length?<div className="entry-empty"><Icon name="people" size={30}/><p>Chưa có ca công trong tháng này.</p></div>:current?<EmployeeDays employee={current.employee} sheet={current.sheet} onBack={()=>setSelected('')} renderTools={renderTools}/>:
  <div className="payroll-timesheet-scroll"><table className="payroll-timesheet-grid"><thead><tr><th className="payroll-timesheet-name">Nhân viên</th><th className="payroll-timesheet-total">Tổng</th>{days.map(day=><th key={day.date} className={day.sunday?'sunday':undefined}>{day.day}<small>{day.weekday}</small></th>)}</tr></thead>
   <tbody>{sheets.map(({employee,sheet})=><tr key={employee.employee_id}><th scope="row" className="payroll-timesheet-name"><button type="button" onClick={()=>setSelected(employee.employee_id)}>{employee.name}</button><small>{employee.department}</small></th><td className="payroll-timesheet-total"><b>{hoursText(sheet.hours)} giờ</b><small>{sheet.workedDays} ngày</small></td>{sheet.days.map(day=><td key={day.date} className={`${day.state}${day.sunday?' sunday':''}`}>{day.shifts.length?<>{day.shifts.map(item=><span key={item.shift.id} title={shiftDepartment(item.shift)}>{item.start}<br/>{item.end}{item.overnight&&<sup>+1</sup>}</span>)}<b>{hoursText(day.hours)}</b></>:day.state==='off'?'–':''}</td>)}</tr>)}</tbody></table></div>}
  {employees.length>0&&!current&&<p className="payroll-timesheet-note">Dấu “–” là ngày không có ca. “+1” là kết ca sang ngày hôm sau; ca tính vào ngày bắt đầu.</p>}
 </section>;
}

function EmployeeDays({employee,sheet,onBack,renderTools}:{employee:PayrollSummaryRow;sheet:ReturnType<typeof employeeTimesheet>;onBack:()=>void;renderTools:(shift:PayrollShift)=>ReactNode}){
 // Allowances and advances recorded for the month are not tied to one shift.
 const monthAllowance=new Decimal(employee.allowance_vnd).minus(sheet.allowance),monthAdvance=new Decimal(employee.advance_vnd).minus(sheet.advance);
 const difference=new Decimal(employee.base_vnd).minus(sheet.pay);
 return <>
  <div className="payroll-timesheet-person"><button type="button" className="button" onClick={onBack}>Tất cả nhân viên</button><strong>{employee.name}</strong><span>{employee.department}</span><span>{sheet.workedDays} ngày công</span><span>{hoursText(sheet.hours)} giờ</span></div>
  <div className="payroll-timesheet-scroll"><table className="payroll-timesheet-days"><thead><tr><th>Ngày</th><th>Giờ vào ca</th><th>Giờ kết ca</th><th className="num">Nghỉ giữa ca</th><th className="num">Giờ công</th><th>Bộ phận</th><th className="num">Mức lương</th><th className="num">Tiền công</th><th className="num">Phụ cấp ca</th><th className="num">Ứng trong ca</th><th className="num">Khấu trừ</th><th>Thao tác</th></tr></thead>
   <tbody>{sheet.days.map(day=><Fragment key={day.date}>{day.shifts.length?day.shifts.map((item,index)=><tr key={item.shift.id}><td>{index===0&&<><b>{day.date.slice(8)}/{day.date.slice(5,7)}</b> <small>{day.weekday}</small></>}</td><td className="payroll-timesheet-time">{item.start}</td><td className="payroll-timesheet-time">{item.end}{item.overnight&&<small> hôm sau</small>}</td><td className="num">{item.breakMinutes===null?'Chưa rõ':item.breakMinutes?`${item.breakMinutes} phút`:'–'}</td><td className="num">{hoursText(item.hours)}</td><td>{shiftDepartment(item.shift)}{item.shift.role_changed&&<small className="payroll-position-change">Đổi vị trí trong ca</small>}</td><td className="num">{money(item.shift.hourly_vnd)}/giờ</td><td className="num"><b>{money(item.pay)}</b></td><td className="num">{item.allowance.isZero()?'–':money(item.allowance)}</td><td className="num">{item.advance.isZero()?'–':money(item.advance)}</td><td className="num">{item.deduction.isZero()?'–':money(item.deduction)}</td><td>{renderTools(item.shift)}</td></tr>):<tr className={day.state}><td><b>{day.date.slice(8)}/{day.date.slice(5,7)}</b> <small>{day.weekday}</small></td><td colSpan={11}>{day.state==='off'?'Không có ca':'Chưa tới ngày'}</td></tr>}</Fragment>)}</tbody>
   <tfoot><tr><th colSpan={4}>Tổng cộng · {sheet.workedDays} ngày công</th><th className="num">{hoursText(sheet.hours)}</th><th colSpan={2}/><th className="num">{money(sheet.pay)}</th><th className="num">{money(sheet.allowance)}</th><th className="num">{money(sheet.advance)}</th><th className="num">{money(sheet.deduction)}</th><th/></tr></tfoot></table></div>
  <dl className="payroll-timesheet-sum"><div><dt>Tiền công</dt><dd>{money(employee.base_vnd)}</dd></div><div><dt>+ Phụ cấp</dt><dd>{money(employee.allowance_vnd)}</dd>{!monthAllowance.isZero()&&<small>có {money(monthAllowance)} phụ cấp tháng</small>}</div><div><dt>− Đã ứng</dt><dd>{money(employee.advance_vnd)}</dd>{!monthAdvance.isZero()&&<small>có {money(monthAdvance)} phiếu ứng riêng</small>}</div><div><dt>− Khấu trừ</dt><dd>{money(employee.deduction_vnd)}</dd></div><div><dt>− Đã trả lương</dt><dd>{money(employee.paid_vnd)}</dd></div><div className="payable"><dt>= Còn phải trả</dt><dd>{money(employee.payable_vnd)}</dd></div></dl>
  {!difference.isZero()&&<p className="payroll-timesheet-note warning" role="status">Tiền công cộng từng ngày lệch {money(difference.abs())} so với bảng lương tháng{sheet.missingBreak?' vì có ca chưa rõ giờ nghỉ':''}. Số phải trả lấy theo bảng lương tháng.</p>}
 </>;
}
