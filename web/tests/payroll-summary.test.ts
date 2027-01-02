import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizePayrollByEmployee} from '../features/entry/payroll-summary';

test('KH-02/KH-08 payroll summary groups departments per employee and deducts advances once',()=>{
 const rows=summarizePayrollByEmployee([
  {employee_id:'emp-1',code:'NV01',name:'An',department:'SX',department_name:'Sản xuất',base_vnd:'100000',allowance_vnd:'10000',advance_vnd:'20000',deduction_vnd:'5000',payable_vnd:'85000'},
  {employee_id:'emp-1',code:'NV01',name:'An',department:'VP',department_name:'Văn phòng',base_vnd:'25000',allowance_vnd:'0',advance_vnd:'0',deduction_vnd:'0',payable_vnd:'25000'},
  {employee_id:'emp-2',code:'NV02',name:'Bình',department:'BH',department_name:'Bán hàng',base_vnd:'90000',allowance_vnd:'10000',advance_vnd:'50000',deduction_vnd:'0',payable_vnd:'50000'},
 ]);
 assert.equal(rows.length,2);
 assert.deepEqual(rows[0],{employee_id:'emp-1',code:'NV01',name:'An',department:'Sản xuất / Văn phòng',base_vnd:'125000',allowance_vnd:'10000',gross_vnd:'135000',advance_vnd:'20000',deduction_vnd:'5000',paid_vnd:'0',payable_vnd:'110000'});
 assert.equal(rows[1].gross_vnd,'100000');
 assert.equal(rows[1].advance_vnd,'50000');
 assert.equal(rows[1].payable_vnd,'50000');
});
