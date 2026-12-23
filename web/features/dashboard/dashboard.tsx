'use client';
import {PeriodComparison,type PeriodFigures} from './period-comparison';
import {ActionDialog,ToastNotice} from '@/components/feedback';
import Link from 'next/link';
import {useQuery} from '@tanstack/react-query';
import {useState} from 'react';
import Decimal from 'decimal.js';
import {Icon} from '@/components/icons';
import {browserSupabase} from '@/lib/supabase/browser';
import {formatNumber,formatVndCurrency} from '@/lib/format';
import {loadFoodCostReport} from './food-cost-report';
import {buildExecutiveFormula,calculateExecutiveFinanceValues,type ExecutiveFormulaKey} from './executive-card-formulas';

type Snapshot={
 date:string;net_revenue_vnd:string|null;revenue_yesterday_vnd:string|null;received_vnd:string|null;
 produced:string|null;production_hours:string|null;cash_balance_vnd:string|null;food_cost_vnd:string|null;
 production_labor_estimate_vnd:string|null;office_expense_vnd:string|null;fixed_expense_vnd:string|null;
 marketing_expense_vnd:string|null;recovery_expense_vnd:string|null;other_expense_vnd:string|null;depreciation_vnd:string|null;revenue_target_daily_vnd:string|null;
 cost_total_vnd:string|null;revenue_after_costs_vnd:string|null;costs_complete:boolean;
 targets:Record<string,string>;inventory_low_count:number|null;inventory_unknown_count:number|null;updated_at:string;completeness:string;
};
type FinanceRange=PeriodFigures & {start:string;end:string;sales_revenue_vnd:string|null;cost_total_vnd:string|null;revenue_after_costs_vnd:string|null;costs_complete:boolean;costs:Record<string,string|null>};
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
 const [date,setDate]=useState(today),[mode,setMode]=useState<Mode>('month'),[openFormula,setOpenFormula]=useState<ExecutiveFormulaKey|null>(null);
 const range=getRange(date,mode);
 const query=useQuery({queryKey:[userId,'dashboard',date],enabled:!!date,queryFn:async({signal})=>{
  const {data,error}=await browserSupabase().rpc('dashboard_summary',{p_date:date}).abortSignal(signal);
  if(error)throw new Error('Không thể tải tổng quan. Kiểm tra quyền truy cập hoặc trạng thái database.');
  return data as Snapshot;
 }});
 const foodQuery=useQuery({queryKey:[userId,'food-cost-report',date,date],enabled:!!date,queryFn:({signal})=>loadFoodCostReport(date,date,signal),staleTime:30_000});
 const financeQuery=useQuery({queryKey:[userId,'executive-finance-period',range.start,range.end],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('executive_finance_summary',{p_start:range.start,p_end:range.end}).abortSignal(signal);if(error)throw new Error('Không tải được báo cáo kết quả kinh doanh theo kỳ.');return data as FinanceRange;}});
 const cashWorkspaceQuery=useQuery({queryKey:[userId,'executive-cash-balances',date],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('entry_workspace',{p_module:'cash',p_date:date}).abortSignal(signal);if(error)throw new Error('Không tải được số dư theo tài khoản.');return data as CashWorkspace;}});
 const data=query.data;
 const food=foodQuery.data?.totals;
 const foodRatio=food?.complete?percent(food.food_cost_vnd,food.revenue_vnd):null;
 const laborRatio=percent(data?.production_labor_estimate_vnd,data?.net_revenue_vnd);
 const revenueTarget=data?.revenue_target_daily_vnd;
 const revenueProgress=percent(data?.net_revenue_vnd,revenueTarget);
 const finance=financeQuery.data,financeRevenue=finance?.sales_revenue_vnd??null,financeCosts=finance?.costs,financeComplete=finance?.costs_complete===true;
 const recoveryTotal=financeCosts?.recovery_vnd??null;
 const detailUrl=(path:string,extra:Record<string,string>={})=>`${path}?${new URLSearchParams({date,mode,start:range.start,end:range.end,...extra})}`;
 const formulaInput={taxMonths:finance?.tax_months,revenue:financeRevenue,totalCosts:finance?.cost_total_vnd??null,costsComplete:financeComplete,costs:financeCosts};
 const financeValues=calculateExecutiveFinanceValues(formulaInput);
 const grossProfit=financeValues.grossProfit;
 const pbt=financeValues.pbt;
 const deliveryCost=financeCosts?.delivery_vnd??null;
 const hasMaintenanceField=financeCosts!=null&&'maintenance_vnd' in financeCosts;
 const maintenanceAndDepreciation=financeCosts?.depreciation_vnd==null||(hasMaintenanceField&&financeCosts.maintenance_vnd==null)?null:new Decimal(financeCosts.depreciation_vnd).plus(financeCosts.maintenance_vnd??'0').toString();
 const financialExpenses=financeValues.financial;
 const operatingProfit=financeValues.operatingProfit;
 const vatTax=financeValues.vat;
 const personalIncomeTax=financeValues.personalIncomeTax;
 const pat=financeValues.pat;
 const financeRatio=(value:string|null)=>value==null||financeRevenue==null||new Decimal(financeRevenue).lte(0)?null:new Decimal(value).div(financeRevenue).mul(100).toDecimalPlaces(2).toString();
 const financeRatioNumber=(value:string|null)=>{const ratio=financeRatio(value);return ratio==null?null:Number(ratio);};
 const balances=cashWorkspaceQuery.data?.options.balances??[];
 const balanceByKind=(kind:'cash'|'bank')=>{if(cashWorkspaceQuery.isError||!balances.length)return null;const rows=balances.filter(account=>account.kind===kind);return rows.length&&rows.every(account=>account.balance_vnd!=null)?rows.reduce((total,account)=>total.plus(account.balance_vnd!),new Decimal(0)).toString():null;};
 const metrics=[
  {label:'1. Doanh thu thuần · Net Revenue',value:financeRevenue,ratio:financeRevenue==null?null:'100',note:'Phiếu bán đã chốt',icon:'chart',href:detailUrl('/app/sales'),tone:'orange'},
  {label:'2. Giá vốn theo sản xuất',value:financeCosts?.food_vnd??null,ratio:financeRatio(financeCosts?.food_vnd??null),note:'Số lượng xuất sản xuất × đơn giá đã chốt',icon:'box',href:'#period-production',tone:'orange'},
  {label:'3. Lợi nhuận gộp',value:grossProfit,ratio:financeRatio(grossProfit),note:'Doanh thu − giá vốn sản xuất',icon:'cash',formulaKey:'3' as const,tone:'green'},
  {label:'4. Chi phí nhân sự · Labor Cost',value:financeCosts?.staff_vnd??null,ratio:financeRatio(financeCosts?.staff_vnd??null),note:'Lương SX, văn phòng, bán hàng',icon:'people',href:detailUrl('/app/payroll'),tone:'orange'},
  {label:'5. Chi phí cố định · Fixed Expenses',value:financeCosts?.fixed_vnd??null,ratio:financeRatio(financeCosts?.fixed_vnd??null),note:'Phiếu đã phân loại và khoản phân bổ tháng',icon:'store',href:detailUrl('/app/cash',{bucket:'fixed'}),tone:'orange'},
  {label:'6. Chi phí văn phòng, quản lý · Admin Expenses',value:financeCosts?.office_vnd??null,ratio:financeRatio(financeCosts?.office_vnd??null),note:'Phiếu chi · Văn phòng, quản lý',icon:'recipe',href:detailUrl('/app/cash',{bucket:'office'}),tone:'blue'},
  {label:'7. Chi phí marketing · Marketing Expenses',value:financeCosts?.marketing_vnd??null,ratio:financeRatio(financeCosts?.marketing_vnd??null),note:'Phiếu chi · Marketing',icon:'chart',href:detailUrl('/app/cash',{bucket:'marketing'}),tone:'orange'},
  {label:'8. Chi phí vận chuyển, giao hàng · Delivery Expenses',value:deliveryCost,ratio:financeRatio(deliveryCost),note:'Phiếu chi · Vận chuyển, giao hàng',icon:'delivery',href:detailUrl('/app/cash',{bucket:'delivery'}),tone:'orange'},
  {label:'9. Hao hụt, hủy hàng, hỗ trợ điểm bán · Waste & Support',value:recoveryTotal,ratio:financeRatio(recoveryTotal),note:'Chỉ gồm chi phí riêng chưa giảm doanh thu',icon:'return',href:detailUrl('/app/opsdashboard',{tab:'5',focus:'waste-support'}),tone:'orange'},
  {label:'10. Thiết bị, sửa chữa, bảo trì, khấu hao · Maintenance & Depreciation',value:maintenanceAndDepreciation,ratio:financeRatio(maintenanceAndDepreciation),note:'Phiếu chi sửa chữa, bảo trì + khấu hao',icon:'settings',href:detailUrl('/app/cash',{bucket:'maintenance'}),tone:'orange'},
  {label:'11. Lợi nhuận hoạt động · Operating Profit',value:operatingProfit,ratio:financeRatio(operatingProfit),note:'PBT + tài chính + thu/chi khác',icon:'chart',formulaKey:'11' as const,tone:'green'},
  {label:'12. Chi phí lãi vay và tài chính · Financial Expenses',value:financialExpenses,ratio:financeRatio(financialExpenses),note:'Lãi vay + phiếu chi tài chính',icon:'bank',href:detailUrl('/app/cash',{bucket:'financial'}),tone:'blue'},
  {label:'13. Thu nhập/chi phí khác · Other Income/Expenses',value:financeCosts?.other_vnd??null,ratio:financeRatio(financeCosts?.other_vnd??null),note:'Không gồm tiền nhập hàng',icon:'box',href:detailUrl('/app/cash',{bucket:'other',pnl:'1'}),tone:'blue'},
  {label:'14. Lợi nhuận trước thuế · PBT',value:pbt,ratio:financeRatio(pbt),note:'Sau chi phí đã ghi nhận',icon:'chart',formulaKey:'14' as const,tone:'blue'},
  {label:'15. Thuế giá trị gia tăng · GTGT tạm tính',value:vatTax,ratio:financeRatio(vatTax),note:'Doanh thu × 3% sau miễn, giảm',icon:'order',formulaKey:'15' as const,tone:'orange'},
  {label:'16. Thuế thu nhập cá nhân · TNCN tạm tính',value:personalIncomeTax,ratio:financeRatio(personalIncomeTax),note:'Phần doanh thu vượt ngưỡng × 1,5% sau giảm',icon:'order',formulaKey:'16' as const,tone:'orange'},
  {label:'17. Lợi nhuận sau thuế · PAT / Net Profit',value:pat,ratio:financeRatio(pat),note:'PBT − GTGT − TNCN',icon:'target',formulaKey:'17' as const,tone:'green'},
  {label:'18. Tỷ suất lợi nhuận sau thuế · Net Profit Margin',value:financeValues.netMargin,ratio:null,note:'PAT ÷ doanh thu',icon:'chart',formulaKey:'18' as const,tone:'green',asPercent:true},
  {label:'19. Số dư tiền mặt hiện tại',value:balanceByKind('cash'),ratio:null,note:'Số dư quỹ đến ngày chọn',icon:'cash',href:detailUrl('/app/cash',{accountKind:'cash'}),tone:'blue'},
  {label:'20. Số dư tiền trong tài khoản ngân hàng',value:balanceByKind('bank'),ratio:null,note:'Số dư ngân hàng đến ngày chọn',icon:'bank',href:detailUrl('/app/cash',{accountKind:'bank'}),tone:'blue'},
 ];
 const formulaDetail=openFormula?buildExecutiveFormula(openFormula,formulaInput):null;
 const formulaSource=(label:string)=>{
  if(label.includes('Doanh thu thuần'))return detailUrl('/app/sales');
  if(label.includes('Giá vốn theo sản xuất'))return '#period-production';
  if(label.includes('nhân sự'))return detailUrl('/app/payroll');
  if(label.includes('lãi vay'))return `/app/loans?date=${date}&start=${range.start}&end=${range.end}`;
  if(label.includes('Chi phí tài chính'))return detailUrl('/app/cash',{bucket:'financial'});
  if(label.includes('Sửa chữa')||label.includes('bảo trì'))return detailUrl('/app/cash',{bucket:'maintenance'});
  if(label.includes('vận chuyển'))return detailUrl('/app/cash',{bucket:'delivery'});
  if(label.includes('văn phòng'))return detailUrl('/app/cash',{bucket:'office'});
  if(label.includes('cố định'))return detailUrl('/app/cash',{bucket:'fixed'});
  if(label.includes('marketing'))return detailUrl('/app/cash',{bucket:'marketing'});
  if(label.includes('Hao hụt'))return detailUrl('/app/opsdashboard',{tab:'5',focus:'waste-support'});
  if(label.includes('Khấu hao'))return detailUrl('/app/reports')+'#maintenance-depreciation';
  if(label.includes('GTGT'))return detailUrl('/app/reports')+'#vat';
  if(label.includes('TNCN'))return detailUrl('/app/reports')+'#pit';
  if(label.includes('PBT'))return detailUrl('/app/reports')+'#pbt';
  if(label.includes('PAT'))return detailUrl('/app/reports')+'#pat';
  if(label.includes('Tỷ suất'))return detailUrl('/app/reports')+'#net-profit-margin';
  if(label.includes('khác'))return detailUrl('/app/cash',{bucket:'other',pnl:'1'});
  return null;
 };
 const ratios=[
  {label:'Food cost',value:financeRatioNumber(financeCosts?.food_vnd??null),target:targetPercent(data?.targets,'foodCost'),note:'Giá vốn ghi nhận trong kỳ đang xem.'},
  {label:'Nhân sự',value:financeRatioNumber(financeCosts?.staff_vnd??null),target:targetPercent(data?.targets,'productionLabor'),note:'Chi phí nhân sự ghi nhận trong kỳ đang xem.'},
  {label:'Quản lý & văn phòng',value:financeRatioNumber(financeCosts?.office_vnd??null),target:targetPercent(data?.targets,'managementLabor'),note:'Chi phí văn phòng trong kỳ đang xem.'},
  {label:'Chi phí cố định',value:financeRatioNumber(financeCosts?.fixed_vnd??null),target:targetPercent(data?.targets,'fixedRate'),note:'Chi phí cố định trong kỳ đang xem.'},
  {label:'Khấu hao',value:financeRatioNumber(financeCosts?.depreciation_vnd??null),target:targetPercent(data?.targets,'depreciationRate'),note:'Khấu hao ghi nhận trong kỳ đang xem.'},
  {label:'Marketing',value:financeRatioNumber(financeCosts?.marketing_vnd??null),target:targetPercent(data?.targets,'marketingRate'),note:'Chi phí marketing trong kỳ đang xem.'},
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
  <PeriodComparison key={range.start+range.end} userId={userId} start={range.start} end={range.end} report={finance}/>
  <div className="v16-section"><div><h3>Các chỉ số điều hành trọng yếu</h3><p>Đối chiếu doanh thu, giá vốn, chi phí, lợi nhuận, thuế và số dư.</p></div><div className="v16-tools"><Link className="v16-btn" href="/app/reports">Báo cáo điều hành chi tiết →</Link><Link className="v16-btn" href="/app/targets"><Icon name="settings" size={15}/> Kế hoạch &amp; mục tiêu</Link></div></div>
  <div className="v16-executive-grid">{metrics.map(metric=><article className={`v16-kpi v16-executive-kpi ${metric.tone}${metric.value==null?' unknown':''}`} key={metric.label}><div className="v16-executive-title"><span className={`v16-executive-icon ${metric.tone}`}><Icon name={metric.icon} size={19}/></span><small>{metric.label}</small></div><strong>{financeQuery.isPending||cashWorkspaceQuery.isPending?<span className="skeleton-value"/>:metric.asPercent?(metric.value==null?'—':`${formatNumber(metric.value)}%`):money(metric.value)??'Chưa đủ dữ liệu'}</strong>{metric.ratio!=null&&<span className="v16-executive-ratio">{formatNumber(metric.ratio,1)}%</span>}<p>{metric.note}</p>{metric.formulaKey?<button type="button" className="v16-executive-detail-button" onClick={()=>setOpenFormula(metric.formulaKey!)}>Xem công thức →</button>:metric.href?<Link href={metric.href}>Xem mục liên quan →</Link>:null}</article>)}</div>
  {formulaDetail&&<ActionDialog title={formulaDetail.title} onClose={()=>setOpenFormula(null)} className="exec-formula-dialog"><div className="exec-formula-content"><p><b>Công thức:</b> {formulaDetail.equation}</p><p className="exec-formula-example"><b>Thay số thực tế:</b> {formulaDetail.example??'Chưa đủ dữ liệu để thay số thực tế vào công thức.'}</p><p className="exec-formula-period">Kỳ {range.start.split('-').reverse().join('/')} — {range.end.split('-').reverse().join('/')}</p><div className="table-wrap"><table><thead><tr><th>Khoản cấu thành</th><th className="num">Số thực tế</th><th>Nguồn</th></tr></thead><tbody>{formulaDetail.lines.map((line,index)=><tr key={`${line.label}-${index}`}><td>{line.label}</td><td className="num">{line.value==null?'Chưa đủ dữ liệu':line.kind==='percent'?`${formatNumber(line.value)}%`:`${money(line.value)}`}</td><td>{formulaSource(line.label)&&<Link href={formulaSource(line.label)!}>Xem mục nguồn →</Link>}</td></tr>)}</tbody><tfoot><tr><th>Kết quả trên thẻ</th><th className="num">{formulaDetail.result==null?'Chưa đủ dữ liệu':formulaDetail.resultKind==='percent'?`${formatNumber(formulaDetail.result)}%`:`${money(formulaDetail.result)}`}</th><th/></tr></tfoot></table></div><p className="exec-formula-footnote">Số liệu lấy từ chứng từ đã ghi nhận trong kỳ. Nếu thiếu quyền hoặc thiếu nguồn, phần đó được giữ là “Chưa đủ dữ liệu”, không thay bằng 0.</p></div></ActionDialog>}  <div className="v16-section"><div><h3>Cơ cấu chi phí &amp; ngưỡng kiểm soát</h3><p>Tỷ lệ Food cost dùng doanh thu món sau chiết khấu và định mức hiệu lực ngày bán; ngưỡng lấy từ Kế hoạch &amp; mục tiêu.</p></div></div>
  <div className="v16-ratio-grid">{ratios.map(item=>{const exceeded=item.value!=null&&item.target!=null&&item.value>item.target;return <article className={'v16-ratio'+(item.value==null?' unknown':exceeded?' bad':' good')} key={item.label}><div className="v16-ratio-top"><h4>{item.label}</h4><span className={'v16-flag'+(item.value==null?' unknown':exceeded?' bad':' good')}>{item.value==null?'Thiếu dữ liệu':item.target==null?'Chưa đặt ngưỡng':exceeded?'Vượt ngưỡng':'Đang trong ngưỡng'}</span></div><div className="v16-ratio-value"><strong>{showPercent(item.value)}</strong><small>{item.target==null?'Chưa đặt trần':`Trần ${showPercent(item.target)}`}</small></div><div className="v16-progress"><span style={{width:`${item.value==null?'0':Math.min(item.value,100)}%`}}/></div><p>{item.note}</p></article>;})}</div>
  <div className="v16-section"><div><h3>Sản xuất &amp; dòng tiền trong ngày</h3><p>Thu nợ cũ không được cộng vào doanh thu bán hàng trong ngày xem.</p></div></div>
  <div className="stats">{[
   ['Thu từ khách hàng',money(data?.received_vnd)],['Sản lượng sản xuất',data?.produced==null?null:`${formatNumber(data.produced)} phần`],
   ['Giờ công sản xuất',data?.production_hours==null?null:`${formatNumber(data.production_hours)} giờ`],
   ['Chi phí nguyên liệu theo phiếu SX',money(data?.food_cost_vnd)],['Lương SX ước tính theo ca',money(data?.production_labor_estimate_vnd)],
  ].map(([label,value])=><article className="stat" key={label}><div><small>{label}</small><strong>{query.isPending?<span className="skeleton-value"/>:value??'—'}</strong><span>{value==null?'Chưa đủ dữ liệu':'Nguồn chứng từ đã ghi nhận'}</span></div></article>)}</div>
  <div className="v16-lower"><section className="v16-panel"><div className="v16-panel-title"><div><h3>Bảng theo dõi chỉ tiêu</h3><small>Theo dữ liệu đã lưu trong ngày xem</small></div></div><div className="v16-indicators">{indicators.map(item=><div className="v16-indicator" key={item.label}><div><b>{item.label}</b><small>Mục tiêu: {item.target??'—'}</small></div><div><b>{item.actual??'—'}</b><span className="v16-flag">{item.state}</span></div></div>)}</div></section>
   <section className="v16-panel"><div className="v16-panel-title"><div><h3>Ưu tiên xử lý &amp; cảnh báo vận hành</h3><small>{alerts.length} mục cần xem</small></div></div>{alerts.length===0?<div className="v16-note">Chưa có cảnh báo từ dữ liệu ngày đang xem.</div>:<div className="v16-alerts">{alerts.map((alert,index)=><div className="v16-alert" key={`${alert.title}-${index}`}><div><b>{alert.title}</b><p>{alert.detail}</p></div><Link className="v16-btn" href={alert.href}>Xem</Link></div>)}</div>}</section></div>
  <div className="v16-note">Food cost trên trang này là giá vốn ước tính từ công thức đã công bố và giá vật tư hiệu lực từng ngày bán, nhân số lượng bán cộng số điểm bán chịu; phần hàng trả không được cộng vào lượng tính giá vốn. Giá vốn trên báo cáo lấy từ phiếu xuất sản xuất đã chốt. Nhập kho và thanh toán nguyên liệu được theo dõi riêng. Doanh thu, tiền thực nhận, số dư và chi phí là các chỉ tiêu riêng; thiếu nguồn không thay bằng 0.</div>
 </section>;
}
