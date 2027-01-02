import Decimal from 'decimal.js';

export type PayrollSummaryRow={
 employee_id:string;
 code:string;
 name:string;
 department:string;
 base_vnd:string;
 allowance_vnd:string;
 gross_vnd:string;
 advance_vnd:string;
 deduction_vnd:string;
 /** Wages already paid: weekly payments and the settlement of a posted month. */
 paid_vnd:string;
 /** What is still owed after advances, deductions and wages paid. */
 payable_vnd:string;
};

export function summarizePayrollByEmployee(rows:Record<string,unknown>[]):PayrollSummaryRow[]{
 const grouped=new Map<string,{
  code:string;name:string;departments:Set<string>;
  base:Decimal;allowance:Decimal;advance:Decimal;deduction:Decimal;paid:Decimal;payable:Decimal;
 }>();
 for(const row of rows){
  const employeeId=String(row.employee_id??`${row.code??''}:${row.name??''}`);
  let employee=grouped.get(employeeId);
  if(!employee){
   employee={code:String(row.code??''),name:String(row.name??''),departments:new Set(),base:new Decimal(0),allowance:new Decimal(0),advance:new Decimal(0),deduction:new Decimal(0),paid:new Decimal(0),payable:new Decimal(0)};
   grouped.set(employeeId,employee);
  }
  const department=String(row.department_name??row.department??'').trim();
  if(department)employee.departments.add(department);
  employee.base=employee.base.plus(String(row.base_vnd??0));
  employee.allowance=employee.allowance.plus(String(row.allowance_vnd??0));
  employee.advance=employee.advance.plus(String(row.advance_vnd??0));
  employee.deduction=employee.deduction.plus(String(row.deduction_vnd??0));
  employee.paid=employee.paid.plus(String(row.paid_vnd??0));
  employee.payable=employee.payable.plus(String(row.payable_vnd??0));
 }
 return [...grouped.entries()].map(([employee_id,employee])=>({
  employee_id,code:employee.code,name:employee.name,
  department:[...employee.departments].join(' / ')||'Chưa phân bộ phận',
  base_vnd:employee.base.toFixed(0),allowance_vnd:employee.allowance.toFixed(0),
  gross_vnd:employee.base.plus(employee.allowance).toFixed(0),
  advance_vnd:employee.advance.toFixed(0),deduction_vnd:employee.deduction.toFixed(0),
  paid_vnd:employee.paid.toFixed(0),payable_vnd:employee.payable.toFixed(0),
 })).sort((a,b)=>a.name.localeCompare(b.name,'vi')||a.code.localeCompare(b.code,'vi'));
}
