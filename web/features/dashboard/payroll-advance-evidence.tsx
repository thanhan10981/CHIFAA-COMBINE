'use client';

import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import Decimal from 'decimal.js';
import {ActionDialog} from '@/components/feedback';
import {browserSupabase} from '@/lib/supabase/browser';
import {formatVndCurrency} from '@/lib/format';

type AdvanceEvidenceRow={source?:'shift'|'payroll';date:string;employee_code:string;employee_name:string;department:string;department_name?:string|null;base_vnd:string|null;allowance_vnd:string;advance_vnd:string;deduction_vnd:string;remaining_vnd:string|null;cash_ledger_id:string|null;cash_amount_vnd:string|null;cash_date:string|null;cash_direction:'in'|'out'|null;cash_effective:boolean|null;cash_account:string|null};
type AdvanceEvidence={start:string;end:string;total_vnd:string;cash_visible:boolean;rows:AdvanceEvidenceRow[]};
const money=(value:string|null|undefined)=>value==null?'—':`${formatVndCurrency(value)} đ`;
const groupName=(value:string)=>value==='SX'?'Sản xuất':value==='VP'?'Văn phòng':value==='BH'?'Bán hàng':value||'—';

export function PayrollAdvanceEvidence({start,end,expected}:{start:string;end:string;expected:string|null|undefined}){
 const [open,setOpen]=useState(false);
 const query=useQuery({queryKey:['payroll-advance-evidence',start,end],enabled:open&&!!start&&!!end,staleTime:30_000,queryFn:async({signal})=>{
  const {data,error}=await browserSupabase().rpc('payroll_advance_evidence',{p_start:start,p_end:end}).abortSignal(signal);
  if(error)throw new Error('Không tải được chứng từ ứng lương. Cần quyền xem bảng lương và chấm công.');
  return data as AdvanceEvidence;
 }});
 const matches=expected!=null&&query.data!=null&&new Decimal(expected).eq(query.data.total_vnd);
 return <>
  <button type="button" className="payroll-evidence-trigger" onClick={()=>setOpen(true)}>Xem dẫn chứng</button>
  {open&&<ActionDialog title="Dẫn chứng khoản ứng lương" onClose={()=>setOpen(false)} className="payroll-evidence-dialog">
   <p>Kỳ {start.split('-').reverse().join('/')} – {end.split('-').reverse().join('/')} · Nguồn: ca chấm công đã chốt và khoản ứng theo nhân viên.</p>
   {query.isPending&&<p role="status">Đang tải chứng từ…</p>}
   {query.isError&&<p role="alert">{query.error.message}</p>}
   {query.data&&<>
    <div className="payroll-evidence-summary"><b>Tổng từ chấm công &amp; ứng bảng lương: {money(query.data.total_vnd)}</b><span>{matches?'Khớp số đang hiển thị':'Chưa khớp số báo cáo — cần đối chiếu kỳ hoặc dữ liệu nguồn'}</span></div>
    {!query.data.rows.length?<p>Không có khoản ứng lương trong kỳ này.</p>:<div className="table-wrap"><table><thead><tr><th>Ngày</th><th>Nhân viên</th><th>Bộ phận</th><th>Lương ca</th><th>Phụ cấp ca</th><th>Đã ứng</th><th>Còn phải trả theo ca</th><th>Dẫn chứng Sổ chi</th></tr></thead><tbody>{query.data.rows.map((row,index)=>{
     const cashMatches=row.cash_ledger_id!=null&&row.cash_direction==='out'&&row.cash_amount_vnd!=null&&new Decimal(row.cash_amount_vnd).eq(row.advance_vnd);
     return <tr key={`${row.source??'shift'}-${row.date}-${row.employee_code}-${index}`}><td>{row.date.split('-').reverse().join('/')}</td><td>{row.employee_name}<small>{row.employee_code}</small></td><td>{row.department_name??groupName(row.department)}</td><td>{row.base_vnd==null?'Ứng bảng lương':money(row.base_vnd)}</td><td>{money(row.allowance_vnd)}</td><td>{money(row.advance_vnd)}</td><td>{row.remaining_vnd==null?'Trừ ở bảng lương':money(row.remaining_vnd)}</td><td>{!query.data!.cash_visible?'Không có quyền xem Sổ chi':cashMatches?`Khớp · ${row.cash_account??'Tài khoản'} · ${row.cash_date?.split('-').reverse().join('/')} · Mã ${row.cash_ledger_id!.slice(0,8)}`:'Chưa thấy giao dịch chi liên kết'}</td></tr>;
    })}</tbody></table></div>}
    <p>Còn phải trả theo ca = lương ca + phụ cấp ca − khoản ứng − khoản trừ. Phụ cấp tháng được tính ở bảng lương kỳ, không phân bổ vào từng ca. Tiền ứng đã nằm trong chi phí nhân sự gộp; giao dịch chi chỉ là dẫn chứng dòng tiền, không cộng thêm vào tổng chi phí.</p>
   </>}
  </ActionDialog>}
 </>;
}
