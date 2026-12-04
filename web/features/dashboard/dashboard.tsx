'use client';
import {ToastNotice} from '@/components/feedback';
import Link from 'next/link';
import {useQuery} from '@tanstack/react-query';
import {useState} from 'react';
import Decimal from 'decimal.js';
import {Icon} from '@/components/icons';
import {browserSupabase} from '@/lib/supabase/browser';
import {formatNumber,formatVndCurrency} from '@/lib/format';
import {loadFoodCostReport} from './food-cost-report';
import {createExecutiveFinanceWorkbook,downloadExecutiveFinanceWorkbook} from './executive-finance-excel';

type Snapshot={
 date:string;net_revenue_vnd:string|null;revenue_yesterday_vnd:string|null;received_vnd:string|null;
 produced:string|null;production_hours:string|null;cash_balance_vnd:string|null;food_cost_vnd:string|null;
 production_labor_estimate_vnd:string|null;office_expense_vnd:string|null;fixed_expense_vnd:string|null;
 marketing_expense_vnd:string|null;recovery_expense_vnd:string|null;other_expense_vnd:string|null;depreciation_vnd:string|null;revenue_target_daily_vnd:string|null;
 cost_total_vnd:string|null;revenue_after_costs_vnd:string|null;costs_complete:boolean;
 targets:Record<string,string>;inventory_low_count:number|null;inventory_unknown_count:number|null;updated_at:string;completeness:string;
};
type FinanceRange={start:string;end:string;days:Snapshot[];sales_revenue_vnd:string|null;cost_total_vnd:string|null;revenue_after_costs_vnd:string|null;costs_complete:boolean;costs:Record<string,string|null>};
type CashWorkspace={options:{balances:{kind:'cash'|'bank';balance_vnd:string|null}[]}};
type Mode='day'|'week'|'month'|'quarter'|'year';
const shiftDate=(date:string,days:number)=>{const d=new Date(`${date}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
const getRange=(date:string,mode:Mode)=>{const d=new Date(`${date}T00:00:00Z`);let start=date,end=date;if(mode==='week'){const delta=(d.getUTCDay()+6)%7;start=shiftDate(date,-delta);end=shiftDate(start,6);}if(mode==='month'){start=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)).toISOString().slice(0,10);end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).toISOString().slice(0,10);}if(mode==='quarter'){const m=Math.floor(d.getUTCMonth()/3)*3;start=new Date(Date.UTC(d.getUTCFullYear(),m,1)).toISOString().slice(0,10);end=new Date(Date.UTC(d.getUTCFullYear(),m+3,0)).toISOString().slice(0,10);}if(mode==='year'){start=`${d.getUTCFullYear()}-01-01`;end=`${d.getUTCFullYear()}-12-31`;}return {start,end};};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const money=(value:string|null|undefined)=>value==null?null:`${formatVndCurrency(value)} đ`;
const percent=(amount:string|null|undefined,base:string|null|undefined)=>{
 if(amount==null||base==null||Number(base)<=0)return null;
 return Number(amount)/Number(base)*100;
};
const showPercent=(value:number|null)=>value==null?'—':`${formatNumber(value,1)}%`;
const targetPercent=(targets:Record<string,string>|undefined,key:string)=>targets?.[key]==null?null:Number(targets[key]);
export function Dashboard({userId}:{userId:string}) {
 const [date,setDate]=useState(today),[mode,setMode]=useState<Mode>('month'),[exporting,setExporting]=useState(false),[exportError,setExportError]=useState<string|null>(null);
 const range=getRange(date,mode);
 const query=useQuery({queryKey:[userId,'dashboard',date],enabled:!!date,queryFn:async({signal})=>{
  const {data,error}=await browserSupabase().rpc('dashboard_summary',{p_date:date}).abortSignal(signal);
  if(error)throw new Error('Không thể tải tổng quan. Kiểm tra quyền truy cập hoặc trạng thái database.');
  return data as Snapshot;
 }});
 const foodQuery=useQuery({queryKey:[userId,'food-cost-report',date,date],enabled:!!date,queryFn:({signal})=>loadFoodCostReport(date,date,signal),staleTime:30_000});
 const financeQuery=useQuery({queryKey:[userId,'executive-finance-period',range.start,range.end],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('dashboard_period_summary',{p_start:range.start,p_end:range.end}).abortSignal(signal);if(error)throw new Error('Không tải được báo cáo kết quả kinh doanh theo kỳ.');return data as FinanceRange;}});
 const cashWorkspaceQuery=useQuery({queryKey:[userId,'executive-cash-balances',date],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('entry_workspace',{p_module:'cash',p_date:date}).abortSignal(signal);if(error)throw new Error('Không tải được số dư theo tài khoản.');return data as CashWorkspace;}});
 const data=query.data;
 const food=foodQuery.data?.totals;
 const foodRatio=food?.complete?percent(food.food_cost_vnd,food.revenue_vnd):null;
 const laborRatio=percent(data?.production_labor_estimate_vnd,data?.net_revenue_vnd);
 const revenueTarget=data?.revenue_target_daily_vnd;
 const revenueProgress=percent(data?.net_revenue_vnd,revenueTarget);
 const finance=financeQuery.data,financeRevenue=finance?.sales_revenue_vnd??null,financeCosts=finance?.costs,financeComplete=finance?.costs_complete===true;
 const grossProfit=financeRevenue!=null&&financeComplete&&financeCosts?.food_vnd!=null?new Decimal(financeRevenue).minus(financeCosts.food_vnd).toString():null;
 const pbt=financeComplete?finance?.revenue_after_costs_vnd??null:null;
 const operatingProfit=pbt!=null&&financeCosts?.interest_paid_vnd!=null&&financeCosts.other_vnd!=null?new Decimal(pbt).plus(financeCosts.interest_paid_vnd).plus(financeCosts.other_vnd).toString():null;
 const vatTax=pbt==null?null:new Decimal(pbt).mul('0.03').toDecimalPlaces(0).toString();
 const afterVat=pbt==null||vatTax==null?null:new Decimal(pbt).minus(vatTax).toString();
 const personalIncomeTax=afterVat==null?null:new Decimal(afterVat).mul('0.015').toDecimalPlaces(0).toString();
 const pat=afterVat==null||personalIncomeTax==null?null:new Decimal(afterVat).minus(personalIncomeTax).toString();
 const financeRatio=(value:string|null)=>value==null||financeRevenue==null||new Decimal(financeRevenue).lte(0)?null:new Decimal(value).div(financeRevenue).mul(100).toDecimalPlaces(1).toString();
 const moneyRows=[
  ['1. Doanh thu thuần · Net Revenue',financeRevenue,'Phiếu bán đã chốt sau giảm trừ'],
  ['2. Giá vốn hàng bán · COGS',financeComplete?financeCosts?.food_vnd??null:null,'Chi phí vật tư theo phiếu xuất SX đã ghi nhận'],
  ['3. Lợi nhuận gộp · Gross Profit',grossProfit,'Doanh thu thuần − giá vốn'],
  ['4. Chi phí nhân sự · Labor Cost (SX + VP + bán hàng)',financeComplete?financeCosts?.staff_vnd??null:null,'Tổng lương ước tính theo ca đã chốt'],
  ['5. Chi phí mặt bằng, điện, nước, gas, internet · Fixed Expenses',financeComplete?financeCosts?.fixed_vnd??null:null,'Phiếu chi nhóm cố định'],
  ['6. Chi phí văn phòng, quản lý · Admin Expenses',financeComplete?financeCosts?.office_vnd??null:null,'Phiếu chi nhóm văn phòng'],
  ['7. Chi phí marketing · Marketing Expenses',financeComplete?financeCosts?.marketing_vnd??null:null,'Phiếu chi nhóm marketing'],
  ['8. Chi phí vận chuyển, giao hàng · Delivery Expenses',null,'Chưa có nhóm chi phí giao hàng riêng'],
  ['9. Hao hụt, hủy hàng, hỗ trợ điểm bán · Waste & Support',financeComplete?financeCosts?.recovery_vnd??null:null,'Hỗ trợ thu hồi; hao hụt/hủy chưa tách đủ nguồn'],
  ['10. Sửa chữa, bảo trì, khấu hao · Maintenance & Depreciation',financeComplete?financeCosts?.depreciation_vnd??null:null,'Khấu hao đã ghi nhận; sửa chữa/bảo trì chưa tách riêng'],
  ['11. Lợi nhuận hoạt động · Operating Profit',operatingProfit,'PBT + lãi vay + chi phí khác đã ghi nhận'],
  ['12. Chi phí lãi vay và tài chính · Financial Expenses',financeComplete?financeCosts?.interest_paid_vnd??null:null,'Lãi vay đã ghi nhận; không gồm trả gốc'],
  ['13. Thu nhập/chi phí khác · Other Income/Expenses',financeComplete?financeCosts?.other_vnd??null:null,'Chi phí khác đã ghi nhận; chưa có nguồn thu nhập khác riêng'],
  ['14. Lợi nhuận trước thuế · PBT',pbt,'Doanh thu thuần − toàn bộ chi phí đã ghi nhận − lãi vay'],
  ['15. Thuế giá trị gia tăng · GTGT (3%)',vatTax,'PBT × 3% theo phương pháp tính trên doanh thu đã chọn'],
  ['16. Thuế thu nhập cá nhân · TNCN (1,5%)',personalIncomeTax,'(PBT − GTGT) × 1,5% theo phương pháp tính trên doanh thu đã chọn'],
  ['17. Lợi nhuận sau thuế · PAT / Net Profit',pat,'PBT − GTGT − TNCN'],
  ['18. Tỷ suất lợi nhuận sau thuế · Net Profit Margin',financeRatio(pat),'PAT ÷ doanh thu thuần'],
 ] as const;
 const balances=cashWorkspaceQuery.data?.options.balances??[];
 const balanceByKind=(kind:'cash'|'bank')=>{if(cashWorkspaceQuery.isError||!balances.length)return null;const rows=balances.filter(account=>account.kind===kind);return rows.length&&rows.every(account=>account.balance_vnd!=null)?rows.reduce((total,account)=>total.plus(account.balance_vnd!),new Decimal(0)).toString():null;};
 const exportFinance=async()=>{setExporting(true);setExportError(null);try{const rows=moneyRows.map(([label,value,note])=>{const isMargin=label.startsWith('18.');return {label,amount:isMargin?null:value,revenueRatio:isMargin?value:financeRatio(value),note};});const blob=await createExecutiveFinanceWorkbook({start:range.start,end:range.end,rows,cashBalance:balanceByKind('cash'),bankBalance:balanceByKind('bank')});downloadExecutiveFinanceWorkbook(blob,range.start,range.end);}catch{setExportError('Không thể tạo file Excel. Vui lòng thử lại.');}finally{setExporting(false);}};
 const ratios=[
  {label:'Food cost',value:foodRatio,target:targetPercent(data?.targets,'foodCost'),note:'Chi phí nguyên liệu theo phiếu xuất sản xuất đã ghi nhận.'},
  {label:'Nhân sự sản xuất',value:laborRatio,target:targetPercent(data?.targets,'productionLabor'),note:'Ước tính theo ca SX đã chốt và mức lương tại thời điểm chấm công.'},
  {label:'Quản lý & văn phòng',value:percent(data?.office_expense_vnd,data?.net_revenue_vnd),target:targetPercent(data?.targets,'managementLabor'),note:'Chi phí văn phòng đã ghi nhận trong ngày.'},
  {label:'Chi phí cố định',value:percent(data?.fixed_expense_vnd,data?.net_revenue_vnd),target:targetPercent(data?.targets,'fixedRate'),note:'Chi phí cố định đã ghi nhận trong ngày.'},
  {label:'Khấu hao',value:percent(data?.depreciation_vnd,data?.net_revenue_vnd),target:targetPercent(data?.targets,'depreciationRate'),note:'Bút toán khấu hao đã ghi nhận trong kỳ.'},
  {label:'Marketing',value:percent(data?.marketing_expense_vnd,data?.net_revenue_vnd),target:targetPercent(data?.targets,'marketingRate'),note:'Chi phí Marketing đã ghi nhận trong ngày.'},
 ];
 const indicators=[
  {label:'Doanh thu bán hàng sau giảm trừ',actual:money(data?.net_revenue_vnd),target:money(revenueTarget),state:data?.net_revenue_vnd==null?'Chưa đủ dữ liệu':revenueProgress==null?'Chưa có mục tiêu':revenueProgress>=100?'Đạt kế hoạch':'Đang theo dõi'},
  {label:'Food cost theo định mức / doanh thu',actual:foodQuery.isError?'Lỗi tải':showPercent(foodRatio),target:targetPercent(data?.targets,'foodCost')==null?'Chưa đặt':`≤ ${showPercent(targetPercent(data?.targets,'foodCost'))}`,state:foodQuery.isError?'Lỗi tải':foodRatio==null?'Chưa đủ dữ liệu':targetPercent(data?.targets,'foodCost')==null?'Chưa đặt ngưỡng':foodRatio<=Number(data?.targets?.foodCost)?'Trong ngưỡng':'Vượt ngưỡng'},
  {label:'Nhân sự SX / doanh thu',actual:showPercent(laborRatio),target:targetPercent(data?.targets,'productionLabor')==null?'Chưa đặt':`≤ ${showPercent(targetPercent(data?.targets,'productionLabor'))}`,state:laborRatio==null?'Chưa đủ dữ liệu':targetPercent(data?.targets,'productionLabor')==null?'Chưa đặt ngưỡng':laborRatio<=Number(data?.targets?.productionLabor)?'Trong ngưỡng':'Vượt ngưỡng'},
  {label:'Số dư tiền mặt + ngân hàng',actual:money(data?.cash_balance_vnd),target:money(data?.targets?.minCash),state:data?.cash_balance_vnd==null?'Chưa đủ dữ liệu':data.targets?.minCash==null?'Chưa đặt ngưỡng':Number(data.cash_balance_vnd)>=Number(data.targets.minCash)?'Đạt ngưỡng':'Dưới ngưỡng'},
  {label:'Vật tư dưới tồn tối thiểu',actual:data?.inventory_low_count==null?'Chưa đủ dữ liệu':String(data.inventory_low_count),target:'0 mặt hàng',state:data?.inventory_low_count==null?'Chưa đủ dữ liệu':data.inventory_low_count===0?'Đã đối chiếu':'Cần bổ sung'},
 ];
 const alerts=[
  ...(data?.net_revenue_vnd==null?[{title:'Chưa có doanh thu đã chốt trong ngày xem',detail:'Ghi nhận hoặc kiểm tra phiếu doanh thu của ngày này.',href:'/app/sales'}]:[]),
  ...(data?.cash_balance_vnd==null?[{title:'Chưa xác nhận đủ số dư tiền',detail:'Kiểm tra số dư đầu kỳ và các tài khoản quỹ/ngân hàng.',href:'/app/cash'}]:[]),
  ...(data?.inventory_unknown_count!=null&&data.inventory_unknown_count>0?[{title:`${data.inventory_unknown_count} dòng tồn kho chưa có số kiểm kê`,detail:'Chưa xác định được số hiện tại; hệ thống không tự coi là 0.',href:'/app/inventory'}]:[]),
  ...(data?.inventory_low_count!=null&&data.inventory_low_count>0?[{title:`${data.inventory_low_count} mặt hàng dưới mức tồn tối thiểu`,detail:'Mở kho để xem mặt hàng và kho liên quan.',href:'/app/inventory'}]:[]),
  ...(foodRatio==null?[{title:foodQuery.isError?'Không tải được báo cáo Food cost':'Chưa đủ dữ liệu để tính Food cost',detail:'Cần doanh thu món, công thức đã công bố và giá vật tư/quy đổi hợp lệ theo ngày bán.',href:'/app/recipes'}]:[]),
 ];
 return <section className="v16-shell">
  <div className="v16-hero"><div><div className="v16-eyebrow">CHIFAA COMBINE / BÁO CÁO ĐIỀU HÀNH</div><h2>Tổng quan điều hành</h2><p>Dữ liệu thực tế từ chứng từ đã ghi nhận · Thiếu nguồn sẽ hiện chưa đủ dữ liệu</p></div><Link className="v16-btn" href="/app/entry"><Icon name="plus" size={15}/> Nhập liệu</Link></div>
  <div className="v16-filter"><label>Ngày tham chiếu <input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><div className="v16-filtergroup" aria-label="Kỳ báo cáo">{(['day','week','month','quarter','year'] as Mode[]).map((value,index)=><button key={value} className={`v16-btn${mode===value?' selected':''}`} onClick={()=>setMode(value)}>{['Ngày','Tuần','Tháng','Quý','Năm'][index]}</button>)}</div><span>Kỳ: <b>{range.start.split('-').reverse().join('/')} — {range.end.split('-').reverse().join('/')}</b></span></div>
  {query.isError?<ToastNotice message={query.error.message} tone="error"/>:<div className="v16-banner"><b>DỮ LIỆU TRỰC TIẾP TỪ CÁC PHÂN HỆ</b><br/>{query.isFetching?'Đang đối chiếu chứng từ…':data?.completeness??'Chưa xác nhận dữ liệu'} · Cập nhật {data?.updated_at?new Date(data.updated_at).toLocaleTimeString('vi-VN'):'—'}</div>}
  <div className="v16-section"><div><h3>Báo cáo kết quả kinh doanh</h3><p>Đơn vị VND · Các tỷ lệ tính trên doanh thu thuần · Thiếu nguồn được ghi rõ.</p></div><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button className="v16-btn" disabled={exporting||!financeQuery.data||!['month','quarter','year'].includes(mode)} title={!['month','quarter','year'].includes(mode)?'Xuất file hỗ trợ kỳ tháng, quý hoặc năm':''} onClick={()=>void exportFinance()}>{exporting?'Đang xuất Excel…':'Xuất Excel'}</button><Link className="v16-btn" href="/app/targets"><Icon name="settings" size={15}/> Kế hoạch &amp; mục tiêu</Link></div></div>
  {exportError&&<ToastNotice message={exportError} tone="error"/>}
  <div className="v16-panel" style={{overflowX:'auto'}}><table className="v16-finance-table" style={{width:'100%',borderCollapse:'collapse',minWidth:850}}><thead><tr><th style={{textAlign:'left',padding:12}}>STT · Hạng mục</th><th style={{textAlign:'right',padding:12}}>Số tiền (VND)</th><th style={{textAlign:'right',padding:12}}>% doanh thu thuần</th><th style={{textAlign:'left',padding:12}}>Nguồn / ghi chú</th></tr></thead><tbody>{moneyRows.map(([label,value,note])=>{const isMargin=label.startsWith('18.');const ratio=isMargin?value:financeRatio(value);return <tr key={label} style={{borderTop:'1px solid #e8edf2',background:label.startsWith('3.')||label.startsWith('11.')||label.startsWith('14.')||label.startsWith('17.')?'#edf5f8':undefined}}><td style={{padding:'11px 12px',fontWeight:/^(3|11|14|17)\./.test(label)?750:500}}>{label}</td><td style={{padding:'11px 12px',textAlign:'right',fontWeight:650,whiteSpace:'nowrap'}}>{isMargin?value==null?'—':`${formatNumber(value)}%`:value==null?'Chưa đủ dữ liệu':money(value)}</td><td style={{padding:'11px 12px',textAlign:'right',whiteSpace:'nowrap'}}>{isMargin?value==null?'—':`${formatNumber(value)}%`:ratio==null?'—':`${formatNumber(ratio)}%`}</td><td style={{padding:'11px 12px',fontSize:12,color:'#687c8f'}}>{note}</td></tr>})}</tbody></table></div>
  <div className="v16-cashgrid"><article className="v16-kpi"><small>Số dư tiền mặt đến ngày xem</small><strong>{money(balanceByKind('cash'))??'Chưa đủ dữ liệu'}</strong></article><article className="v16-kpi"><small>Số dư chuyển khoản / ngân hàng đến ngày xem</small><strong>{money(balanceByKind('bank'))??'Chưa đủ dữ liệu'}</strong></article></div>
  <div className="v16-section"><div><h3>Cơ cấu chi phí &amp; ngưỡng kiểm soát</h3><p>Tỷ lệ Food cost dùng doanh thu món sau chiết khấu và định mức hiệu lực ngày bán; ngưỡng lấy từ Kế hoạch &amp; mục tiêu.</p></div></div>
  <div className="v16-ratio-grid">{ratios.map(item=>{const exceeded=item.value!=null&&item.target!=null&&item.value>item.target;return <article className={'v16-ratio'+(item.value==null?' unknown':exceeded?' bad':' good')} key={item.label}><div className="v16-ratio-top"><h4>{item.label}</h4><span className={'v16-flag'+(item.value==null?' unknown':exceeded?' bad':' good')}>{item.value==null?'Thiếu dữ liệu':item.target==null?'Chưa đặt ngưỡng':exceeded?'Vượt ngưỡng':'Đang trong ngưỡng'}</span></div><div className="v16-ratio-value"><strong>{showPercent(item.value)}</strong><small>{item.target==null?'Chưa đặt trần':`Trần ${showPercent(item.target)}`}</small></div><div className="v16-progress"><span style={{width:`${item.value==null?'0':Math.min(item.value,100)}%`}}/></div><p>{item.note}</p></article>;})}</div>
  <div className="v16-section"><div><h3>Sản xuất &amp; dòng tiền trong ngày</h3><p>Thu nợ cũ không được cộng vào doanh thu bán hàng trong ngày xem.</p></div></div>
  <div className="stats">{[
   ['Tiền thực nhận',money(data?.received_vnd)],['Sản lượng sản xuất',data?.produced==null?null:`${formatNumber(data.produced)} phần`],
   ['Giờ công sản xuất',data?.production_hours==null?null:`${formatNumber(data.production_hours)} giờ`],
   ['Chi phí nguyên liệu theo phiếu SX',money(data?.food_cost_vnd)],['Lương SX ước tính theo ca',money(data?.production_labor_estimate_vnd)],
  ].map(([label,value])=><article className="stat" key={label}><div><small>{label}</small><strong>{query.isPending?<span className="skeleton-value"/>:value??'—'}</strong><span>{value==null?'Chưa đủ dữ liệu':'Nguồn chứng từ đã ghi nhận'}</span></div></article>)}</div>
  <div className="v16-lower"><section className="v16-panel"><div className="v16-panel-title"><div><h3>Bảng theo dõi chỉ tiêu</h3><small>Theo dữ liệu đã lưu trong ngày xem</small></div></div><div className="v16-indicators">{indicators.map(item=><div className="v16-indicator" key={item.label}><div><b>{item.label}</b><small>Mục tiêu: {item.target??'—'}</small></div><div><b>{item.actual??'—'}</b><span className="v16-flag">{item.state}</span></div></div>)}</div></section>
   <section className="v16-panel"><div className="v16-panel-title"><div><h3>Ưu tiên xử lý &amp; cảnh báo vận hành</h3><small>{alerts.length} mục cần xem</small></div></div>{alerts.length===0?<div className="v16-note">Chưa có cảnh báo từ dữ liệu ngày đang xem.</div>:<div className="v16-alerts">{alerts.map((alert,index)=><div className="v16-alert" key={`${alert.title}-${index}`}><div><b>{alert.title}</b><p>{alert.detail}</p></div><Link className="v16-btn" href={alert.href}>Xem</Link></div>)}</div>}</section></div>
  <div className="v16-note">Food cost trên trang này là giá vốn ước tính từ công thức đã công bố và giá vật tư hiệu lực từng ngày bán, nhân số lượng bán cộng số điểm bán chịu; phần hàng trả không được cộng vào lượng tính giá vốn. Giá vốn xuất sản xuất đã ghi nhận vẫn hiển thị riêng ở trên. Doanh thu, tiền thực nhận, số dư và chi phí là các chỉ tiêu riêng; thiếu nguồn không thay bằng 0.</div>
 </section>;
}
