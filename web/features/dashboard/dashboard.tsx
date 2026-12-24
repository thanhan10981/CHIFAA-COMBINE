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
import type {ModelDetail} from './finance-model-inputs';
import {ceilingLevel,costRows,financeAlerts,num,share,type Targets} from './board-model';
import {loadBoard,supabaseReader} from './board-source';
import {DataTable,LevelFlag,percentText} from './board-parts';
import {buildExecutiveFormula,calculateExecutiveFinanceValues,type ExecutiveFormulaKey} from './executive-card-formulas';

type Snapshot={date:string;targets:Record<string,string>;inventory_low_count:number|null;inventory_unknown_count:number|null;updated_at:string;completeness:string};
type FinanceRange=PeriodFigures & {start:string;end:string;sales_revenue_vnd:string|null;cost_total_vnd:string|null;revenue_after_costs_vnd:string|null;costs_complete:boolean;costs:Record<string,string|null>};
type CashWorkspace={options:{balances:{kind:'cash'|'bank';balance_vnd:string|null}[]}};
type Mode='day'|'week'|'month'|'quarter'|'year';
const shiftDate=(date:string,days:number)=>{const d=new Date(`${date}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
const getRange=(date:string,mode:Mode)=>{const d=new Date(`${date}T00:00:00Z`);let start=date,end=date;if(mode==='week'){const delta=(d.getUTCDay()+6)%7;start=shiftDate(date,-delta);end=shiftDate(start,6);}if(mode==='month'){start=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)).toISOString().slice(0,10);end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).toISOString().slice(0,10);}if(mode==='quarter'){const m=Math.floor(d.getUTCMonth()/3)*3;start=new Date(Date.UTC(d.getUTCFullYear(),m,1)).toISOString().slice(0,10);end=new Date(Date.UTC(d.getUTCFullYear(),m+3,0)).toISOString().slice(0,10);}if(mode==='year'){start=`${d.getUTCFullYear()}-01-01`;end=`${d.getUTCFullYear()}-12-31`;}return {start,end};};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const money=(value:string|null|undefined)=>value==null?null:`${formatVndCurrency(value)} đ`;
const dateLabel=(value:string)=>value.split('-').reverse().join('/');
export function Dashboard({userId}:{userId:string}) {
 const [date,setDate]=useState(today),[mode,setMode]=useState<Mode>('month'),[openFormula,setOpenFormula]=useState<ExecutiveFormulaKey|null>(null);
 const range=getRange(date,mode);
 const query=useQuery({queryKey:[userId,'dashboard',date],enabled:!!date,queryFn:async({signal})=>{
  const {data,error}=await browserSupabase().rpc('dashboard_summary',{p_date:date}).abortSignal(signal);
  if(error)throw new Error('Không thể tải tổng quan. Kiểm tra quyền truy cập hoặc trạng thái database.');
  return data as Snapshot;
 }});
 const financeQuery=useQuery({queryKey:[userId,'executive-finance-period',range.start,range.end],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('executive_finance_summary',{p_start:range.start,p_end:range.end}).abortSignal(signal);if(error)throw new Error('Không tải được báo cáo kết quả kinh doanh theo kỳ.');return data as FinanceRange;}});
 const cashWorkspaceQuery=useQuery({queryKey:[userId,'executive-cash-balances',date],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('entry_workspace',{p_module:'cash',p_date:date}).abortSignal(signal);if(error)throw new Error('Không tải được số dư theo tài khoản.');return data as CashWorkspace;}});
 const modelQuery=useQuery({queryKey:[userId,'finance-model-detail',range.start,range.end],enabled:!!financeQuery.data,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('finance_model_detail',{p_start:range.start,p_end:range.end}).abortSignal(signal);if(error)throw new Error('Chưa tải được bảng đối chiếu và phân bổ theo kỳ.');return data as ModelDetail;}});
 const boardQuery=useQuery({queryKey:[userId,'operations-board',date,'month'],enabled:!!date,staleTime:30_000,queryFn:({signal})=>loadBoard(supabaseReader(signal),date,'month')});
 const data=query.data;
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
 const financeRatio=(value:string|null)=>value==null||financeRevenue==null||new Decimal(financeRevenue).lte(0)?null:new Decimal(value).div(financeRevenue).mul(100).toDecimalPlaces(6).toString();
 const balances=cashWorkspaceQuery.data?.options.balances??[];
 const balanceByKind=(kind:'cash'|'bank')=>{if(cashWorkspaceQuery.isError||!balances.length)return null;const rows=balances.filter(account=>account.kind===kind);return rows.length&&rows.every(account=>account.balance_vnd!=null)?rows.reduce((total,account)=>total.plus(account.balance_vnd!),new Decimal(0)).toString():null;};
 const metrics=[
  {label:'1. Doanh thu thuần',value:financeRevenue,ratio:financeRevenue==null?null:'100',note:'Phiếu bán đã chốt',icon:'chart',href:detailUrl('/app/sales'),tone:'orange'},
  {label:'2. Giá vốn theo sản xuất',value:financeCosts?.food_vnd??null,ratio:financeRatio(financeCosts?.food_vnd??null),note:'Số lượng xuất sản xuất × đơn giá đã chốt',icon:'box',href:'#period-production',tone:'orange'},
  {label:'3. Lợi nhuận gộp',value:grossProfit,ratio:financeRatio(grossProfit),note:'Doanh thu − giá vốn sản xuất',icon:'cash',formulaKey:'3' as const,tone:'green'},
  {label:'4. Chi phí nhân sự',value:financeCosts?.staff_vnd??null,ratio:financeRatio(financeCosts?.staff_vnd??null),note:'Lương sản xuất, bán hàng, văn phòng',icon:'people',href:detailUrl('/app/payroll'),tone:'orange'},
  {label:'5. Chi phí cố định',value:financeCosts?.fixed_vnd??null,ratio:financeRatio(financeCosts?.fixed_vnd??null),note:'Phiếu đã phân loại và khoản phân bổ tháng',icon:'store',href:detailUrl('/app/cash',{bucket:'fixed'}),tone:'orange'},
  {label:'6. Chi phí văn phòng, quản lý',value:financeCosts?.office_vnd??null,ratio:financeRatio(financeCosts?.office_vnd??null),note:'Phiếu chi · Văn phòng, quản lý',icon:'recipe',href:detailUrl('/app/cash',{bucket:'office'}),tone:'blue'},
  {label:'7. Chi phí marketing',value:financeCosts?.marketing_vnd??null,ratio:financeRatio(financeCosts?.marketing_vnd??null),note:'Phiếu chi · Marketing',icon:'chart',href:detailUrl('/app/cash',{bucket:'marketing'}),tone:'orange'},
  {label:'8. Vận chuyển, giao hàng',value:deliveryCost,ratio:financeRatio(deliveryCost),note:'Phiếu chi · Vận chuyển, giao hàng',icon:'delivery',href:detailUrl('/app/cash',{bucket:'delivery'}),tone:'orange'},
  {label:'9. Hàng hủy, hỗ trợ điểm bán',value:recoveryTotal,ratio:financeRatio(recoveryTotal),note:'Chỉ gồm chi phí riêng chưa giảm doanh thu',icon:'return',href:detailUrl('/app/cash',{bucket:'recovery'}),tone:'orange'},
  {label:'10. Thiết bị, sửa chữa, khấu hao',value:maintenanceAndDepreciation,ratio:financeRatio(maintenanceAndDepreciation),note:'Phiếu chi sửa chữa, bảo trì + khấu hao',icon:'settings',href:detailUrl('/app/cash',{bucket:'maintenance'}),tone:'orange'},
  {label:'11. Lợi nhuận hoạt động',value:operatingProfit,ratio:financeRatio(operatingProfit),note:'Trước lãi vay, tài chính và chi phí khác',icon:'chart',formulaKey:'11' as const,tone:'green'},
  {label:'12. Lãi vay và phí tài chính',value:financialExpenses,ratio:financeRatio(financialExpenses),note:'Lãi vay + phiếu chi tài chính',icon:'bank',href:detailUrl('/app/cash',{bucket:'financial'}),tone:'blue'},
  {label:'13. Chi phí khác',value:financeCosts?.other_vnd??null,ratio:financeRatio(financeCosts?.other_vnd??null),note:'Gồm phiếu chưa phân loại, không gồm nhập hàng',icon:'box',href:detailUrl('/app/cash',{bucket:'other',pnl:'1'}),tone:'blue'},
  {label:'14. Lợi nhuận trước thuế',value:pbt,ratio:financeRatio(pbt),note:'Sau chi phí đã ghi nhận',icon:'chart',formulaKey:'14' as const,tone:'blue'},
  {label:'15. Thuế GTGT tạm tính',value:vatTax,ratio:financeRatio(vatTax),note:'Doanh thu × 3% sau miễn, giảm',icon:'order',formulaKey:'15' as const,tone:'orange'},
  {label:'16. Thuế TNCN tạm tính',value:personalIncomeTax,ratio:financeRatio(personalIncomeTax),note:'Phần doanh thu vượt ngưỡng × 1,5% sau giảm',icon:'order',formulaKey:'16' as const,tone:'orange'},
  {label:'17. Lợi nhuận sau thuế',value:pat,ratio:financeRatio(pat),note:'Trước thuế − GTGT − TNCN',icon:'target',formulaKey:'17' as const,tone:'green'},
  {label:'18. Tỷ suất lợi nhuận sau thuế',value:financeValues.netMargin,ratio:null,note:'Lợi nhuận sau thuế ÷ doanh thu',icon:'chart',formulaKey:'18' as const,tone:'green',asPercent:true},
  {label:'19. Số dư tiền mặt',value:balanceByKind('cash'),ratio:null,note:'Số dư quỹ đến ngày chọn',icon:'cash',href:detailUrl('/app/cash',{accountKind:'cash'}),tone:'blue'},
  {label:'20. Số dư ngân hàng',value:balanceByKind('bank'),ratio:null,note:'Số dư ngân hàng đến ngày chọn',icon:'bank',href:detailUrl('/app/cash',{accountKind:'bank'}),tone:'blue'},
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
  if(label.includes('Hao hụt'))return detailUrl('/app/cash',{bucket:'recovery'});
  if(label.includes('Khấu hao'))return detailUrl('/app/reports')+'#maintenance-depreciation';
  if(label.includes('GTGT'))return detailUrl('/app/reports')+'#vat';
  if(label.includes('TNCN'))return detailUrl('/app/reports')+'#pit';
  if(label.includes('PBT'))return detailUrl('/app/reports')+'#pbt';
  if(label.includes('PAT'))return detailUrl('/app/reports')+'#pat';
  if(label.includes('Tỷ suất'))return detailUrl('/app/reports')+'#net-profit-margin';
  if(label.includes('khác'))return detailUrl('/app/cash',{bucket:'other',pnl:'1'});
  return null;
 };
 const groups:[string,string,number[]][]=[
  ['Kết quả kinh doanh','Doanh thu và các mức lợi nhuận của kỳ đang xem.',[1,3,11,14,17,18]],
  ['Chi phí thuộc kỳ','Chi phí của tháng phát sinh, không theo ngày trả tiền.',[2,4,5,6,8,7,9,10,12,13]],
  ['Thuế và số dư tiền','Thuế là số tạm tính. Số dư lấy từ Sổ quỹ đến ngày chọn.',[15,16,19,20]],
 ];
 const names=boardQuery.data?.targets;
 const targets:Targets=Object.fromEntries(Object.entries(data?.targets??{}).map(([metric,value])=>[metric,{value,name:names?.[metric]?.name??null}]));
 const target=(metric:string)=>targets[metric]==null?null:Number(targets[metric].value);
 const revenueNumber=num(financeRevenue),rows=financeCosts?costRows(financeCosts,modelQuery.data?.staff,targets):[];
 const costTotal=num(finance?.cost_total_vnd),cash=balanceByKind('cash'),bank=balanceByKind('bank'),cashTotal=cash==null||bank==null?null:Number(cash)+Number(bank);
 const plans:{label:string;actual:number|null;goal:number|null;ceiling?:boolean}[]=[
  ...(mode==='month'?[{label:'Doanh thu tháng',actual:revenueNumber,goal:target('revenue')},{label:'Lợi nhuận sau thuế tháng',actual:num(pat),goal:target('profit')},{label:'Ngân sách chi phí cố định tháng',actual:num(financeCosts?.fixed_vnd),goal:target('fixedBudget'),ceiling:true}]:[]),
  {label:'Tiền mặt và ngân hàng tối thiểu',actual:cashTotal,goal:target('minCash')},
 ];
 const missingShifts=Object.entries(boardQuery.data?.missing_shifts??{}).filter(([,days])=>days.length);
 const alerts:{title:string;detail:string;href:string;action:string}[]=[
  ...financeAlerts({finance,detail:modelQuery.data,cash:cashTotal,minCash:target('minCash'),link:detailUrl}),
  ...missingShifts.map(([department,days])=>({title:`${days.length} ngày bán hàng chưa có chấm công ${department==='SX'?'sản xuất':'bán hàng'}`,detail:`Ngày ${days.map(day=>day.slice(5).split('-').reverse().map(Number).join('/')).join(', ')}. Thiếu ca làm chi phí nhân sự thấp hơn thực tế.`,href:'/app/attendance',action:'Chấm công'})),
  ...(data?.inventory_low_count?[{title:`${data.inventory_low_count} mặt hàng dưới tồn tối thiểu`,detail:'Xem số lượng cần bổ sung.',href:'/app/reorder',action:'Xem kho'}]:[]),
  ...(data?.inventory_unknown_count?[{title:`${data.inventory_unknown_count} mặt hàng chưa xác định được tồn`,detail:'Thiếu kiểm kê hoặc quy đổi đơn vị. Hệ thống không coi là 0.',href:'/app/inventory',action:'Xem kho'}]:[]),
 ];
 const card=(metric:typeof metrics[number])=><article className={`v16-kpi v16-executive-kpi ${metric.tone}${metric.value==null?' unknown':''}`} key={metric.label}><div className="v16-executive-title"><span className={`v16-executive-icon ${metric.tone}`}><Icon name={metric.icon} size={19}/></span><small>{metric.label}</small></div><strong>{financeQuery.isPending||cashWorkspaceQuery.isPending?<span className="skeleton-value"/>:metric.asPercent?(metric.value==null?'—':`${formatNumber(metric.value)}%`):money(metric.value)??'Chưa đủ dữ liệu'}</strong>{metric.ratio!=null&&<span className={`v16-executive-ratio${Number(metric.ratio)<0?' is-negative':''}`}>{formatNumber(metric.ratio,1)}%</span>}<p>{metric.note}</p>{metric.formulaKey?<button type="button" className="v16-executive-detail-button" onClick={()=>setOpenFormula(metric.formulaKey!)}>Xem công thức →</button>:metric.href?<Link href={metric.href}>Xem mục liên quan →</Link>:null}</article>;
 return <section className="v16-shell">
  <div className="v16-hero"><div><div className="v16-eyebrow">CHIFAA COMBINE / BÁO CÁO ĐIỀU HÀNH</div><h2>Tổng quan điều hành</h2><p>Lãi lỗ, chi phí, thuế và tiền của kỳ đang xem</p></div><Link className="v16-btn" href="/app/entry"><Icon name="plus" size={15}/> Nhập liệu</Link></div>
  <div className="v16-filter"><label>Ngày tham chiếu <input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><div className="v16-filtergroup" aria-label="Kỳ báo cáo">{(['day','week','month','quarter','year'] as Mode[]).map((value,index)=><button key={value} className={`v16-btn${mode===value?' selected':''}`} onClick={()=>setMode(value)}>{['Ngày','Tuần','Tháng','Quý','Năm'][index]}</button>)}</div><span>Kỳ: <b>{range.start.split('-').reverse().join('/')} — {range.end.split('-').reverse().join('/')}</b></span></div>
  {query.isError?<ToastNotice message={query.error.message} tone="error"/>:<div className="v16-banner"><b>{modelQuery.data?.last_sale?`SỐ LIỆU BÁN HÀNG ĐẾN ${dateLabel(modelQuery.data.last_sale)}`:'SỐ LIỆU TỪ CHỨNG TỪ ĐÃ GHI'}</b><br/>{query.isFetching||financeQuery.isFetching?'Đang đối chiếu chứng từ…':'Khoản nào thiếu nguồn sẽ ghi “Chưa đủ dữ liệu”, không thay bằng 0'} · Cập nhật {data?.updated_at?new Date(data.updated_at).toLocaleTimeString('vi-VN'):'—'}</div>}
  {financeQuery.isError&&<ToastNotice message={financeQuery.error.message} tone="error"/>}
  {groups.map(([title,note,positions],index)=><div className="board-group" key={title}><div className="v16-section"><div><h3>{title}</h3><p>{note}</p></div>{index===0&&<div className="v16-tools"><Link className="v16-btn" href={detailUrl('/app/reports')}>Báo cáo chi tiết 18 dòng →</Link><Link className="v16-btn" href="/app/targets"><Icon name="settings" size={15}/> Kế hoạch &amp; mục tiêu</Link></div>}</div>
   <div className={`v16-executive-grid ${['is-3','','is-4'][index]}`}>{positions.map(position=>card(metrics[position-1]))}</div></div>)}
  <section className="v16-panel"><div className="v16-panel-title"><div><h3>Việc cần xử lý</h3><small>{financeQuery.isPending?'Đang kiểm tra':`${alerts.length} việc ảnh hưởng tới số liệu của kỳ`}</small></div></div>{alerts.length===0?<div className="v16-note">{financeQuery.isPending?'Đang đối chiếu chứng từ…':'Không có việc nào từ dữ liệu đang xem.'}</div>:<div className="v16-alerts">{alerts.map(alert=><div className="v16-alert" key={alert.title}><div><b>{alert.title}</b><p>{alert.detail}</p></div><Link className="v16-btn" href={alert.href}>{alert.action}</Link></div>)}</div>}</section>
  <section className="v15-panel"><header className="v15-panelhead"><div><h3>Chi phí so với trần</h3><p>Mỗi khoản chia cho doanh thu thuần của kỳ. Trần lấy từ Kế hoạch &amp; mục tiêu. Vượt dưới 2 điểm % là cần theo dõi, từ 4 điểm % là nghiêm trọng.</p></div></header><div className="v15-body">
   <DataTable columns={[{label:'Khoản chi phí',left:true},{label:'Số tiền'},{label:'Trên doanh thu'},{label:'Trần'},{label:'Tiền theo trần'},{label:'Vượt trần (điểm %)'},{label:'Nhận xét',left:true}]} empty="Chưa có số liệu chi phí của kỳ."
    rows={rows.map(row=>{const rate=share(row.amount,revenueNumber),over=rate==null||row.ceiling==null?null:rate-row.ceiling;return {key:row.key,cells:[<span key="n">{row.label}{row.note&&<small className="board-note">{row.note}</small>}</span>,money(row.amount==null?null:String(row.amount))??'—',percentText(rate),percentText(row.ceiling),row.ceiling==null||revenueNumber==null?'—':money(String(Math.round(revenueNumber*row.ceiling/100))),over==null?'—':over>0?`+${percentText(over).replace('%','')}`:'0',<LevelFlag key="l" level={ceilingLevel(rate,row.ceiling)}/>]};})}
    total={['Tổng chi phí',money(finance?.cost_total_vnd)??'Chưa đủ dữ liệu',percentText(share(costTotal,revenueNumber)),'','','','']}/></div></section>
  <section className="v15-panel"><header className="v15-panelhead"><div><h3>So với kế hoạch</h3><p>Mục tiêu đang có hiệu lực vào ngày tham chiếu.</p></div></header><div className="v15-body">
   <DataTable columns={[{label:'Chỉ tiêu',left:true},{label:'Thực tế'},{label:'Mục tiêu'},{label:'Chênh lệch'},{label:'Nhận xét',left:true}]} rows={plans.map(plan=>({key:plan.label,cells:[plan.label,plan.actual==null?'—':money(String(plan.actual)),plan.goal==null?'Chưa đặt':money(String(plan.goal)),plan.actual==null||plan.goal==null?'—':money(String(plan.actual-plan.goal)),<LevelFlag key="l" level={plan.actual==null?{text:'Chưa có số',tone:'unknown'}:plan.goal==null?{text:'Chưa đặt mục tiêu',tone:'unknown'}:plan.ceiling?plan.actual<=plan.goal?{text:'Trong ngân sách',tone:'good'}:{text:'Vượt ngân sách',tone:'bad'}:plan.actual>=plan.goal?{text:'Đạt',tone:'good'}:{text:'Chưa đạt',tone:'near'}}/>]}))}/></div></section>
  <PeriodComparison compact key={range.start+range.end} userId={userId} start={range.start} end={range.end} report={finance}/>
  {formulaDetail&&<ActionDialog title={formulaDetail.title} onClose={()=>setOpenFormula(null)} className="exec-formula-dialog"><div className="exec-formula-content"><p><b>Công thức:</b> {formulaDetail.equation}</p><p className="exec-formula-example"><b>Thay số thực tế:</b> {formulaDetail.example??'Chưa đủ dữ liệu để thay số thực tế vào công thức.'}</p><p className="exec-formula-period">Kỳ {range.start.split('-').reverse().join('/')} — {range.end.split('-').reverse().join('/')}</p><div className="table-wrap"><table><thead><tr><th>Khoản cấu thành</th><th className="num">Số thực tế</th><th>Nguồn</th></tr></thead><tbody>{formulaDetail.lines.map((line,index)=><tr key={`${line.label}-${index}`}><td>{line.label}</td><td className="num">{line.value==null?'Chưa đủ dữ liệu':line.kind==='percent'?`${formatNumber(line.value)}%`:`${money(line.value)}`}</td><td>{formulaSource(line.label)&&<Link href={formulaSource(line.label)!}>Xem mục nguồn →</Link>}</td></tr>)}</tbody><tfoot><tr><th>Kết quả trên thẻ</th><th className="num">{formulaDetail.result==null?'Chưa đủ dữ liệu':formulaDetail.resultKind==='percent'?`${formatNumber(formulaDetail.result)}%`:`${money(formulaDetail.result)}`}</th><th/></tr></tfoot></table></div><p className="exec-formula-footnote">Số liệu lấy từ chứng từ đã ghi nhận trong kỳ. Nếu thiếu quyền hoặc thiếu nguồn, phần đó được giữ là “Chưa đủ dữ liệu”, không thay bằng 0.</p></div></ActionDialog>}
  <p className="v16-note">Giá vốn lấy từ phiếu xuất sản xuất đã chốt. Nhập kho và trả tiền nguyên liệu chỉ là dòng tiền. Doanh thu, tiền thu được và số dư quỹ là ba số khác nhau.</p>
 </section>;
}
