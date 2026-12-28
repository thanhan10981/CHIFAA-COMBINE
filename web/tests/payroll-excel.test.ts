import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {advanceItems,createPayrollWorkbook,payrollFileName,type PayrollExportInput} from '../features/entry/payroll-excel';
import type {PayrollShift} from '../features/entry/payroll-timesheet';

const shift=(id:string,date:string,start:string,end:string,input:Record<string,unknown>):PayrollShift=>({id,employee_id:'a',date,starts_at:start,ends_at:end,department:'SX',role_changed:false,hourly_vnd:'25000',journal_id:id,input});
const person=(employee_id:string,name:string,base:string,advance:string,payable:string)=>({employee_id,code:employee_id.toUpperCase(),name,department:'Sản xuất',base_vnd:base,allowance_vnd:'0',gross_vnd:base,advance_vnd:advance,deduction_vnd:'0',payable_vnd:payable});
const input:PayrollExportInput={month:'2026-12',today:'2026-12-29',employees:[person('a','An','400000','150000','250000'),person('b','Bình','0','70000','-70000')],
 shifts:[shift('1','2026-12-01','2026-12-01T16:00:00Z','2026-12-02T00:00:00Z',{break_minutes:'0',advance:'50000'}),shift('2','2026-12-03','2026-12-03T01:00:00Z','2026-12-03T09:30:00Z',{break_minutes:'30'})],
 advances:[{employee_id:'a',advanced_on:'2026-12-10',amount_vnd:'100000',account_name:'Tiền mặt',note:'Ứng giữa tháng'},{employee_id:'b',advanced_on:'2026-12-11',amount_vnd:'50000',account_name:null,note:'Ứng'}]};

test('KH-02 receipt sheet merges every advance into the month pay and totals stay equal to payroll',async()=>{
 assert.deepEqual(advanceItems(input.employees[0],input.shifts,input.advances,input.month,input.today).map(item=>[item.date,item.amount.toString()]),[['2026-12-01','50000'],['2026-12-10','100000']]);
 assert.deepEqual(advanceItems(input.employees[1],input.shifts,input.advances,input.month,input.today).at(-1)?.date,null);
 const written=await (await createPayrollWorkbook(input,['receipt','payroll','advances','timesheet'])).xlsx.writeBuffer(),book=new ExcelJS.Workbook();await book.xlsx.load(written as ExcelJS.Buffer);
 assert.deepEqual(book.worksheets.map(sheet=>sheet.name),['Nhận lương','Bảng lương','Ứng lương','Chấm công tháng','Chấm công từng ngày']);
 const receipt=book.getWorksheet('Nhận lương')!;
 assert.equal(receipt.getCell('J5').value,'01/12: 50.000\n10/12: 100.000');assert.equal(receipt.getCell('M5').result,250000);assert.equal(receipt.getCell('M5').formula,'I5-K5-L5');
 assert.equal(receipt.getCell('K7').result,220000);assert.equal(receipt.getCell('M7').result,180000);assert.equal(receipt.getCell('E7').result,2);
 const salary=book.getWorksheet('Bảng lương')!;assert.equal(salary.getCell('L5').formula,'I5-J5-K5');assert.equal(salary.getCell('L7').result,180000);
 const advances=book.getWorksheet('Ứng lương')!;assert.equal(advances.getCell('E9').result,220000);assert.match(String(advances.getCell('G8').value),/cần kiểm tra/);
 const month=book.getWorksheet('Chấm công tháng')!;assert.equal(month.getCell('C5').value,'23:00\n07:00+1\n8');assert.equal(month.getCell('AI5').value,16);assert.equal(month.getCell('AI4').value,'Giờ công');
 assert.equal(book.getWorksheet('Chấm công từng ngày')!.getCell('L7').result,400000);
});
test('KH-02 one chosen table gives one sheet and its own file name',async()=>{
 assert.deepEqual((await createPayrollWorkbook(input,['advances'])).worksheets.map(sheet=>sheet.name),['Ứng lương']);
 assert.equal(payrollFileName('2026-12',['advances']),'chifaa-ung-luong-2026-12.xlsx');assert.equal(payrollFileName('2026-12',['receipt','payroll']),'chifaa-ho-so-luong-2026-12.xlsx');
});
