export function buildFinanceUpdate(sql172:string,sql173:string){
 const body=(source:string,version:number)=>{
  const sql=source.replaceAll('\r\n','\n').trim();
  const first=sql.indexOf('\nbegin;\n');
  if(first<0||!sql.endsWith('\ncommit;')||!sql.includes('do $install_'+version+'$'))throw new Error('Unexpected finance migration '+version);
  return sql.slice(first+'\nbegin;\n'.length,-'\ncommit;'.length);
 };
 return [
  '-- CHIFAA · Chạy toàn bộ gói trong một lần. Giữ nguyên chứng từ đã ghi.',
  '-- Nếu gặp FINANCE_*_INCOMPLETE hoặc COLUMN_MISMATCH, dừng và kiểm tra cấu trúc.',
  'begin;',body(sql172,172),body(sql173,173),
  `do $verify$
begin
 if to_regprocedure('public.finance_model_detail(date,date)') is null
  or to_regprocedure('public.operations_comparison(date,text)') is null
  or strpos(pg_get_functiondef('public.executive_finance_summary(date,date)'::regprocedure),'total_costs=food_cost+')=0 then
  raise exception 'FINANCE_173_VERIFICATION_FAILED';
 end if;
end $verify$;`,
  'commit;',
  "select 'FINANCE_173_READY' as status, 'Đã có đủ bản 172 và 173' as ket_qua;",
  '',
 ].join('\n');
}
