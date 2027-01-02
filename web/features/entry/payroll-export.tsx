'use client';
import {useState} from 'react';
import {ActionDialog} from '@/components/feedback';
import {Icon} from '@/components/icons';
import {createPayrollWorkbook,payrollExportKinds,payrollFileName,type PayrollExportInput,type PayrollExportKind} from './payroll-excel';

const details:Record<PayrollExportKind,string>={receipt:'Tổng lương, từng lần ứng, đã trả lương, số còn được nhận và ô ký nhận.',payroll:'Ngày công, giờ công, tiền công, phụ cấp, đã ứng, khấu trừ, đã trả lương.',advances:'Từng lần ứng: ngày, số tiền, quỹ chi, diễn giải.',timesheet:'Giờ vào ca, giờ kết ca của cả tháng và danh sách từng ngày.'};
const all=Object.keys(payrollExportKinds) as PayrollExportKind[];

export function PayrollExport({input,disabled}:{input:PayrollExportInput;disabled:boolean}){
 const [open,setOpen]=useState(false),[kinds,setKinds]=useState<PayrollExportKind[]>(all),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const download=async()=>{
  setBusy(true);setError('');
  try{
   const output=await (await createPayrollWorkbook(input,kinds)).xlsx.writeBuffer(),url=URL.createObjectURL(new Blob([output as BlobPart],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),link=document.createElement('a');
   link.href=url;link.download=payrollFileName(input.month,kinds);link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setOpen(false);
  }catch{setError('Chưa tạo được tệp. Hãy thử lại.');}finally{setBusy(false);}
 };
 return <><button type="button" className="button" disabled={disabled||!input.employees.length} onClick={()=>{setError('');setOpen(true);}}><Icon name="download" size={17}/><span>Xuất Excel</span></button>
  {open&&<ActionDialog title={`Xuất tệp Excel tháng ${input.month.slice(5)}/${input.month.slice(0,4)}`} className="payroll-export-dialog" onClose={()=>setOpen(false)} busy={busy}>
   <p>Chọn bảng cần xuất. Các bảng được chọn nằm chung một tệp, mỗi bảng một trang.</p>
   <div className="payroll-export-options">{all.map(kind=><label key={kind}><input type="checkbox" checked={kinds.includes(kind)} disabled={busy} onChange={event=>setKinds(all.filter(item=>item===kind?event.target.checked:kinds.includes(item)))}/><span><b>{payrollExportKinds[kind]}</b><small>{details[kind]}</small></span></label>)}</div>
   {error&&<p role="alert">{error}</p>}
   <footer className="entry-dialog-footer"><button type="button" className="button" disabled={busy} onClick={()=>setOpen(false)}>Hủy</button><button type="button" className="button primary" disabled={busy||!kinds.length} onClick={()=>void download()}><Icon name="download" size={16}/>{busy?'Đang tạo tệp…':'Tải tệp Excel'}</button></footer>
  </ActionDialog>}</>;
}
