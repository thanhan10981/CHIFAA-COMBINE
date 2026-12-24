'use client';
import Decimal from 'decimal.js';
import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {browserSupabase} from '@/lib/supabase/browser';
import {formatNumber} from '@/lib/format';
import {kinds} from './expense-kinds';
import {ExpenseDecision,ModelInputs,type ModelDetail,type Evidence} from './finance-model-inputs';
import {calculateManagementTaxes,type TaxMonth} from './management-tax';
import './period-comparison.css';

export type PeriodFigures={
 sales_revenue_vnd:string|null;cost_total_vnd:string|null;revenue_after_costs_vnd:string|null;
 cash_in_vnd?:string|null;cash_out_vnd?:string|null;cash_net_vnd?:string|null;
 tax_months?:TaxMonth[]|null;pending_loans?:number|null;estimated_count?:number|null;
 unconfirmed_expenses?:number|null;unlinked_receipts?:number|null;
 costs:Record<string,string|null>;
};
const labels={review:'Phân loại phiếu theo ngày chi',production:'Giá vốn sản xuất',expense:'Phiếu chi theo kỳ chi phí',purchase:'Nhập mua nguyên liệu',in:'Thực thu',out:'Thực chi'};
type Kind=keyof typeof labels;
const money=(value?:string|null)=>value==null?'Chưa đủ dữ liệu':formatNumber(value)+' đ';
const dateLabel=(value:string)=>value.split('-').reverse().join('/');

/** compact: chỉ giữ phần nhập và phân loại, dùng khi trang đã có sẵn kết quả và cảnh báo. */
export function PeriodComparison({userId,start,end,report,compact=false}:{userId:string;start:string;end:string;report?:PeriodFigures;compact?:boolean}){
 const [kind,setKind]=useState<Kind|null>(null);
 const [editing,setEditing]=useState<Evidence|null>(null);
 const model=useQuery({
  queryKey:[userId,'finance-model-detail',start,end],enabled:!!report&&!!start&&!!end,staleTime:30_000,
  queryFn:async({signal})=>{
   const {data,error}=await browserSupabase().rpc('finance_model_detail',{p_start:start,p_end:end}).abortSignal(signal);
   if(error)throw new Error('Chưa tải được bảng đối chiếu và phân bổ theo kỳ.');
   return data as ModelDetail;
  }
 });
 const [offset,setOffset]=useState(0);
 const evidence=useQuery({
  queryKey:[userId,'finance-period-documents',start,end,kind,offset],enabled:!!kind,
  queryFn:async({signal})=>{
   const {data,error}=await browserSupabase().rpc('finance_period_documents',{p_start:start,p_end:end,p_kind:kind!,p_offset:offset}).abortSignal(signal);
   if(error)throw new Error('Không tải được chứng từ. Kiểm tra quyền xem phân hệ nguồn.');
   return data as Evidence[];
  }
 });
 if(!report)return null;
 const {vat,personalIncomeTax,pat}=calculateManagementTaxes(report.revenue_after_costs_vnd,report.sales_revenue_vnd,report.tax_months);
 const operatingCosts=report.cost_total_vnd!=null&&report.costs.food_vnd!=null?new Decimal(report.cost_total_vnd).minus(report.costs.food_vnd):null;
 const budget=report.cost_total_vnd!=null&&vat!=null&&personalIncomeTax!=null?Decimal.sum(report.cost_total_vnd,vat,personalIncomeTax):null;
 const figure=(label:string,value?:string|null)=><div><dt>{label}</dt><dd className={value?.startsWith('-')?'negative':''}>{money(value)}</dd></div>;
 const toggle=(id:Kind)=><button type="button" aria-pressed={kind===id} onClick={()=>{setEditing(null);setOffset(0);setKind(kind===id?null:id);}}>{labels[id]}</button>;
 return <section className="period-comparison" aria-label="Đối chiếu lợi nhuận và dòng tiền">
  <header><h3>{compact?'Nhập và phân loại chi phí':'Lợi nhuận và dòng tiền'}</h3><span>{dateLabel(start)} – {dateLabel(end)}</span></header>
  {!compact&&<div className="period-comparison-grid">
   <article><h4>Kết quả kinh doanh</h4><dl>
    {figure('Doanh thu sau giảm trừ',report.sales_revenue_vnd)}
    {figure('Chi phí thuộc kỳ',report.cost_total_vnd)}
    {figure('Lợi nhuận trước thuế',report.revenue_after_costs_vnd)}
    {figure('Sau thuế tạm tính',pat)}
   </dl><p>Giá vốn theo xuất sản xuất. Lương theo kỳ làm việc. {pat!=null&&report.sales_revenue_vnd!=null&&new Decimal(report.sales_revenue_vnd).gt(0)&&<strong>Tỷ suất sau thuế {formatNumber(new Decimal(pat).div(report.sales_revenue_vnd).mul(100).toFixed(2))}%.</strong>}</p></article>
   <article><h4>Tiền mặt và ngân hàng</h4><dl>
    {figure('Thực thu',report.cash_in_vnd)}
    {figure('Thực chi',report.cash_out_vnd)}
    {figure('Chênh lệch thu − chi',report.cash_net_vnd)}
   </dl><p>Tiền vào trừ tiền ra theo ngày giao dịch, gồm cả trả nợ và thu nợ cũ. Loại số dư đầu kỳ, kiểm quỹ và phiếu đã đảo.</p></article>
  </div>}
  {compact&&<dl className="period-cash">{figure('Tiền thu trong kỳ',report.cash_in_vnd)}{figure('Tiền chi trong kỳ',report.cash_out_vnd)}{figure('Chênh lệch thu − chi',report.cash_net_vnd)}</dl>}
  {model.isError&&<p role="alert">{model.error.message}</p>}
  {!compact&&model.data?.last_sale&&model.data.last_sale<end&&<p>Phiếu bán gần nhất trong kỳ đến {dateLabel(model.data.last_sale)}. Chi phí cố định có thể đã tính đủ tháng.</p>}
  {!!report.estimated_count&&<p className="period-warning">{report.estimated_count} khoản cố định còn tạm tính. Thay bằng số thật khi nhận hóa đơn.</p>}
  {!compact&&!!report.pending_loans&&<p className="period-warning">{report.pending_loans} khoản trả vay đang chờ tách gốc và lãi. Lợi nhuận chưa bao gồm lãi của các khoản này.</p>}
  {!compact&&!!report.unconfirmed_expenses&&<p className="period-warning">{report.unconfirmed_expenses} phiếu chưa tách ngày ghi nhận. Báo cáo đang dùng ngày chi của các phiếu này.</p>}
  {!compact&&!!report.unlinked_receipts&&<p className="period-warning">{report.unlinked_receipts} phiếu nhập chưa có liên kết mua hàng. Kiểm tra trong kho. Giá vốn vẫn lấy từ phiếu xuất sản xuất.</p>}
  <details className="model-details"><summary>Từ giá vốn đến lợi nhuận sau thuế</summary><dl>
   {figure('Giá vốn theo xuất sản xuất',report.costs.food_vnd)}
   {figure('Chi phí hoạt động, gồm lãi vay',operatingCosts?.toString())}
   {figure('Tổng chi phí trước thuế',report.cost_total_vnd)}
   {figure('GTGT tạm tính',vat)}
   {figure('TNCN tạm tính',personalIncomeTax)}
   {figure('Tổng chi phí gồm giá vốn và thuế',budget?.toString())}
   {figure('Lợi nhuận sau thuế',pat)}
  </dl></details>
  {model.data&&<ModelInputs detail={model.data} userId={userId} start={start} end={end} report={report}/>}
  <div id="period-production" className="period-actions"><strong>Xem chứng từ</strong>
   {report.costs.office_vnd!=null&&toggle('review')}
   {report.costs.purchases_vnd!=null&&toggle('production')}
   {report.costs.office_vnd!=null&&toggle('expense')}
   {report.costs.purchases_vnd!=null&&toggle('purchase')}
   {report.cash_in_vnd!=null&&toggle('in')}{report.cash_out_vnd!=null&&toggle('out')}
  </div>
  {kind&&<div className="period-evidence">
   {editing&&<ExpenseDecision key={editing.id} userId={userId} row={editing} done={()=>setEditing(null)}/>}
   {evidence.isError?<p role="alert">{evidence.error.message}</p>:!evidence.data?<p>Đang tải chứng từ…</p>:!evidence.data.length?<p>Không có phiếu trong kỳ.</p>:<>
    <table><thead><tr><th>{kind==='expense'?'Ngày ghi nhận':kind==='production'?'Ngày xuất':kind==='purchase'?'Ngày nhập':'Ngày giao dịch'}</th><th>Mã phiếu</th><th>Nguồn / kỳ liên quan</th><th>Diễn giải</th>{kind==='review'&&<th>Phân loại</th>}<th>Số tiền</th></tr></thead>
     <tbody>{evidence.data.slice(0,50).map(row=><tr key={row.id}><td>{dateLabel(row.day)}</td><td title={row.id}>{row.id.slice(0,8)}</td><td>{[row.account,row.origin].filter(Boolean).join(' · ')||'—'}</td><td>{row.note||'—'}{row.kind&&<small className="model-origin">{kinds[row.kind]} · {row.reason??'Theo nhóm phiếu'}</small>}</td>{kind==='review'&&<td>{model.data?.can_edit&&<button onClick={()=>setEditing(editing?.id===row.id?null:row)}>{editing?.id===row.id?'Đóng':'Phân loại'}</button>}<small className="model-origin">Tính chi phí {money(row.cost_vnd)}</small></td>}<td>{money(row.amount_vnd)}</td></tr>)}</tbody>
    </table>
    <div className="period-actions"><button disabled={!offset} onClick={()=>{setEditing(null);setOffset(offset-50)}}>Trước</button>Trang {offset/50+1}<button disabled={evidence.data.length<=50} onClick={()=>{setEditing(null);setOffset(offset+50)}}>Sau</button></div>
   </>}
  </div>}
 </section>;
}
