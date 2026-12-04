'use client';
import Link from 'next/link';
import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import Decimal from 'decimal.js';
import {ToastNotice} from '@/components/feedback';
import {browserSupabase} from '@/lib/supabase/browser';
import {formatNumber,formatVndCurrency} from '@/lib/format';
import {createExecutiveFinanceWorkbook,downloadExecutiveFinanceWorkbook} from './executive-finance-excel';

type Mode='day'|'week'|'month'|'quarter'|'year';
type FinanceRange={start:string;end:string;sales_revenue_vnd:string|null;cost_total_vnd:string|null;revenue_after_costs_vnd:string|null;costs_complete:boolean;costs:Record<string,string|null>;updated_at:string};
type CashWorkspace={options:{balances:{kind:'cash'|'bank';balance_vnd:string|null}[]}};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const move=(date:string,days:number)=>{const d=new Date(`${date}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
const rangeFor=(date:string,mode:Mode)=>{const d=new Date(`${date}T00:00:00Z`);let start=date,end=date;if(mode==='week'){start=move(date,-((d.getUTCDay()+6)%7));end=move(start,6);}if(mode==='month'){start=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)).toISOString().slice(0,10);end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).toISOString().slice(0,10);}if(mode==='quarter'){const m=Math.floor(d.getUTCMonth()/3)*3;start=new Date(Date.UTC(d.getUTCFullYear(),m,1)).toISOString().slice(0,10);end=new Date(Date.UTC(d.getUTCFullYear(),m+3,0)).toISOString().slice(0,10);}if(mode==='year'){start=`${d.getUTCFullYear()}-01-01`;end=`${d.getUTCFullYear()}-12-31`;}return {start,end};};
const showDate=(value:string)=>value.split('-').reverse().join('/');
const money=(value:string|null)=>value==null?'Chưa đủ dữ liệu':`${formatVndCurrency(value)} đ`;
const pct=(value:string|null,revenue:string|null)=>value==null||revenue==null||new Decimal(revenue).lte(0)?null:new Decimal(value).div(revenue).mul(100).toDecimalPlaces(1).toString();

export function ExecutiveReport({userId}:{userId:string}){
 const [date,setDate]=useState(today),[mode,setMode]=useState<Mode>('month'),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState<string|null>(null);
 const range=rangeFor(date,mode);
 const query=useQuery({queryKey:[userId,'executive-report',range.start,range.end],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('executive_finance_summary',{p_start:range.start,p_end:range.end}).abortSignal(signal);if(error)throw new Error('Không tải được báo cáo theo kỳ. Kiểm tra migration báo cáo điều hành và quyền nguồn dữ liệu.');return data as FinanceRange;}});
 const cashQuery=useQuery({queryKey:[userId,'executive-report-cash',date],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('entry_workspace',{p_module:'cash',p_date:date}).abortSignal(signal);if(error)throw new Error('Không tải được số dư Sổ quỹ.');return data as CashWorkspace;}});
 const report=query.data,revenue=report?.sales_revenue_vnd??null,costs=report?.costs;
 const pbt=report?.costs_complete?report.revenue_after_costs_vnd:null;
 const operating=pbt!=null&&costs?.interest_paid_vnd!=null&&costs.other_vnd!=null?new Decimal(pbt).plus(costs.interest_paid_vnd).plus(costs.other_vnd).toString():null;
 const gross=revenue!=null&&costs?.food_vnd!=null?new Decimal(revenue).minus(costs.food_vnd).toString():null;
 const vat=pbt==null?null:new Decimal(pbt).mul('0.03').toDecimalPlaces(0).toString();
 const afterVat=pbt==null||vat==null?null:new Decimal(pbt).minus(vat).toString();
 const pit=afterVat==null?null:new Decimal(afterVat).mul('0.015').toDecimalPlaces(0).toString();
 const pat=afterVat==null||pit==null?null:new Decimal(afterVat).minus(pit).toString();
 const rows=[
  {label:'1. Doanh thu thuần · Net Revenue',value:revenue,note:'Phiếu bán đã chốt sau giảm trừ'},
  {label:'2. Giá vốn hàng bán · COGS',value:costs?.food_vnd??null,note:'Chi phí vật tư theo phiếu xuất SX đã ghi nhận'},
  {label:'3. Lợi nhuận gộp · Gross Profit',value:gross,note:'Doanh thu thuần − giá vốn'},
  {label:'4. Chi phí nhân sự · Labor Cost (SX + VP + bán hàng)',value:costs?.staff_vnd??null,note:'Tổng lương ước tính theo ca đã chốt'},
  {label:'5. Chi phí mặt bằng, điện, nước, gas, internet · Fixed Expenses',value:costs?.fixed_vnd??null,note:'Phiếu chi nhóm cố định'},
  {label:'6. Chi phí văn phòng, quản lý · Admin Expenses',value:costs?.office_vnd??null,note:'Phiếu chi nhóm văn phòng'},
  {label:'7. Chi phí marketing · Marketing Expenses',value:costs?.marketing_vnd??null,note:'Phiếu chi nhóm marketing'},
  {label:'8. Chi phí vận chuyển, giao hàng · Delivery Expenses',value:null,note:'Chưa có nhóm chi phí giao hàng riêng'},
  {label:'9. Hao hụt, hủy hàng, hỗ trợ điểm bán · Waste & Support',value:costs?.recovery_vnd??null,note:'Hỗ trợ thu hồi; hao hụt/hủy chưa tách đủ nguồn'},
  {label:'10. Sửa chữa, bảo trì, khấu hao · Maintenance & Depreciation',value:costs?.depreciation_vnd??null,note:'Khấu hao đã ghi nhận; sửa chữa/bảo trì chưa tách riêng'},
  {label:'11. Lợi nhuận hoạt động · Operating Profit',value:operating,note:'PBT + lãi vay + chi phí khác đã ghi nhận'},
  {label:'12. Chi phí lãi vay và tài chính · Financial Expenses',value:costs?.interest_paid_vnd??null,note:'Lãi vay đã ghi nhận; không gồm trả gốc'},
  {label:'13. Thu nhập/chi phí khác · Other Income/Expenses',value:costs?.other_vnd??null,note:'Chi phí khác; chưa có nguồn thu nhập khác riêng'},
  {label:'14. Lợi nhuận trước thuế · PBT',value:pbt,note:'Doanh thu thuần − toàn bộ chi phí đã ghi nhận, gồm lãi vay'},
  {label:'15. Thuế giá trị gia tăng · GTGT (3%)',value:vat,note:'PBT × 3% theo phương pháp tính trên doanh thu đã chọn'},
  {label:'16. Thuế thu nhập cá nhân · TNCN (1,5%)',value:pit,note:'(PBT − GTGT) × 1,5% theo phương pháp tính trên doanh thu đã chọn'},
  {label:'17. Lợi nhuận sau thuế · PAT / Net Profit',value:pat,note:'PBT − GTGT − TNCN'},
  {label:'18. Tỷ suất lợi nhuận sau thuế · Net Profit Margin',value:pct(pat,revenue),note:'PAT ÷ doanh thu thuần'},
 ];
 const balances=cashQuery.data?.options.balances??[];
 const balance=(kind:'cash'|'bank')=>{if(cashQuery.isError||!balances.length)return null;const selected=balances.filter(row=>row.kind===kind);return selected.length&&selected.every(row=>row.balance_vnd!=null)?selected.reduce((total,row)=>total.plus(row.balance_vnd!),new Decimal(0)).toString():null;};
 const exportExcel=async()=>{setExporting(true);setExportError(null);try{const exportRows=rows.map(row=>{const isMargin=row.label.startsWith('18.');return {label:row.label,amount:isMargin?null:row.value,revenueRatio:isMargin?row.value:pct(row.value,revenue),note:row.note};});const blob=await createExecutiveFinanceWorkbook({start:range.start,end:range.end,rows:exportRows,cashBalance:balance('cash'),bankBalance:balance('bank')});downloadExecutiveFinanceWorkbook(blob,range.start,range.end);}catch{setExportError('Không tạo được file Excel. Vui lòng thử lại.');}finally{setExporting(false);}};
 return <section className="v16-shell executive-report">
  <nav className="v8-tabs" aria-label="Dashboard điều hành" style={{marginBottom:4}}><Link href="/app/opsdashboard" style={{display:'inline-flex',alignItems:'center',padding:'10px 14px',border:'1px solid #dfe7ef',borderRadius:10,background:'#f5f8fb',color:'#597086',fontWeight:750,fontSize:12,textDecoration:'none'}}>Dashboard vận hành</Link><Link href="/app/reports" aria-current="page" style={{display:'inline-flex',alignItems:'center',padding:'10px 14px',border:'1px solid #193b54',borderRadius:10,background:'#fff',color:'#193b54',fontWeight:800,fontSize:12,textDecoration:'none',boxShadow:'0 0 0 3px #dcecf6'}}>Báo cáo điều hành</Link></nav>
  <header className="v16-hero"><div><div className="v16-eyebrow">CHIFAA / BÁO CÁO ĐIỀU HÀNH</div><h2>Báo cáo kết quả kinh doanh</h2><p>Tổng hợp theo chứng từ đã ghi nhận · {showDate(range.start)} — {showDate(range.end)}</p></div><button className="v16-btn" disabled={exporting||!report} onClick={()=>void exportExcel()}>{exporting?'Đang xuất Excel…':'↓ Xuất file Excel'}</button></header>
  <div className="v16-filter"><label>Ngày tham chiếu <input type="date" value={date} onChange={event=>setDate(event.target.value)}/></label><div className="v16-filtergroup">{(['day','week','month','quarter','year'] as Mode[]).map((item,index)=><button key={item} className={`v16-btn${mode===item?' selected':''}`} onClick={()=>setMode(item)}>{['Ngày','Tuần','Tháng','Quý','Năm'][index]}</button>)}</div><button className="v16-btn" disabled={query.isFetching} onClick={()=>void query.refetch()}>{query.isFetching?'Đang tải…':'Làm mới'}</button><span>Kỳ: <b>{showDate(range.start)} — {showDate(range.end)}</b></span></div>
  {query.isError?<ToastNotice message={query.error.message} tone="error"/>:<div className="v16-banner"><b>DỮ LIỆU TỪ CÁC PHÂN HỆ</b><br/>{query.isFetching?'Đang tổng hợp chứng từ…':report?.costs_complete?'Đã tải đủ nguồn chi phí để tính lợi nhuận':'Doanh thu và từng nhóm chi phí hiển thị theo mức dữ liệu sẵn có'} · Cập nhật {report?.updated_at?new Date(report.updated_at).toLocaleTimeString('vi-VN'):'—'}</div>}
  {exportError&&<ToastNotice message={exportError} tone="error"/>}
  <div className="v16-section"><div><h3>Bảng kết quả kinh doanh · trình bày theo chiều dọc</h3><p>Đơn vị VND · Các tỷ lệ tính trên doanh thu thuần · Thiếu nguồn được ghi rõ.</p></div></div>
  <div className="v16-panel" style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse',minWidth:920}}><thead><tr>{['STT · Hạng mục','Số tiền (VND)','% doanh thu thuần','Nguồn / ghi chú'].map((heading,index)=><th key={heading} style={{textAlign:index===1||index===2?'right':'left',padding:12,background:'#173349',color:'#fff'}}>{heading}</th>)}</tr></thead><tbody>{rows.map(row=>{const margin=row.label.startsWith('18.');const ratio=margin?row.value:pct(row.value,revenue);const highlight=/^(3|11|14|17)\./.test(row.label);return <tr key={row.label} style={{borderTop:'1px solid #e8edf2',background:highlight?'#eaf3f7':undefined}}><td style={{padding:'11px 12px',fontWeight:highlight?750:500}}>{row.label}</td><td style={{padding:'11px 12px',textAlign:'right',fontWeight:650,whiteSpace:'nowrap'}}>{margin?row.value==null?'—':`${formatNumber(row.value)}%`:money(row.value)}</td><td style={{padding:'11px 12px',textAlign:'right',whiteSpace:'nowrap'}}>{ratio==null?'—':`${formatNumber(ratio)}%`}</td><td style={{padding:'11px 12px',fontSize:12,color:'#687c8f'}}>{row.note}</td></tr>})}</tbody></table></div>
  <div className="v16-cashgrid"><article className="v16-kpi"><small>Số dư tiền mặt đến ngày tham chiếu</small><strong>{money(balance('cash'))}</strong></article><article className="v16-kpi"><small>Số dư chuyển khoản / ngân hàng</small><strong>{money(balance('bank'))}</strong></article></div>
  <p className="v16-note">GTGT = PBT × 3%; TNCN = (PBT − GTGT) × 1,5%; PAT = PBT − GTGT − TNCN. VAT không được trừ lần thứ hai. Số dư tiền mặt/ngân hàng là dòng tiền riêng, không cộng vào P&amp;L.</p>
 </section>;
}
