'use client';
import Link from 'next/link';
import {useState,type ReactNode} from 'react';
import {useQuery} from '@tanstack/react-query';
import {ToastNotice} from '@/components/feedback';
import {Icon} from '@/components/icons';
import {boardIssues,financeAlerts,num,shiftDate,targetValue,type Board,type Issue} from './board-model';
import {loadBoard,supabaseReader} from './board-source';
import {Amount,DataTable,Panel,Pill,RankBars,Slider,dayText,money,percentText,plain,rangeText} from './board-parts';
import {calculateExecutiveFinanceValues} from './executive-card-formulas';
import type {ModelDetail} from './finance-model-inputs';
import {loadFoodCostReport} from './food-cost-report';
import {GrowthPanel} from './growth-panel';
import {growthMonths,growthRate,lastDay,monthText,nextMonth,type SalesHistory} from './growth';
import type {PeriodFigures} from './period-comparison';
import {baseScenario,buildPlan,expansionGates,menuMatrix,monthRevenue,newPointResult,priorityGains,proposed,runScenario,storePortfolio,wasteShare,type Menu,type MenuGroup,type NewPoint,type Plan,type Scenario,type StoreRole,type StoreRow} from './strategy-model';
import './strategy.css';

type Finance=PeriodFigures&{costs_complete:boolean};
type CashWorkspace={options:{balances:{kind:'cash'|'bank';balance_vnd:string|null}[]}};
type Tone='good'|'warn'|'bad'|'muted';
const tabs=['Ưu tiên','Tăng trưởng','Món bán','Điểm bán','Thử kịch bản','Mở điểm mới','Kế hoạch 90 ngày','Các chuỗi đang làm'];
const owner='Tĩnh';
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const tidy=(value:number|null)=>value==null?'Chưa đủ số':money(Math.round(value/1e4)*1e4),signed=(value:number)=>`${value>0?'+':value<0?'−':''}${money(Math.abs(value))}`;
const per100=(part:number|null,whole:number)=>part==null?'—':percentText(part/whole*100).replace('%','');
const fullDay=(day:string)=>day.split('-').reverse().map(Number).join('/');

const menuGroups:{name:MenuGroup;tone:Tone;rule:string;action:string}[]=[
 {name:'Chủ lực',tone:'good',rule:'Bán chạy, lãi gộp mỗi phần cao',action:'Giữ công thức và chất lượng, luôn có hàng, giới thiệu đầu tiên ở điểm mới.'},
 {name:'Bán nhiều, lời ít',tone:'warn',rule:'Bán chạy, lãi gộp mỗi phần thấp',action:'Kiểm lại định lượng trước, rồi thử tăng giá nhẹ ở một điểm bán.'},
 {name:'Lời khá, bán ít',tone:'muted',rule:'Lãi gộp cao nhưng ít người mua',action:'Đổi vị trí trưng bày, bán kèm món chủ lực.'},
 {name:'Xem lại',tone:'bad',rule:'Bán ít, lãi gộp mỗi phần thấp',action:'Kiểm lại giá và định lượng. Không sửa được thì ngừng bán.'},
];
const roles:Record<StoreRole,{tone:Tone;action:string}>={
 'Trụ cột':{tone:'good',action:'Thăm mỗi tuần, chốt lượng đặt cố định, có phương án khi điểm này nghỉ.'},
 'Giữ lại':{tone:'bad',action:'Gọi hỏi lý do giảm trong tuần này, thử đổi món bán chạy.'},
 'Nuôi thêm':{tone:'good',action:'Thêm một món chủ lực, theo dõi hai tuần.'},
 'Điểm nhỏ':{tone:'warn',action:'Gom chuyến giao hoặc đặt mức đơn tối thiểu.'},
 'Chưa đủ số để xét':{tone:'muted',action:'Chờ đủ hai tuần có phiếu.'},
};
const presets:[string,Partial<Scenario>][]=[
 ['Giữ như hiện nay',{}],['Tăng giá 5%, mất 3% lượng',{price:5,volume:-3}],['Bếp gọn: bớt 10% giờ, giảm nửa hàng hủy',{hours:-10,wasteCut:50}],['Nguyên liệu tăng 10%',{ingredient:10}],
];
const meetings:[string,string,string,string][]=[
 ['Mỗi tuần, 30 phút','Dashboard vận hành','/app/opsdashboard','Điểm bán giảm, món bán chậm, hàng hủy, giờ công. Chốt việc trong tuần.'],
 ['Mỗi tháng, sau khi đủ số','Tổng quan điều hành','/app','Lãi, chi phí so với trần, kết quả các việc ưu tiên. Giữ, đổi hoặc dừng từng việc.'],
 ['Mỗi quý','Chiến lược kinh doanh','/app/strategy','Chọn lại tối đa bốn ưu tiên, xét điều kiện mở điểm mới, chỉnh giá và thực đơn.'],
];
const references:{name:string;does:string;use:string;links:[string,string][]}[]=[
 {name:'Golden Gate',does:'Chọn bốn ưu tiên cho năm 2026, mở rộng có chọn lọc, đóng điểm chưa đạt kỳ vọng, đầu tư bếp trung tâm.',use:'Mỗi quý tối đa bốn ưu tiên. Mở điểm phải qua điều kiện.',links:[['Bốn ưu tiên','https://doanhnhan.baophapluat.vn/ong-lon-f-b-golden-gate-ky-vong-but-pha-loi-nhuan-nam-2026-don-luc-cho-the-coffee-house.html'],['Đóng điểm','https://doanhnhan.baophapluat.vn/dong-cua-loat-mat-bang-dat-vang-cua-manwah-golden-gate-len-ke-hoach-doanh-thu-van-ty-chia-co-tuc-ty-le-1-12.html']]},
 {name:'Bánh mì Má Hải',does:'Thực đơn gọn, nguồn thu chính là cung cấp nguyên liệu cho xe và ki-ốt, có tiêu chí chọn vị trí riêng.',use:'Gần CHIFAA nhất: bếp trung tâm nuôi nhiều điểm nhỏ. Vì vậy trang này xét từng món và từng điểm.',links:[['Tuổi Trẻ','https://tuoitre.vn/saigontimes/nhuong-quyen-thuong-hieu-fb-hap-dan-nhung-ken-nguoi-choi-106958839.htm'],['Trang công ty','https://banhmimahai.vn/chuoi-banh-mi-lon-nhat-viet-nam-1-000-ki-ot/']]},
 {name:'D1 Concepts',does:'Bộ phận kế hoạch dự báo bán theo ngày, điểm và món, cân công suất bếp, so kế hoạch với thực tế và cảnh báo sớm.',use:'Phần thử kịch bản, công suất bếp và lịch họp.',links:[['Tin tuyển trưởng kế hoạch','https://careerviet.vn/en/search-job/planning-manager.35C8F9C7.html']]},
 {name:'Mô hình trung tâm điều khiển (MISA AMIS)',does:'Mỗi mục tiêu đi kèm chỉ số, việc làm, người phụ trách, giới hạn chi. Xem theo tuần, tháng, quý.',use:'Bảng ưu tiên có số hiện tại, đích, hạn và người phụ trách.',links:[['Bài hướng dẫn','https://amis.misa.vn/262247/phan-ra-chien-luoc-xuong-phong-ban-bang-he-thong-dieu-khien-trung-tam-cua-phong-ban/']]},
 {name:'Thị trường F&B nửa đầu 2026',does:'Khảo sát 481 đơn vị: 43% giảm doanh thu, 88,49% thấy có mô hình giá rẻ gần mình, 35,39% giữ nguyên giá.',use:'Tăng giá từng món, thử ở một điểm trước, không tăng cả thực đơn.',links:[['Báo Đầu Tư','https://baodautu.vn/doanh-thu-fb-dat-432700-ty-dong-chu-quan-van-chua-het-kho-d697230.html']]},
];

/** Trang chiến lược: việc ưu tiên, tăng trưởng, món, điểm bán, kịch bản và điều kiện mở điểm. Lấy số từ cùng nguồn với Tổng quan điều hành. */
export function StrategyDashboard({userId}:{userId:string}){
 const [date,setDate]=useState(today),[tab,setTab]=useState(0);
 const boardQuery=useQuery({queryKey:[userId,'operations-board',date,'last_week'],enabled:!!date,staleTime:60_000,retry:1,queryFn:({signal})=>loadBoard(supabaseReader(signal),date,'last_week')});
 const asOf=boardQuery.data?.as_of??null,start=asOf?`${asOf.slice(0,7)}-01`:'',end=asOf?lastDay(asOf.slice(0,7)):'',ready=!!asOf;
 const financeQuery=useQuery({queryKey:[userId,'executive-finance-period',start,end],enabled:ready,staleTime:30_000,queryFn:async({signal})=>await supabaseReader(signal).rpc('executive_finance_summary',{p_start:start,p_end:end}) as Finance});
 const detailQuery=useQuery({queryKey:[userId,'finance-model-detail',start,end],enabled:ready,staleTime:30_000,queryFn:async({signal})=>await supabaseReader(signal).rpc('finance_model_detail',{p_start:start,p_end:end}) as ModelDetail});
 const foodQuery=useQuery({queryKey:[userId,'food-cost-report',start,asOf],enabled:ready,staleTime:60_000,retry:1,queryFn:({signal})=>loadFoodCostReport(start,asOf!,signal)});
 const stockQuery=useQuery({queryKey:[userId,'dashboard',date],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>await supabaseReader(signal).rpc('dashboard_summary',{p_date:date}) as {inventory_low_count:number|null;inventory_unknown_count:number|null}});
 const cashQuery=useQuery({queryKey:[userId,'executive-cash-balances',date],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>await supabaseReader(signal).rpc('entry_workspace',{p_module:'cash',p_date:date}) as CashWorkspace});
 const historyQuery=useQuery({queryKey:[userId,'strategy-growth',asOf],enabled:ready,staleTime:60_000,retry:1,queryFn:async({signal}):Promise<{history:SalesHistory;sold:number|null}>=>{
  const reader=supabaseReader(signal),[first,past,sales]=await Promise.all([reader.first('sales_documents','sold_on'),reader.rpc('strategy_finance_history',{p_as_of:asOf}),reader.rpc('strategy_sales_breakdown',{p_start:start,p_end:asOf})]);
  const months=(past as {months:{start:string;sales_revenue_vnd:string|null}[]}).months,products=(sales as {products:{sold_quantity:string}[]}).products;
  return {history:{first:String(first??asOf),asOf:asOf!,months:Object.fromEntries(months.filter(row=>Number(row.sales_revenue_vnd)>0).map(row=>[row.start.slice(0,7),Number(row.sales_revenue_vnd)]))},sold:products.reduce((sum,row)=>sum+Number(row.sold_quantity),0)||null};
 }});
 const board=boardQuery.data&&{...boardQuery.data,low_stock:stockQuery.data?.inventory_low_count,unknown_stock:stockQuery.data?.inventory_unknown_count},finance=financeQuery.data,detail=detailQuery.data;
 const stores=board?.periods?storePortfolio(board):[],waste=(board?.stores??[]).reduce((sum,row)=>sum+Number(row.destroyed_value),0),plan=asOf?buildPlan(finance,detail,asOf,waste):null;
 const foodCeiling=targetValue(board?.targets,'foodCost'),labourCeiling=targetValue(board?.targets,'productionLabor'),report=foodQuery.data,menu=report?.available&&foodCeiling!=null?menuMatrix(report,foodCeiling):null;
 const values=finance?calculateExecutiveFinanceValues({taxMonths:finance.tax_months,revenue:finance.sales_revenue_vnd,totalCosts:finance.cost_total_vnd,costsComplete:finance.costs_complete,costs:finance.costs}):null,margin=num(values?.netMargin);
 const base=plan?runScenario(plan,baseScenario):null,gates=plan?expansionGates(plan,margin,stores,{food:foodCeiling,labour:labourCeiling}):[],passed=gates.filter(gate=>gate.pass).length;
 const growth=historyQuery.data?growthMonths(historyQuery.data.history):[],next=growth.find(row=>row.month>(asOf??'').slice(0,7)),basis=growth.find(row=>row.month===(asOf??'').slice(0,7));
 const balances=cashQuery.data?.options.balances??[],cash=balances.length&&balances.every(row=>row.balance_vnd!=null)?balances.reduce((sum,row)=>sum+Number(row.balance_vnd),0):null;
 const link=(path:string,extra:Record<string,string>={})=>`${path}?${new URLSearchParams({date,mode:'month',start,end,...extra})}`;
 const urgent:Issue[]=board?.periods?[...financeAlerts({finance,detail,cash,minCash:targetValue(board.targets,'minCash'),link}).map(alert=>({...alert,before:'',href:alert.href.startsWith('#')?`/app${alert.href}`:alert.href,action:alert.detail})),...boardIssues(board)]:[];
 const failed=[[boardQuery,'số liệu bán hàng'],[financeQuery,'lãi lỗ của tháng'],[detailQuery,'phân bổ chi phí'],[foodQuery,'giá vốn từng món'],[historyQuery,'doanh thu các tháng'],[stockQuery,'tồn kho'],[cashQuery,'số dư quỹ']].filter(([query])=>(query as typeof boardQuery).isError).map(([,label])=>label as string);
 const wait=(text:string)=><p className="strat-wait">{text}</p>,noPlan=financeQuery.isPending||detailQuery.isPending?'Đang tính chi phí của tháng…':'Chưa đủ doanh thu, chi phí hoặc lương theo chấm công của tháng để tính phần này.';
 const noMenu=foodQuery.isPending?'Đang tính giá vốn định mức từng món…':foodCeiling==null?'Chưa đặt trần Food cost trong Kế hoạch & mục tiêu.':'Chưa tính được giá vốn định mức từng món.';
 const stat=(tone:string,label:string,value:string,note:string)=><article className={`strategy-live-stat ${tone}`} key={label}><small>{label}</small><strong>{value}</strong><span>{note}</span></article>;
 return <section className="v15-bar ops-dashboard ops-v2 strategy-live strat-page">
  <header className="strategy-live-hero"><div><span>CHIFAA COMBINE / CHIẾN LƯỢC</span><h1>Chiến lược kinh doanh</h1><p>Củng cố trước, mở rộng sau: sửa lãi trên món, giữ điểm bán, rồi mới mở điểm mới.</p></div><Link href="/app/targets">Kế hoạch &amp; mục tiêu</Link></header>
  <div className="ops-toolbar"><div className="ops-datenav"><input type="date" aria-label="Ngày tham chiếu" value={date} onChange={event=>setDate(event.target.value)}/><button type="button" className="ops-btn ghost" onClick={()=>setDate(today())}>Hôm nay</button></div>{asOf&&<div className="ops-range"><b>Số liệu từ {dayText(start)} đến {fullDay(asOf)}</b><span>Ngày có phiếu bán gần nhất</span></div>}</div>
  {failed.length>0&&<ToastNotice message={`Chưa tải được ${failed.join(', ')}. Các phần khác vẫn dùng được.`} tone="error"/>}
  {!asOf||!board?.periods?wait(boardQuery.isPending?'Đang tải số liệu…':boardQuery.isError?'Cần quyền xem Dashboard và Doanh thu, hoặc tải lại trang.':'Chưa có phiếu bán đến ngày chọn.'):<>
   <div className="strategy-live-stats">
    {stat('green',`Lãi sau thuế, ${rangeText(start,asOf)}`,percentText(margin),`Mục tiêu ${proposed.profitMargin}% doanh thu`)}
    {stat('orange',`Doanh thu cả tháng để lãi ${proposed.profitMargin}%`,base?.target==null?'Chưa đủ số':money(base.target),plan?`Theo nhịp bán hiện nay ước ${money(monthRevenue(plan))}`:'Cần đủ chi phí của tháng')}
    {stat('',next?`Ngưỡng ${monthText(next.month)}`:'Ngưỡng tháng tới',next?.target==null?'Chưa đủ số':money(next.target),`Tăng ${growthRate}% so với ${monthText(asOf.slice(0,7))}${basis?.source==='pace'?', tạm tính':''}`)}
    {stat('','Hai điểm bán lớn nhất',stores.length>1?percentText(stores[0].share+stores[1].share):'Chưa đủ số',stores.length>1?`${stores[0].name} và ${stores[1].name}, trên tổng doanh thu`:'Cần từ hai điểm bán')}
    {stat('purple','Điều kiện mở điểm mới',gates.length?`${passed} trên ${gates.length} đạt`:'Chưa đủ số',gates.length===0?'Cần đủ chi phí của tháng':passed===gates.length?'Có thể xét mở điểm':'Chưa nên mở thêm điểm')}
   </div>
   <nav className="v8-tabs ops-tabs" aria-label="Nội dung chiến lược">{tabs.map((name,index)=><button key={name} type="button" aria-pressed={tab===index} className={tab===index?'active':''} onClick={()=>setTab(index)}><span>{String(index+1).padStart(2,'0')}</span>{name}</button>)}</nav>
   {tab===0&&<PriorityTab board={board} plan={plan} menu={menu} stores={stores} urgent={urgent} asOf={asOf} foodCeiling={foodCeiling} labourCeiling={labourCeiling} setTab={setTab} loading={foodQuery.isPending||financeQuery.isPending||detailQuery.isPending}/>}
   {tab===1&&(historyQuery.data?<GrowthPanel history={historyQuery.data.history} board={board} sold={historyQuery.data.sold}/>:wait(historyQuery.isError?'Chưa tải được doanh thu các tháng.':'Đang tải doanh thu các tháng…'))}
   {tab===2&&(menu&&foodCeiling!=null?<MenuTab menu={menu} ceiling={foodCeiling} period={rangeText(start,asOf)}/>:wait(noMenu))}
   {tab===3&&(stores.length?<StoresTab stores={stores} board={board} plan={plan} period={rangeText(start,asOf)}/>:wait('Chưa có doanh thu theo điểm bán, hoặc cần quyền xem Điểm bán.'))}
   {tab===4&&(plan?<ScenarioTab plan={plan} margin={margin}/>:wait(noPlan))}
   {tab===5&&(plan?<ExpansionTab plan={plan} gates={gates} passed={passed}/>:wait(noPlan))}
   {tab===6&&<PlanTab month={asOf.slice(0,7)} foodCeiling={foodCeiling} labourCeiling={labourCeiling}/>}
   {tab===7&&<Panel title="Học gì từ các đơn vị khác" note="Các công ty không công bố màn hình nội bộ. Phần này dựa trên báo chí, trang công ty và tin tuyển dụng, đọc tháng 12/2026."><div className="strat-refs">{references.map(item=><article key={item.name}><h4>{item.name}</h4><p>{item.does}</p><p><b>Áp dụng: </b>{item.use}</p><p>{item.links.map(([label,url])=><a key={url} href={url} target="_blank" rel="noreferrer"><Icon name="chart" size={13}/>{label}</a>)}</p></article>)}</div></Panel>}
  </>}
 </section>;
}

function PriorityTab({board,plan,menu,stores,urgent,asOf,foodCeiling,labourCeiling,setTab,loading}:{board:Board;plan:Plan|null;menu:Menu|null;stores:StoreRow[];urgent:Issue[];asOf:string;foodCeiling:number|null;labourCeiling:number|null;setTab:(tab:number)=>void;loading:boolean}){
 const gains=plan?priorityGains(plan,menu,stores,labourCeiling):null,falling=stores.filter(row=>row.change!=null&&row.change<=-10),weak=menu?.rows.filter(row=>row.overCeiling>0),pillars=stores.filter(row=>row.role==='Trụ cột'),core=menu?.rows.filter(row=>row.group==='Chủ lực').length;
 const month=nextMonth(asOf.slice(0,7)),after=nextMonth(month),labour=plan?(plan.costs.find(cost=>cost.key==='production')?.month??0)/monthRevenue(plan)*100:null,week=board.periods![0],wasteful=[...stores].sort((a,b)=>b.waste-a.waste)[0];
 const priorities:{title:string;now:string;goal:string;gain:number|null;due:string;go:number}[]=[
  {title:'Giữ điểm bán đang có',now:`${falling.length} điểm giảm từ 10% trong tuần ${rangeText(week.start,week.end)}`,goal:'Không điểm nào giảm quá 10%',gain:gains?.stores??null,due:`${month}-15`,go:3},
  {title:'Sửa lãi trên từng món',now:weak?`${weak.length} món có giá vốn trên ${percentText(foodCeiling,0)} giá bán`:'Chưa đủ giá vốn định mức',goal:foodCeiling==null?'Đặt trần Food cost':`Từng món không quá ${percentText(foodCeiling,0)}`,gain:gains?.menu??null,due:lastDay(month),go:2},
  {title:'Xếp giờ bếp theo đơn',now:labour==null?'Chưa đủ chấm công':`Lương sản xuất ${percentText(labour)} doanh thu`,goal:labourCeiling==null?'Đặt trần nhân sự sản xuất':`Không quá ${percentText(labourCeiling,0)}`,gain:gains?.labour??null,due:lastDay(month),go:4},
  {title:wasteful?.waste?`Giảm hàng hủy, nhiều nhất ở ${wasteful.name}`:'Giữ hàng hủy ở mức thấp',now:plan?`Hàng hủy ${percentText(wasteShare(plan))} doanh thu`:'Chưa đủ số',goal:`Không quá ${percentText(proposed.wasteShare)}`,gain:gains?.waste??null,due:lastDay(after),go:3},
 ].sort((a,b)=>(b.gain??-1)-(a.gain??-1));
 const section=(label:string,size:number)=>({key:label,strong:true,cells:[<span key="g" className="strat-group">{label} ({size})</span>,'','','','','']});
 const rank=(index:number)=><b className="board-place">{index+1}</b>,ordered=(['Xử lý ngay','Theo dõi','Bổ sung số liệu'] as const).map(level=>[level,urgent.filter(task=>task.level===level)] as const),flat=ordered.flatMap(([,rows])=>rows),due:Record<Issue['level'],string>={'Xử lý ngay':'Hôm nay','Theo dõi':'Trong tuần này','Bổ sung số liệu':`Trước ${dayText(lastDay(asOf.slice(0,7)))}`};
 return <><Panel title="Việc bắt buộc phải xem và xử lý" note="Tự lập từ số liệu đang có trong ứng dụng. Bấm tên việc để mở nơi xử lý. Bốn việc cuối bảng là đề xuất, chờ duyệt." aside={<Pill tone={ordered[0][1].length?'bad':'good'}>{ordered[0][1].length} việc cần làm ngay</Pill>}><DataTable columns={[{label:'Việc',left:true},{label:'Đang ở đâu',left:true},{label:'Đích',left:true},{label:'Có thể lấy lại mỗi tháng'},{label:'Hạn'},{label:'Phụ trách',left:true}]}
   rows={[...ordered.flatMap(([level,rows])=>rows.length?[section(level,rows.length),...rows.map(task=>({key:task.title,cells:[<span key="t" className="strat-task">{rank(flat.indexOf(task))}<Link className="strat-link" href={task.href}>{task.title}</Link></span>,task.before?`${task.now}, kỳ trước ${task.before}`:task.now,<span key="a" className="board-wide">{task.action}</span>,'—',due[level],owner]}))]:[]),
    section('Việc của quý tới',priorities.length),...priorities.map((row,index)=>({key:row.title,cells:[<span key="t" className="strat-task">{rank(flat.length+index)}<button type="button" className="strat-link" onClick={()=>setTab(row.go)}>{row.title}</button></span>,row.now,row.goal,row.gain==null?loading?'Đang tính':'Chưa đủ số':row.gain<5000?'Đã đạt':`khoảng ${tidy(row.gain)}`,fullDay(row.due),owner]}))]}/>
   <p className="v15-mini">Số tiền lấy lại được ước theo nhịp bán từ đầu tháng đến {dayText(asOf)}, với giả định đạt đúng đích và lượng bán không đổi. Không cộng dồn bốn số vì các việc ảnh hưởng lẫn nhau.</p></Panel>
  <div className="v15-grid2 board-even"><Panel title="Nên làm"><ul className="strat-list"><li>Dồn sức cho nhóm món chủ lực{core==null?'':`, đang có ${core} món`}.</li><li>Tăng giá từng món, thử ở một điểm trước.</li><li>Làm hàng theo đơn đặt của từng điểm.</li></ul></Panel>
  <Panel title="Chưa nên làm"><ul className="strat-list"><li>Mở thêm điểm khi điều kiện chưa đạt.</li><li>Giảm giá cả thực đơn để cạnh tranh.</li>{pillars.length>0&&<li>Để doanh thu phụ thuộc thêm vào {pillars.map(row=>row.name).join(' và ')}.</li>}</ul></Panel></div></>;
}

function MenuTab({menu,ceiling,period}:{menu:Menu;ceiling:number;period:string}){
 return <><div className="strat-matrix">{menuGroups.map(group=>{const rows=menu.rows.filter(row=>row.group===group.name);return <article key={group.name}><header><Pill tone={group.tone}>{group.name}</Pill><small>{group.rule}</small></header>{rows.length?<ul>{rows.map(row=><li key={row.id}><span>{row.name}</span><b>{money(row.margin)}</b></li>)}</ul>:<p className="board-muted">Chưa có món nào.</p>}{rows.length>0&&<p>{group.action}</p>}</article>;})}</div>
  <Panel title={`Lãi gộp từng món, ${period}`} note={`Bán chạy là từ ${percentText(menu.popular,0)} lượng bán. Lãi gộp cao là từ ${money(menu.average)} mỗi phần, mức bình quân.`} aside={<Link href="/app/recipes">Công thức và giá vốn →</Link>}><DataTable columns={[{label:'Món',left:true},{label:'Bán ra'},{label:'Tỷ trọng'},{label:'Giá bán'},{label:'Giá vốn định mức'},{label:'Lãi mỗi phần'},{label:'Tổng lãi gộp'},{label:`Giá để giá vốn còn ${percentText(ceiling,0)}`},{label:'Nhóm',left:true}]}
   rows={menu.rows.map(row=>({key:row.id,cells:[row.name,plain(row.sold),percentText(row.share),money(row.price),`${money(row.cost)} (${percentText(row.foodCost)})`,money(row.margin),money(row.profit),row.overCeiling>0?<b key="c" className="board-near">{money(row.priceAtCeiling)}</b>:'Đã đạt',<Pill key="g" tone={menuGroups.find(group=>group.name===row.group)!.tone}>{row.group}</Pill>]}))}/>
   {menu.unknown.length>0&&<p className="v15-mini board-near">Chưa đưa vào bảng vì thiếu công thức hoặc giá vật tư: {menu.unknown.join(', ')}.</p>}
   <p className="v15-mini">Giá bán là bình quân của kỳ, sau chiết khấu. Giá vốn theo công thức và giá vật tư ngày bán, khác với giá vốn theo phiếu xuất sản xuất trên Tổng quan. Cột giá để giá vốn còn {percentText(ceiling,0)} là số tính ngược, làm tròn lên 500 đ, không phải giá nên áp dụng ngay.</p></Panel></>;
}

function StoresTab({stores,board,plan,period}:{stores:StoreRow[];board:Board;plan:Plan|null;period:string}){
 const [now,before]=board.periods!,sum=(rows:StoreRow[])=>rows.reduce((all,row)=>all+row.share,0),second=stores[1],lost=plan&&second?runScenario(plan,{...baseScenario,volume:-second.share}).profit:null,kept=plan?runScenario(plan,baseScenario).profit:null;
 return <><div className="v15-grid2 board-even"><Panel title={`Doanh thu theo điểm, ${period}`}><RankBars items={stores.map(row=>({name:row.name,value:row.sales}))} format={money}/></Panel><Panel title="Mức phụ thuộc"><div className="strat-goal"><strong>{percentText(stores[0].share)}</strong><p>doanh thu đến từ {stores[0].name}. Mức đề xuất là không quá {proposed.largestStore}%.</p><dl><dt>Ba điểm lớn nhất</dt><dd>{percentText(sum(stores.slice(0,3)))}</dd>{stores.length>3&&<><dt>Các điểm còn lại</dt><dd>{percentText(sum(stores.slice(3)))}</dd></>}{second&&<><dt>Lãi mỗi tháng nếu mất {second.name}</dt><dd>{tidy(lost)}</dd></>}<dt>Lãi mỗi tháng nếu giữ đủ</dt><dd>{tidy(kept)}</dd></dl></div></Panel></div>
  <Panel title="Vai trò từng điểm bán" note={`Tăng giảm so tuần ${rangeText(now.start,now.end)} với tuần ${rangeText(before.start,before.end)}, chỉ tính điểm có số ngày phiếu bằng nhau.`} aside={<Link href="/app/opsdashboard?compare=last_week&tab=3">Xem ở Dashboard vận hành →</Link>}><DataTable columns={[{label:'Điểm bán',left:true},{label:'Doanh thu'},{label:'Tỷ trọng'},{label:'Mỗi ngày có phiếu'},{label:'Tăng, giảm'},{label:'Hủy'},{label:'Thu hồi'},{label:'Vai trò',left:true},{label:'Việc nên làm',left:true}]}
   rows={stores.map(row=>({key:row.id,cells:[row.name,money(row.sales),percentText(row.share),money(row.perDay),row.change==null?'Chưa so được':<span key="d" className={Math.abs(row.change)<.05?'board-muted':`board-delta ${row.change>0?'pos':'neg'}`}>{row.change>=.05?'▲ ':row.change<=-.05?'▼ ':''}{percentText(Math.abs(row.change))}</span>,plain(row.waste),plain(row.returned),<Pill key="r" tone={roles[row.role].tone}>{row.role}</Pill>,<span key="a" className="board-wide">{row.waste>=50?`Hủy ${plain(row.waste)} phần: đặt lại lượng giao theo từng ngày trong tuần.`:row.role==='Trụ cột'&&row.change!=null&&row.change<=-10?'Đang giảm: gặp ngay tuần này, chốt lượng đặt cố định.':roles[row.role].action}</span>]}))}/>
   <p className="v15-mini">Cách xếp vai trò là đề xuất. Trụ cột: từ 15% doanh thu. Giữ lại: giảm từ 10%. Điểm nhỏ: dưới 150.000 đ mỗi ngày.</p></Panel></>;
}

function ScenarioTab({plan,margin}:{plan:Plan;margin:number|null}){
 const [scenario,setScenario]=useState<Scenario>(baseScenario),base=runScenario(plan,baseScenario),tried=runScenario(plan,scenario),patch=(next:Partial<Scenario>)=>setScenario(old=>({...old,...next}));
 const gap=tried.profit==null||base.profit==null?null:tried.profit-base.profit;
 return <><div className="ops-segment strat-presets" role="group" aria-label="Kịch bản có sẵn">{presets.map(([label,values])=>{const full={...baseScenario,...values},active=JSON.stringify(full)===JSON.stringify(scenario);return <button key={label} type="button" aria-pressed={active} className={active?'active':''} onClick={()=>setScenario(full)}>{label}</button>;})}</div>
  <div className="v15-grid2 board-even"><Panel title="Thay đổi giả định"><Slider label="Giá bán" value={scenario.price} min={-15} max={25} change={price=>patch({price})}/><Slider label="Lượng bán" value={scenario.volume} min={-40} max={50} change={volume=>patch({volume})}/><Slider label="Giá nguyên liệu" value={scenario.ingredient} min={-15} max={40} change={ingredient=>patch({ingredient})}/><Slider label="Giờ sản xuất" value={scenario.hours} min={-30} max={30} change={hours=>patch({hours})}/><Slider label="Hàng hủy giảm được" value={scenario.wasteCut} min={0} max={100} step={5} change={wasteCut=>patch({wasteCut})}/><Amount label="Chi thêm mỗi tháng (thuê kiosk, marketing, người)" value={scenario.extra} change={extra=>patch({extra})}/></Panel>
   <Panel title="Kết quả một tháng đủ ngày" note="Đây là ước tính, không phải số đã xảy ra."><div className="strat-goal" aria-live="polite"><strong className={tried.profit!=null&&tried.profit<0?'strat-negative':''}>{money(tried.profit)}</strong><p>lãi sau thuế tạm tính, bằng {percentText(tried.margin)} doanh thu. {gap==null?'':Math.abs(gap)<1?'Bằng mức giữ như hiện nay.':`${signed(gap)} so với giữ như hiện nay.`}</p>
    <dl><dt>Doanh thu</dt><dd>{money(tried.revenue)}</dd><dt>Doanh thu hòa vốn</dt><dd>{tried.breakEven==null?'Không đạt được':money(tried.breakEven)}</dd><dt>Hòa vốn mỗi ngày</dt><dd>{tried.breakEven==null?'—':money(tried.breakEven/plan.monthDays)}</dd><dt>Doanh thu để lãi {plan.profitTarget}%</dt><dd>{tried.target==null?'Không đạt được':money(tried.target)}</dd></dl></div></Panel></div>
  <Panel title="100 đồng doanh thu đi đâu"><DataTable columns={[{label:'Khoản',left:true},{label:'Hiện nay, mỗi tháng'},{label:'Hiện nay, trên 100 đ'},{label:'Kịch bản, mỗi tháng'},{label:'Kịch bản, trên 100 đ'},{label:'Chênh lệch'}]} rows={tried.costs.map(cost=>{const old=base.costs.find(item=>item.key===cost.key)?.amount??0;return {key:cost.key,cells:[cost.label,money(old),per100(old,base.revenue),money(cost.amount),per100(cost.amount,tried.revenue),Math.abs(cost.amount-old)<1?'—':signed(cost.amount-old)]};})} total={['Lãi sau thuế',money(base.profit),per100(base.profit,base.revenue),money(tried.profit),per100(tried.profit,tried.revenue),gap==null||Math.abs(gap)<1?'—':signed(gap)]}/>
   <p className="v15-mini">Khác mức lãi {percentText(margin)} trên Tổng quan vì ở đây tính đủ {plan.monthDays} ngày bán ({money(monthRevenue(plan))}){plan.once>0?` và bỏ ${money(plan.once)} mua một lần`:''}. Khoản theo tháng lấy đúng số đã ghi. Giả định một nửa lương sản xuất, điện và nước là cố định. Hàng hủy giảm được tính theo tiền nguyên liệu. Thuế chờ kế toán xác nhận.</p></Panel></>;
}

function ExpansionTab({plan,gates,passed}:{plan:Plan;gates:ReturnType<typeof expansionGates>;passed:number}){
 const [point,setPoint]=useState<NewPoint>({rent:0,hours:0,wage:0,other:0,sales:0,setup:0}),result=newPointResult(plan,point),patch=(next:Partial<NewPoint>)=>setPoint(old=>({...old,...next}));
 return <><Panel title={`Điều kiện trước khi mở: ${passed} trên ${gates.length} đạt`} note="Trần giá vốn và lương lấy từ Kế hoạch & mục tiêu. Các mức còn lại là đề xuất, chưa phải quy định. Nên đạt đủ hai tháng liên tiếp."><DataTable columns={[{label:'Điều kiện',left:true},{label:'Mức cần'},{label:'Hiện nay'},{label:'Nguồn mức cần',left:true},{label:'Tình trạng',left:true}]} rows={gates.map(gate=>({key:gate.label,cells:[gate.label,gate.limit==null?'Chưa đặt':`${gate.need} ${percentText(gate.limit,gate.limit%1?1:0)}`,gate.now==null?'Chưa có số':percentText(gate.now),gate.source==='target'?'Kế hoạch & mục tiêu':'Đề xuất',<Pill key="s" tone={gate.pass==null?'muted':gate.pass?'good':'bad'}>{gate.pass==null?'Cần đo':gate.pass?'Đạt':'Chưa đạt'}</Pill>]}))}/></Panel>
  <div className="v15-grid2 board-even"><Panel title="Thử một điểm bán mới" note="Nhập số của mặt bằng đang xem. Không ghi vào sổ."><Amount label="Tiền thuê mỗi tháng" value={point.rent} change={rent=>patch({rent})}/><Amount label="Giờ bán mỗi ngày" value={point.hours} unit="giờ" change={hours=>patch({hours:Math.min(24,hours)})}/><Amount label="Lương bán hàng mỗi giờ" value={point.wage} change={wage=>patch({wage})}/><Amount label="Chi khác mỗi tháng (điện, phí chợ)" value={point.other} change={other=>patch({other})}/><Amount label="Doanh thu dự kiến mỗi ngày" value={point.sales} change={sales=>patch({sales})}/><Amount label="Vốn mở điểm (quầy, tủ, biển)" value={point.setup} change={setup=>patch({setup})}/></Panel>
   <Panel title="Kết quả của điểm đó"><div className="strat-goal" aria-live="polite">{result.fixed===0?<p>Nhập tiền thuê, giờ bán và lương để tính mức bán cần có.</p>:<><strong>{result.perDay==null?'Không hòa vốn được':money(Math.ceil(result.perDay/1000)*1000)}</strong><p>là mức bán mỗi ngày để điểm này hòa vốn, tính 30 ngày bán.</p><dl><dt>Lãi mỗi tháng ở mức dự kiến</dt><dd className={result.profit<0?'strat-negative':''}>{point.sales?money(result.profit):'Nhập doanh thu dự kiến'}</dd><dt>Tiền thuê trên doanh thu</dt><dd>{percentText(result.rentShare)}</dd><dt>Thu hồi vốn</dt><dd>{point.setup===0?'Nhập vốn mở điểm':result.payback==null?'Không thu hồi được':`${plain(result.payback,1)} tháng`}</dd><dt>Chi phí tăng theo hàng bán</dt><dd>{percentText(result.variable)}</dd></dl></>}</div><p className="v15-mini">Giả định bếp còn đủ công suất, chưa trừ hàng hủy và khách chuyển từ điểm cũ sang.</p></Panel></div></>;
}

function PlanTab({month,foodCeiling,labourCeiling}:{month:string;foodCeiling:number|null;labourCeiling:number|null}){
 const first=nextMonth(month),second=nextMonth(first),third=nextMonth(second),title=(value:string)=>monthText(value).replace(/^t/,'T');
 const steps:[string,string,ReactNode,string][]=[
  [`Đến ${fullDay(shiftDate(`${first}-01`,-1))}`,'Chốt số liệu gốc','Nhập đủ phiếu bán, chấm công và hóa đơn điện nước. Cân lại định lượng các món có giá vốn cao.',`Một bộ số ${monthText(month)} không còn ô trống`],
  [title(first),'Sửa lãi trên món và giờ bếp','Thử giá mới cho món vượt trần ở một điểm trong hai tuần. Xếp ca theo đơn đặt trước.',`Giá vốn${foodCeiling==null?'':` không quá ${percentText(foodCeiling,0)}`}, lương sản xuất${labourCeiling==null?' về dưới trần':` không quá ${percentText(labourCeiling,0)}`}`],
  [title(second),'Giữ điểm bán, giảm hàng hủy','Hỏi trước lịch nghỉ lễ, Tết của từng điểm và giảm lượng làm theo lịch đó.',`Hàng hủy không quá ${percentText(proposed.wasteShare)}, các điểm đặt đủ trở lại`],
  [title(third),'Xét mở một điểm thử','Đo công suất bếp. Chỉ mở khi các điều kiện ở mục Mở điểm mới đã đạt.','Quyết định mở hoặc chưa mở, có số kèm theo'],
 ];
 return <><Panel title="Kế hoạch 90 ngày" note="Đề xuất, chờ duyệt. Hai tháng đầu củng cố, tháng thứ ba mới xét mở rộng."><DataTable columns={[{label:'Thời gian',left:true},{label:'Trọng tâm',left:true},{label:'Việc làm',left:true},{label:'Kết quả cần có',left:true}]} rows={steps.map(row=>({key:row[0],cells:[<b key="t">{row[0]}</b>,row[1],row[2],row[3]]}))}/></Panel>
  <Panel title="Lịch xem số và ra quyết định"><DataTable columns={[{label:'Khi nào',left:true},{label:'Mở trang',left:true},{label:'Quyết định gì',left:true}]} rows={meetings.map(row=>({key:row[0],cells:[<b key="t">{row[0]}</b>,<Link key="l" className="strat-link" href={row[2]}>{row[1]}</Link>,row[3]]}))}/></Panel></>;
}
