'use client';
import {PeriodComparison,type PeriodFigures} from './period-comparison';
import {useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {useQuery} from '@tanstack/react-query';
import Decimal from 'decimal.js';
import {ToastNotice} from '@/components/feedback';
import {browserSupabase} from '@/lib/supabase/browser';
import {formatNumber,formatVndCurrency} from '@/lib/format';
import {createExecutiveFinanceWorkbook,downloadExecutiveFinanceWorkbook} from './executive-finance-excel';
import {PayrollAdvanceEvidence} from './payroll-advance-evidence';
import {calculateManagementTaxes,taxNote} from './management-tax';
import {formatWasteSupportEvidence,useWasteSupportEvidence} from './waste-support-evidence';

type Mode='day'|'week'|'month'|'quarter'|'year';
type FinanceRange=PeriodFigures & {start:string;end:string;costs_complete:boolean;updated_at:string};
type CashWorkspace={options:{balances:{kind:'cash'|'bank';balance_vnd:string|null}[]}};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const move=(date:string,days:number)=>{const d=new Date(`${date}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
const rangeFor=(date:string,mode:Mode)=>{const d=new Date(`${date}T00:00:00Z`);let start=date,end=date;if(mode==='week'){start=move(date,-((d.getUTCDay()+6)%7));end=move(start,6);}if(mode==='month'){start=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)).toISOString().slice(0,10);end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).toISOString().slice(0,10);}if(mode==='quarter'){const m=Math.floor(d.getUTCMonth()/3)*3;start=new Date(Date.UTC(d.getUTCFullYear(),m,1)).toISOString().slice(0,10);end=new Date(Date.UTC(d.getUTCFullYear(),m+3,0)).toISOString().slice(0,10);}if(mode==='year'){start=`${d.getUTCFullYear()}-01-01`;end=`${d.getUTCFullYear()}-12-31`;}return {start,end};};
const showDate=(value:string)=>value.split('-').reverse().join('/');
const splitLabel=(label:string)=>{const index=label.indexOf(' · ');return index<0?[label,'']:[label.slice(0,index),label.slice(index+3)];};
const money=(value:string|null)=>value==null?'Chưa đủ dữ liệu':`${formatVndCurrency(value)} đ`;
const pct=(value:string|null,revenue:string|null)=>value==null||revenue==null||new Decimal(revenue).lte(0)?null:new Decimal(value).div(revenue).mul(100).toDecimalPlaces(2).toString();

function DepreciationEvidence({userId,start,end}:{userId:string;start:string;end:string}){
 const query=useQuery({queryKey:[userId,'executive-depreciation-evidence',start,end],enabled:!!start&&!!end,staleTime:30_000,queryFn:async({signal})=>{
  const entries:{id:string;asset_id:string;period_start:string;amount_vnd:string|number}[]=[];
  for(let offset=0;;offset+=500){const {data,error}=await browserSupabase().from('depreciation_entries').select('id,asset_id,period_start,amount_vnd').gte('period_start',start).lte('period_start',end).order('period_start',{ascending:true}).order('asset_id',{ascending:true}).range(offset,offset+499).abortSignal(signal);if(error)throw new Error('Không tải được bút toán khấu hao theo kỳ. Kiểm tra quyền Tài sản.');const page=(data??[]) as typeof entries;entries.push(...page);if(page.length<500)break;}
  const assets=new Map<string,{code:string;name:string}>();for(let offset=0;offset<entries.length;offset+=100){const ids=[...new Set(entries.slice(offset,offset+100).map(row=>row.asset_id))];const {data,error}=await browserSupabase().from('fixed_assets').select('id,code,name').in('id',ids).abortSignal(signal);if(error)throw new Error('Không tải được tên tài sản của bút toán khấu hao.');for(const asset of (data??[]) as {id:string;code:string;name:string}[])assets.set(asset.id,{code:asset.code,name:asset.name});}
  return {entries,assets:Object.fromEntries(assets)};
 }});
 const entries=query.data?.entries??[],assetMap=query.data?.assets??{},total=entries.reduce((sum,row)=>sum.plus(String(row.amount_vnd)),new Decimal(0));
 return <details className="exec-source-details"><summary>Xem bút toán khấu hao trong kỳ</summary>{query.isPending?<small>Đang tải bút toán khấu hao…</small>:query.isError?<ToastNotice message={query.error.message} tone="error"/>:entries.length===0?<small>Không có bút toán khấu hao trong kỳ hoặc tài khoản chưa có quyền Tài sản.</small>:<div className="table-wrap"><table><thead><tr><th>Kỳ khấu hao</th><th>Mã / tài sản</th><th>Mã bút toán</th><th>Số tiền</th></tr></thead><tbody>{entries.map(row=>{const asset=assetMap[row.asset_id];return <tr key={row.id}><td>{showDate(row.period_start)}</td><td>{asset?`${asset.code} · ${asset.name}`:row.asset_id.slice(0,8)}</td><td title={row.id}>{row.id.slice(0,8)}</td><td>{money(String(row.amount_vnd))}</td></tr>;})}</tbody><tfoot><tr><th colSpan={3}>Tổng bút toán đã lọc ({entries.length})</th><th>{money(total.toString())}</th></tr></tfoot></table></div>}</details>;
}

export function ExecutiveReport({userId}:{userId:string}){
 const search=useSearchParams();
 const [date,setDate]=useState(()=>/^\d{4}-\d\d-\d\d$/.test(search.get('date')??'')?search.get('date')!:today()),[mode,setMode]=useState<Mode>(()=>['day','week','month','quarter','year'].includes(search.get('mode')??'')?search.get('mode') as Mode:'month'),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState<string|null>(null);
 const range=rangeFor(date,mode);
 const query=useQuery({queryKey:[userId,'executive-report',range.start,range.end],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('executive_finance_summary',{p_start:range.start,p_end:range.end}).abortSignal(signal);if(error)throw new Error('Không tải được báo cáo theo kỳ. Kiểm tra migration báo cáo điều hành và quyền nguồn dữ liệu.');return data as FinanceRange;}});
 const wasteEvidenceQuery=useWasteSupportEvidence(userId,range.start,range.end);
 const cashQuery=useQuery({queryKey:[userId,'executive-report-cash',date],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('entry_workspace',{p_module:'cash',p_date:date}).abortSignal(signal);if(error)throw new Error('Không tải được số dư Sổ quỹ.');return data as CashWorkspace;}});
 const report=query.data,revenue=report?.sales_revenue_vnd??null,costs=report?.costs;
 const pbt=report?.costs_complete?report.revenue_after_costs_vnd:null;
 const deliveryCost=costs?.delivery_vnd??null;
 const hasMaintenanceField=costs!=null&&'maintenance_vnd' in costs;
 const maintenanceAndDepreciation=costs?.depreciation_vnd==null||(hasMaintenanceField&&costs.maintenance_vnd==null)?null:new Decimal(costs.depreciation_vnd).plus(costs.maintenance_vnd??'0').toString();
 const hasFinancialField=costs!=null&&'financial_vnd' in costs;
 const financialExpenses=costs?.interest_paid_vnd==null||(hasFinancialField&&costs.financial_vnd==null)?null:new Decimal(costs.interest_paid_vnd).plus(costs.financial_vnd??'0').toString();
 const operating=pbt!=null&&financialExpenses!=null&&costs?.other_vnd!=null?new Decimal(pbt).plus(financialExpenses).plus(costs.other_vnd).toString():null;
 const gross=revenue!=null&&costs?.food_vnd!=null?new Decimal(revenue).minus(costs.food_vnd).toString():null;
 const {vat,personalIncomeTax:pit,pat}=calculateManagementTaxes(pbt,revenue,report?.tax_months);
 const rows=[
  {label:'1. Doanh thu thuần · Net Revenue',value:revenue,note:'Phiếu bán đã chốt sau giảm trừ'},
  {label:'2. Giá vốn theo sản xuất',value:costs?.food_vnd??null,note:'Phiếu xuất sản xuất đã chốt, theo đơn giá trên từng dòng.'},
  {label:'3. Lợi nhuận gộp',value:gross,note:'Doanh thu thuần − giá vốn sản xuất'},
  {label:'4. Chi phí nhân sự · Labor Cost (SX + VP + bán hàng)',value:costs?.staff_vnd??null,note:'Theo kỳ làm việc và phụ cấp. Tiền ứng theo dõi riêng.'},
  {label:'4a. Tiền ứng lương đã chi',value:costs?.advance_vnd??null,note:'Chỉ để đối chiếu dòng tiền, không cộng vào chi phí'},
  {label:'5. Chi phí mặt bằng, điện, nước, gas, internet · Fixed Expenses',value:costs?.fixed_vnd??null,note:'Phiếu đã phân loại và khoản phân bổ tháng'},
  {label:'6. Chi phí văn phòng, quản lý · Admin Expenses',value:costs?.office_vnd??null,note:'Phiếu chi nhóm văn phòng'},
  {label:'7. Chi phí marketing · Marketing Expenses',value:costs?.marketing_vnd??null,note:'Phiếu chi nhóm marketing'},
  {label:'8. Chi phí vận chuyển, giao hàng · Delivery Expenses',value:deliveryCost,note:'Phiếu chi nhóm vận chuyển, giao hàng'},
  {label:'9. Hao hụt, hủy hàng, hỗ trợ điểm bán · Waste & Support',value:costs?.recovery_vnd??null,note:formatWasteSupportEvidence(wasteEvidenceQuery.data,costs?.recovery_vnd)},
  {label:'10. Thiết bị, sửa chữa, bảo trì, khấu hao · Maintenance & Depreciation',value:maintenanceAndDepreciation,note:'Phiếu chi sửa chữa, bảo trì + khấu hao đã ghi nhận'},
  {label:'11. Lợi nhuận hoạt động · Operating Profit',value:operating,note:'PBT + tài chính + thu/chi khác đã ghi nhận'},
  {label:'12. Chi phí lãi vay và tài chính · Financial Expenses',value:financialExpenses,note:'Lãi vay + phiếu chi tài chính; không gồm trả gốc'},
  {label:'13. Thu nhập/chi phí khác · Other Income/Expenses',value:costs?.other_vnd??null,note:'Chi phí khác không gồm nhập hàng. Chưa tách riêng thu nhập khác.'},
  {label:'14. Lợi nhuận trước thuế · PBT',value:pbt,note:'Doanh thu thuần − toàn bộ chi phí đã ghi nhận, gồm lãi vay'},
  {label:'15. Thuế giá trị gia tăng · GTGT tạm tính',value:vat,note:'Doanh thu × 3% sau miễn, giảm'},
  {label:'16. Thuế thu nhập cá nhân · TNCN tạm tính',value:pit,note:'Phần doanh thu vượt ngưỡng × 1,5% sau giảm'},
  {label:'17. Lợi nhuận sau thuế · PAT / Net Profit',value:pat,note:'PBT − GTGT − TNCN'},
  {label:'18. Tỷ suất lợi nhuận sau thuế · Net Profit Margin',value:pct(pat,revenue),note:'PAT ÷ doanh thu thuần'},
 ];
 const balances=cashQuery.data?.options.balances??[];
 const balance=(kind:'cash'|'bank')=>{if(cashQuery.isError||!balances.length)return null;const selected=balances.filter(row=>row.kind===kind);return selected.length&&selected.every(row=>row.balance_vnd!=null)?selected.reduce((total,row)=>total.plus(row.balance_vnd!),new Decimal(0)).toString():null;};
 const exportExcel=async()=>{setExporting(true);setExportError(null);try{const exportRows=rows.map(row=>{const isMargin=row.label.startsWith('18.');return {label:row.label,amount:isMargin?null:row.value,revenueRatio:isMargin?row.value:pct(row.value,revenue),note:row.note};});for(const [label,value] of [['Tổng chi phí thuộc kỳ',report?.cost_total_vnd],['Thực thu',report?.cash_in_vnd],['Thực chi',report?.cash_out_vnd],['Chênh lệch thu − chi',report?.cash_net_vnd]] as const)exportRows.push({label,amount:value??null,revenueRatio:null,note:label.startsWith('Tổng')?'Theo kỳ ghi nhận':'Theo ngày giao dịch, loại số dư đầu kỳ và kiểm quỹ'});exportRows.push({label:'Chi phí hoạt động, gồm lãi vay',amount:report?.cost_total_vnd!=null&&costs?.food_vnd!=null?new Decimal(report.cost_total_vnd).minus(costs.food_vnd).toString():null,revenueRatio:null,note:'Tổng trước thuế trừ giá vốn sản xuất'},{label:'Tổng chi phí gồm giá vốn và thuế',amount:report?.cost_total_vnd!=null&&vat!=null&&pit!=null?Decimal.sum(report.cost_total_vnd,vat,pit).toString():null,revenueRatio:null,note:taxNote},{label:'Khoản cần đối chiếu',amount:null,revenueRatio:null,note:[report?.estimated_count&&report.estimated_count+' khoản tạm tính',report?.pending_loans&&report.pending_loans+' khoản vay chưa tách',report?.unconfirmed_expenses&&report.unconfirmed_expenses+' phiếu chưa tách kỳ'].filter(Boolean).join(' · ')||'Xem nguồn và kỳ ghi nhận trên ứng dụng'});const blob=await createExecutiveFinanceWorkbook({start:range.start,end:range.end,rows:exportRows,cashBalance:balance('cash'),bankBalance:balance('bank')});downloadExecutiveFinanceWorkbook(blob,range.start,range.end);}catch{setExportError('Không tạo được file Excel. Vui lòng thử lại.');}finally{setExporting(false);}};
 return <section className="v16-shell executive-report">
  <header className="v16-hero"><div><div className="v16-eyebrow">CHIFAA / BÁO CÁO ĐIỀU HÀNH</div><h2>Báo cáo kết quả kinh doanh</h2><p>Tổng hợp theo chứng từ đã ghi nhận · {showDate(range.start)} — {showDate(range.end)}</p></div><button className="v16-btn" disabled={exporting||!report} onClick={()=>void exportExcel()}>{exporting?'Đang xuất Excel…':'↓ Xuất file Excel'}</button></header>
  <div className="v16-filter exec-filter"><label>Ngày tham chiếu <input type="date" value={date} onChange={event=>setDate(event.target.value)}/></label><div className="v16-filtergroup">{(['day','week','month','quarter','year'] as Mode[]).map((item,index)=><button key={item} type="button" aria-pressed={mode===item} className={`v16-btn${mode===item?' selected':''}`} onClick={()=>setMode(item)}>{['Ngày','Tuần','Tháng','Quý','Năm'][index]}</button>)}</div><button className="v16-btn" disabled={query.isFetching} onClick={()=>void query.refetch()}>{query.isFetching?'Đang tải…':'Làm mới'}</button><span>Kỳ: <b>{showDate(range.start)} — {showDate(range.end)}</b></span></div>
  {query.isError?<ToastNotice message={query.error.message} tone="error"/>:<div className="v16-banner"><b>DỮ LIỆU TỪ CÁC PHÂN HỆ</b><br/>{query.isFetching?'Đang tổng hợp chứng từ…':report?.costs_complete?'Đã tổng hợp chi phí theo nguồn hiện có':'Doanh thu và từng nhóm chi phí hiển thị theo mức dữ liệu sẵn có'} · Cập nhật {report?.updated_at?new Date(report.updated_at).toLocaleTimeString('vi-VN'):'—'}</div>}
  <PeriodComparison key={range.start+range.end} userId={userId} start={range.start} end={range.end} report={report}/>
  {exportError&&<ToastNotice message={exportError} tone="error"/>}
  <div className="v16-section exec-section"><div><h3>Bảng kết quả kinh doanh · trình bày theo chiều dọc</h3><p>Đơn vị VND · Các tỷ lệ tính trên doanh thu thuần · Thiếu nguồn được ghi rõ.</p></div></div>
  <div className="v16-panel exec-table-wrap"><table className="exec-table"><thead><tr><th>STT · Hạng mục</th><th className="num">Số tiền (VND)</th><th className="num">% doanh thu thuần</th><th>Nguồn / ghi chú</th></tr></thead><tbody>{rows.map(row=>{const margin=row.label.startsWith('18.');const ratio=margin?row.value:pct(row.value,revenue);const key=/^(3|11|14|17)\./.test(row.label),final=row.label.startsWith('17.'),sub=row.label.startsWith('4a.');const [vi,en]=splitLabel(row.label);const amount=margin?row.value==null?null:`${formatNumber(row.value)}%`:row.value==null?null:money(row.value);const negative=!margin&&row.value!=null&&new Decimal(row.value).lt(0);const rowId=row.label.startsWith('3.')?'gross-profit':row.label.startsWith('4.')?'labor-cost':row.label.startsWith('10.')?'maintenance-depreciation':row.label.startsWith('11.')?'operating-profit':row.label.startsWith('14.')?'pbt':row.label.startsWith('15.')?'vat':row.label.startsWith('16.')?'pit':row.label.startsWith('17.')?'pat':margin?'net-profit-margin':undefined;return <tr id={rowId} key={row.label} className={[key?'is-key':'',final?'is-final':'',sub?'is-sub':''].filter(Boolean).join(' ')||undefined}><td className="exec-label"><span>{vi}</span>{en&&<small>{en}</small>}</td><td className={`num exec-amount${amount==null?' is-missing':''}${negative?' is-negative':''}`} data-label="Số tiền">{amount??'Chưa đủ dữ liệu'}</td><td className={`num exec-ratio${ratio==null?' is-missing':''}`} data-label="% DT thuần">{ratio==null?'—':`${formatNumber(ratio)}%`}</td><td className="exec-note">{row.note}{sub&&<PayrollAdvanceEvidence start={range.start} end={range.end} expected={costs?.advance_vnd}/>} {row.label.startsWith('10.')&&<DepreciationEvidence userId={userId} start={range.start} end={range.end}/>}</td></tr>})}</tbody></table></div>
  <div className="v16-cashgrid exec-cashgrid"><article className="v16-kpi"><small>Số dư tiền mặt đến ngày tham chiếu</small><strong>{money(balance('cash'))}</strong></article><article className="v16-kpi"><small>Số dư chuyển khoản / ngân hàng</small><strong>{money(balance('bank'))}</strong></article></div>
  <p className="v16-note exec-footnote">{taxNote} Số dư tiền mặt/ngân hàng là dòng tiền riêng, không cộng vào P&amp;L.</p>
 </section>;
}
