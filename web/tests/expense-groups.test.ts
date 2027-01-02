import test from 'node:test';
import assert from 'node:assert/strict';
import {
 cashRowGroupLabel,
 sumExpenseItems,
 summarizeExpenseGroups,
 type ExpenseCategory
} from '../features/cash/expense-groups';

test('summarizeExpenseGroups keeps all active built-in and custom primary groups and totals exact VND amounts',()=>{
 const categories:ExpenseCategory[]=[
  {code:'fixed',name:'Cố định',report_bucket:'fixed'},
  {code:'custom_nhap_hang',name:'Nhập hàng',report_bucket:'other'},
  {code:'custom_tien_dien',name:'Tiền điện',report_bucket:'other'}
 ];
 const result=summarizeExpenseGroups(categories,[
  {category:'custom_nhap_hang',amount_vnd:'2280000'},
  {category:'custom_nhap_hang',amount_vnd:'122000'},
  {category:'fixed',amount_vnd:'500000'}
 ]);
 assert.deepEqual(result,[
  {code:'fixed',name:'Cố định',report_bucket:'fixed',total_vnd:'500000',count:1},
  {code:'custom_nhap_hang',name:'Nhập hàng',report_bucket:'other',total_vnd:'2402000',count:2},
  {code:'custom_tien_dien',name:'Tiền điện',report_bucket:'other',total_vnd:'0',count:0}
 ]);
});

test('sumExpenseItems sums decimal strings and skips null or empty entries',()=>{
 assert.equal(
  sumExpenseItems([
   {amount_vnd:'122000'},
   {amount_vnd:null},
   {amount_vnd:''},
   {amount_vnd:500000},
   {amount_vnd:'2280000'}
  ]),
  '2902000'
 );
});

test('cashRowGroupLabel maps expense rows to their primary group name and categorizes non-expense entries',()=>{
 const expenseMap=new Map<string,{category:string;name:string}>([
  ['exp-1',{category:'custom_nhap_hang',name:'Nhập hàng'}],
  ['exp-2',{category:'office',name:'Văn phòng'}]
 ]);
 assert.equal(cashRowGroupLabel({expense_id:'exp-1'},expenseMap),'Nhập hàng');
 assert.equal(cashRowGroupLabel({expense_id:'exp-missing'},expenseMap),'Chi phí');
 assert.equal(cashRowGroupLabel({receipt_id:'rec-1'},expenseMap),'Thu bán hàng / công nợ');
 assert.equal(cashRowGroupLabel({loan_payment_id:'loan-1'},expenseMap),'Khoản vay');
 assert.equal(cashRowGroupLabel({payroll_advance_id:'adv-1'},expenseMap),'Lương / ứng lương');
 assert.equal(cashRowGroupLabel({attendance_shift_id:'shift-1'},expenseMap),'Lương / ứng lương');
 assert.equal(cashRowGroupLabel({payroll_line_id:'pay-1'},expenseMap),'Lương / ứng lương');
 assert.equal(cashRowGroupLabel({transfer_id:'move-1'},expenseMap),'Nộp tiền vào ngân hàng');
 assert.equal(cashRowGroupLabel({note:'opening: quỹ đầu kỳ'},expenseMap),'Quỹ khác / đầu kỳ');
});
