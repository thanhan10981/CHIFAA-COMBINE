import Decimal from 'decimal.js';

export type ExpenseCategory={
 code:string;
 name:string;
 report_bucket:string;
};

export type ExpenseItem={
 id:string;
 spent_on:string;
 category:string;
 amount_vnd:string;
 note?:string|null;
};

export type ExpenseGroupSummary={
 code:string;
 name:string;
 report_bucket:string;
 total_vnd:string;
 count:number;
};

/**
 * Aggregate posted expenses per primary group while keeping every active group
 * visible (0 đ when no entries exist in the selected period).
 */
export function summarizeExpenseGroups(
 categories:ExpenseCategory[],
 expenses:Pick<ExpenseItem,'category'|'amount_vnd'>[]
):ExpenseGroupSummary[]{
 const totals=new Map<string,{total:Decimal;count:number}>();
 for(const expense of expenses){
  const current=totals.get(expense.category)??{total:new Decimal(0),count:0};
  totals.set(expense.category,{
   total:current.total.plus(String(expense.amount_vnd??0)),
   count:current.count+1
  });
 }
 return categories.map(category=>{
  const summary=totals.get(category.code);
  return {
   code:category.code,
   name:category.name,
   report_bucket:category.report_bucket,
   total_vnd:summary?summary.total.toString():'0',
   count:summary?.count??0
  };
 });
}

/**
 * Sum decimal-string VND amounts across a filtered list without float rounding.
 */
export function sumExpenseItems(items:{amount_vnd:string|number|null|undefined}[]):string{
 let total=new Decimal(0);
 for(const item of items){
  if(item.amount_vnd==null||item.amount_vnd==='')continue;
  total=total.plus(String(item.amount_vnd));
 }
 return total.toString();
}

/**
 * Resolve a readable group badge for each cash ledger row.
 */
export function cashRowGroupLabel(
 row:Record<string,unknown>,
 expenseById:Map<string,{category:string;name:string}>
):string{
 if(row.expense_id){
  return expenseById.get(String(row.expense_id))?.name??'Chi phí';
 }
 if(row.transfer_id)return 'Nộp tiền vào ngân hàng';
 if(row.receipt_id)return 'Thu bán hàng / công nợ';
 if(row.loan_payment_id)return 'Khoản vay';
 if(row.payroll_line_id||row.attendance_shift_id||row.payroll_advance_id)return 'Lương / ứng lương';
 return 'Quỹ khác / đầu kỳ';
}
