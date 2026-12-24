'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {useState,type ReactNode} from 'react';
import {keepPreviousData,useQuery} from '@tanstack/react-query';
import {browserSupabase} from '@/lib/supabase/browser';
import {ToastNotice} from '@/components/feedback';
import {Icon} from '@/components/icons';
import {loadFoodCostReport} from './food-cost-report';
import {kinds} from './expense-kinds';
import {boardIssues,ceilingLevel,compareModes,costGroups,customTarget,divide,num,share,shiftDate,sumCosts,targetValue,type Board,type BoardPeriod,type BoardTotals,type CompareMode} from './board-model';
import {loadBoard,supabaseReader} from './board-source';
import {ColumnChart,DataTable,Delta,Legend,LevelFlag,Panel,RankBars,ShareChart,dayText,money,percentText,plain,priorColor,rangeText,seriesColors} from './board-parts';

type InventoryGroup={key:string;label:string;item_count:number|null;inventory_value_vnd:string|null;below_minimum_count:number|null;last_count_date:string|null;unknown_quantity_count:number|null;available:boolean};
type InventoryOverview={warehouse_issue:string|null;groups:InventoryGroup[];totals:{item_count:number|null;inventory_value_vnd:string|null;below_minimum_count:number|null}};
type Loaded={board:Board;periods:[BoardPeriod,BoardPeriod];totals:[BoardTotals,BoardTotals]};
const sections=['Doanh thu','Sản xuất','Món bán chạy','Điểm bán','Hủy và thu hồi','Chi phí so với trần','Kho'];
const weekdays=['T2','T3','T4','T5','T6','T7','CN'];
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const million=(value:number)=>plain(value/1e6,1),count=(value:number)=>plain(value);
const total=(values:(number|null)[])=>values.some(value=>value!=null)?values.reduce<number>((all,value)=>all+(value??0),0):null;

/** Trang so sánh hằng ngày: kỳ này với kỳ trước. Lãi lỗ và dòng tiền nằm ở Tổng quan điều hành. */
export function OperationsDashboard({userId}:{userId:string}){
 const search=useSearchParams(),dateParam=search.get('date')??'',modeParam=search.get('compare')??search.get('mode')??'';
 const [date,setDate]=useState(/^\d{4}-\d\d-\d\d$/.test(dateParam)?dateParam:today());
 const [mode,setMode]=useState<CompareMode>(modeParam in compareModes?modeParam as CompareMode:'week');
 const [tab,setTab]=useState(Math.min(sections.length-1,Math.max(0,Math.trunc(Number(search.get('tab')))||0)));
 const query=useQuery({queryKey:[userId,'operations-board',date,mode],enabled:!!date,staleTime:30_000,placeholderData:keepPreviousData,queryFn:async({signal}):Promise<Board>=>{
  try{return await loadBoard(supabaseReader(signal),date,mode);}
  catch(error){throw new Error(error instanceof Error&&error.message==='FORBIDDEN'?'Cần quyền xem Dashboard và Doanh thu.':'Không tải được số liệu vận hành.');}
 }});
 const stockQuery=useQuery({queryKey:[userId,'dashboard',date],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>await supabaseReader(signal).rpc('dashboard_summary',{p_date:date}) as {inventory_low_count:number|null;inventory_unknown_count:number|null}});
 const board=query.data&&{...query.data,low_stock:stockQuery.data?.inventory_low_count,unknown_stock:stockQuery.data?.inventory_unknown_count},loaded=board?.periods&&board.totals?{board,periods:board.periods,totals:board.totals}:null;
 return <section className="v15-bar ops-dashboard ops-v2">
  <header className="ops-head"><div className="ops-head-title"><span className="ops-head-icon"><Icon name="chart" size={20}/></span><div><h2>Dashboard vận hành</h2><p>So sánh kỳ này với kỳ trước, việc cần xử lý, món và điểm bán từ cao đến thấp</p></div></div><div className="ops-head-actions"><Link className="ops-btn" href="/app/targets"><Icon name="target" size={15}/>Kế hoạch &amp; mục tiêu</Link><Link className="ops-btn primary" href="/app/entry"><Icon name="plus" size={15}/>Nhập liệu</Link></div></header>
  <div className="ops-toolbar"><div className="ops-segment board-modes" role="group" aria-label="So sánh với">{Object.entries(compareModes).map(([key,label])=><button key={key} type="button" aria-pressed={mode===key} className={mode===key?'active':''} onClick={()=>setMode(key as CompareMode)}>{label}</button>)}</div>
   <div className="ops-datenav"><input type="date" aria-label="Ngày tham chiếu" value={date} onChange={event=>setDate(event.target.value)}/><button type="button" className="ops-btn ghost" onClick={()=>setDate(today())}>Hôm nay</button></div>
   {loaded&&<div className="ops-range"><b>Kỳ này {rangeText(loaded.periods[0].start,loaded.periods[0].end)}, kỳ trước {rangeText(loaded.periods[1].start,loaded.periods[1].end)}</b><span>{loaded.periods[0].days} ngày có phiếu, kỳ trước {loaded.periods[1].days} ngày</span></div>}
   <button type="button" className="ops-icon-btn ops-refresh" aria-label="Làm mới dữ liệu" title="Làm mới dữ liệu" disabled={query.isFetching} onClick={()=>void query.refetch()}><Icon name="refresh" size={16} className={query.isFetching?'is-spinning':''}/></button></div>
  {query.isError&&<ToastNotice message={query.error.message} tone="error"/>}
  {loaded?<BoardView {...loaded} userId={userId} date={date} tab={tab} setTab={setTab}/>:<p className="ops-source"><Icon name="info" size={14}/><span>{query.isPending?'Đang tải số liệu vận hành…':query.isError?'Chưa có số liệu để hiển thị.':'Chưa có phiếu bán đến ngày chọn.'}</span></p>}
 </section>;
}

function BoardView({board,periods,totals,userId,date,tab,setTab}:Loaded&{userId:string;date:string;tab:number;setTab:(tab:number)=>void}){
 const [now,before]=periods,[sum,sumBefore]=totals,asOf=board.as_of!;
 const revenue=num(now.revenue),prior=num(before.revenue),sameDays=now.days===before.days&&now.days>0;
 const made=num(sum.made),madeBefore=num(sumBefore.made),hours=num(now.hours),hoursBefore=num(before.hours);
 const labor=share(num(now.wages?.SX),revenue),laborBefore=share(num(before.wages?.SX),prior),laborCeiling=targetValue(board.targets,'productionLabor');
 const stores=board.stores??[],comparable=stores.filter(store=>store.days>0&&store.days===store.days_before);
 const up=comparable.filter(store=>Number(store.revenue)>Number(store.revenue_before)).length,down=comparable.filter(store=>Number(store.revenue)<Number(store.revenue_before)).length;
 const issues=boardIssues(board),period=rangeText(now.start,now.end);
 const unevenDays=<span className="board-near">Lệch số ngày phiếu ({now.days}/{before.days})</span>;
 const kpi=(icon:string,tone:string,label:string,value:string,note:ReactNode,badge?:ReactNode)=><article className={`ops-kpi ${tone}`} key={label}><header><span className="ops-kpi-icon"><Icon name={icon} size={15}/></span><small title={label}>{label}</small></header><strong>{value}</strong><p>{note}</p>{badge&&<div className="board-badge">{badge}</div>}</article>;
 return <>
  <p className="ops-source"><Icon name="info" size={14}/><span><b>Số liệu đến {asOf.split('-').reverse().join('/')}</b>, ngày có phiếu bán gần nhất{asOf<date?'. Ngày sau chưa có phiếu nên không đưa vào so sánh.':'.'}</span>{board.updated_at&&<time>Cập nhật {new Date(board.updated_at).toLocaleTimeString('vi-VN')}</time>}</p>
  <div className="ops-kpis"><section className="ops-kpi-group revenue"><h3>Doanh thu và bán hàng</h3><div className="ops-kpi-grid">
   {kpi('chart','orange','Doanh thu thuần',money(revenue),`Kỳ trước ${money(prior)}`,sameDays?<Delta now={revenue} before={prior}/>:unevenDays)}
   {kpi('bag','orange','Sản phẩm bán ra',plain(num(sum.sold)),`Kỳ trước ${plain(num(sumBefore.sold))}`,sameDays?<Delta now={num(sum.sold)} before={num(sumBefore.sold)}/>:unevenDays)}
   {kpi('store','navy','Điểm bán tăng, giảm',`${up} tăng, ${down} giảm`,`${comparable.length} điểm đủ số ngày phiếu để so`)}
   {kpi('return','navy','Hàng hủy, hàng thu hồi',`${plain(num(sum.destroyed))} và ${plain(num(sum.returned))}`,`Kỳ trước ${plain(num(sumBefore.destroyed))} và ${plain(num(sumBefore.returned))}`,<>{percentText(share(total([num(sum.destroyed),num(sum.returned)]),num(sum.delivered)))} lượng giao</>)}
  </div></section><section className="ops-kpi-group revenue"><h3>Sản xuất</h3><div className="ops-kpi-grid">
   {kpi('box','green','Sản lượng sản xuất',plain(made),`Kỳ trước ${plain(madeBefore)}`,<Delta now={made} before={madeBefore}/>)}
   {kpi('clock','blue','Giờ công sản xuất',hours==null?'—':`${plain(hours,1)} giờ`,`Kỳ trước ${hoursBefore==null?'—':`${plain(hoursBefore,1)} giờ`}`,<Delta now={hours} before={hoursBefore} good={-1}/>)}
   {kpi('settings','orange','Năng suất (sản phẩm/giờ)',plain(divide(made,hours),1),`Kỳ trước ${plain(divide(madeBefore,hoursBefore),1)}`,<Delta now={divide(made,hours)} before={divide(madeBefore,hoursBefore)}/>)}
   {kpi('people','blue','Lương sản xuất trên doanh thu',percentText(labor),`Kỳ trước ${percentText(laborBefore)}${laborCeiling==null?'':`, trần ${percentText(laborCeiling,0)}`}`,<LevelFlag level={ceilingLevel(labor,laborCeiling)}/>)}
  </div></section></div>
  <Panel title="Cần xử lý" note="Lấy từ số liệu của kỳ đang chọn. Chấm công và tồn kho tính đến hiện tại."><DataTable empty="Không có việc nào vượt mức cảnh báo." columns={[{label:'Vấn đề',left:true},{label:'Kỳ này'},{label:'Kỳ trước'},{label:'Mức độ',left:true},{label:'Việc cần làm',left:true}]}
   rows={issues.map(issue=>({key:issue.title,cells:[<span className="board-wide" key="t"><b>{issue.title}</b><small className="board-note">{issue.detail}</small></span>,issue.now,issue.before||'—',<span key="l" className={`ops-status-pill ${issue.level==='Xử lý ngay'?'bad':issue.level==='Theo dõi'?'warn':'muted'}`}>{issue.level}</span>,<span className="board-wide" key="a">{issue.action} <Link className="board-open" href={issue.href}>Mở →</Link></span>]}))}/></Panel>
  <nav className="v8-tabs ops-tabs" aria-label="Nhóm báo cáo vận hành">{sections.map((name,index)=><button key={name} type="button" aria-pressed={tab===index} className={tab===index?'active':''} onClick={()=>setTab(index)}><span>{String(index+1).padStart(2,'0')}</span>{name}</button>)}</nav>
  {tab===0&&<RevenueTab board={board} asOf={asOf}/>}
  {tab===1&&<ProductionTab board={board} totals={totals} period={period}/>}
  {tab===2&&<ProductsTab board={board} totals={totals} now={now} userId={userId}/>}
  {tab===3&&<StoresTab board={board} period={period} revenue={revenue} prior={prior} sameDays={sameDays}/>}
  {tab===4&&<WasteTab board={board} asOf={asOf}/>}
  {tab===5&&<CostTab board={board} periods={periods} totals={totals} asOf={asOf}/>}
  {tab===6&&<StockTab userId={userId} date={date}/>}
 </>;
}

function weekRows(board:Board){
 const daily=board.daily??[];
 return [0,1,2,3].map(index=>{const days=daily.slice(index*7,index*7+7),pick=(key:'revenue'|'produced'|'hours'|'wage'|'destroyed'|'returned')=>total(days.map(day=>num(day[key])));
  return {start:days[0]?.day,end:days.at(-1)?.day,days:days.filter(day=>day.revenue!=null).length,revenue:pick('revenue'),produced:pick('produced'),hours:pick('hours'),wage:pick('wage'),destroyed:pick('destroyed'),returned:pick('returned')};
 }).filter(week=>week.start&&week.end).map(week=>({...week,label:rangeText(week.start!,week.end!)}));
}

function RevenueTab({board,asOf}:{board:Board;asOf:string}){
 const daily=board.daily??[],weeks=weekRows(board),monday=daily[21]?.day,on=(day:string)=>num(daily.find(row=>row.day===day)?.revenue);
 const week=monday?weekdays.map((label,index)=>{const day=shiftDate(monday,index),old=shiftDate(day,-7);return {label,day,old,now:day>asOf?null:on(day),before:on(old)};}):[];
 return <><div className="v15-grid2 board-even"><Panel title="Doanh thu từng ngày, triệu đồng" note="Tuần này so với cùng thứ tuần trước" aside={<Legend items={[[priorColor,'Tuần trước'],[seriesColors[0],'Tuần này']]}/>}><ColumnChart label="Doanh thu từng ngày" colors={[priorColor,seriesColors[0]]} names={['tuần trước','tuần này']} format={million} groups={week.map(day=>({label:day.label,values:[day.before,day.now]}))}/></Panel>
  <Panel title="Doanh thu theo tuần, triệu đồng" note={`Tuần cuối tính đến ${dayText(asOf)}`}><ColumnChart label="Doanh thu theo tuần" colors={[seriesColors[0]]} names={['doanh thu']} format={million} groups={weeks.map(item=>({label:item.label,values:[item.revenue]}))}/></Panel></div>
  <Panel title="Từng ngày trong tuần"><DataTable columns={[{label:'Thứ',left:true},{label:'Ngày tuần trước'},{label:'Doanh thu tuần trước'},{label:'Ngày tuần này'},{label:'Doanh thu tuần này'},{label:'Tăng, giảm'},{label:'Phần trăm'}]} rows={week.map(day=>({key:day.label,cells:[<b key="l">{day.label}</b>,dayText(day.old),money(day.before),dayText(day.day),day.now==null?'Chưa có phiếu':money(day.now),day.now==null||day.before==null?'—':money(day.now-day.before),day.now==null||day.before==null?'—':<Delta key="d" now={day.now} before={day.before}/>]}))}/></Panel>
  <Panel title="Xu hướng bốn tuần"><DataTable columns={[{label:'Tuần',left:true},{label:'Ngày có phiếu'},{label:'Doanh thu thuần'},{label:'Sản lượng'},{label:'Năng suất (sp/giờ)'},{label:'Hàng hủy'},{label:'Thu hồi'},{label:'Lương SX trên doanh thu'}]} rows={weeks.map(item=>({key:item.label,cells:[item.label,plain(item.days),money(item.revenue),plain(item.produced),plain(divide(item.produced,item.hours),1),plain(item.destroyed),plain(item.returned),percentText(share(item.wage,item.revenue))]}))}/></Panel></>;
}

function ProductionTab({board,totals:[sum,before],period}:{board:Board;totals:[BoardTotals,BoardTotals];period:string}){
 const products=[...(board.products??[])].sort((a,b)=>Number(b.made)-Number(a.made)),items=products.map(row=>({name:row.name,value:Number(row.made??0)})),made=num(sum.made),rejected=num(sum.rejected),limit=targetValue(board.targets,'defect');
 return <><div className="v15-grid2 board-even"><Panel title="Tỷ trọng sản xuất" note={`Kỳ này ${period}`}><ShareChart label="Tỷ trọng sản xuất theo món" items={items} format={count}/></Panel><Panel title="Số lượng làm ra, nhiều đến ít"><RankBars items={items} format={count}/></Panel></div>
  <Panel title="Sản xuất từng món" note={`Hàng lỗi ${plain(rejected)} sản phẩm, bằng ${percentText(share(rejected,made),2)} sản lượng${limit==null?'':`, trần ${percentText(limit)}`}`} aside={<Link href="/app/entry-production">Mở phiếu sản xuất →</Link>}><DataTable columns={[{label:'Món',left:true},{label:'Làm ra'},{label:'Kỳ trước'},{label:'Tăng, giảm'},{label:'Bán ra'},{label:'Làm ra trừ bán ra'}]} rows={products.filter(row=>Number(row.made)||Number(row.made_before)).map(row=>({key:row.id,cells:[row.name,plain(num(row.made)),plain(num(row.made_before)),<Delta key="d" now={num(row.made)} before={num(row.made_before)}/>,plain(Number(row.sold)),plain(Number(row.made)-Number(row.sold))]}))} total={['Tổng',plain(made),plain(num(before.made)),<Delta key="d" now={made} before={num(before.made)}/>,plain(num(sum.sold)),made==null||sum.sold==null?'—':plain(made-Number(sum.sold))]}/></Panel></>;
}

function ProductsTab({board,totals:[sum,before],now,userId}:{board:Board;totals:[BoardTotals,BoardTotals];now:BoardPeriod;userId:string}){
 const food=useQuery({queryKey:[userId,'food-cost-report',now.start,now.end],staleTime:30_000,queryFn:({signal})=>loadFoodCostReport(now.start,now.end,signal)});
 const rates=new Map((food.data?.rows??[]).map(row=>[row.product_id,row.cost_complete&&row.food_cost_rate!=null?Number(row.food_cost_rate)*100:null])),ceiling=targetValue(board.targets,'foodCost'),sold=num(sum.sold);
 const products=(board.products??[]).filter(row=>Number(row.sold)||Number(row.sold_before)),items=products.map(row=>({name:row.name,value:Number(row.sold)}));
 return <><div className="v15-grid2 board-even"><Panel title="Tỷ trọng bán ra" note={`Kỳ này ${rangeText(now.start,now.end)}`}><ShareChart label="Tỷ trọng bán ra theo món" items={items} format={count}/></Panel><Panel title="Bán chạy nhất đến chậm nhất"><RankBars items={items} format={count}/></Panel></div>
  <Panel title="Món bán, nhiều nhất đến ít nhất" note={food.isPending?'Đang tính giá vốn định mức từng món…':food.isError?'Chưa tính được giá vốn định mức. Các cột khác vẫn đầy đủ.':'Giá vốn định mức tính theo công thức và giá vật tư ngày bán, khác với giá vốn theo phiếu xuất sản xuất trên Tổng quan.'} aside={<Link href="/app/recipes">Công thức và giá vốn →</Link>}><DataTable columns={[{label:'Món',left:true},{label:'Bán ra'},{label:'Kỳ trước'},{label:'Tăng, giảm'},{label:'Tỷ trọng'},{label:'Doanh thu'},{label:'Giá vốn định mức'},{label:`So với trần${ceiling==null?'':` ${percentText(ceiling,0)}`}`,left:true}]} rows={products.map(row=>{const rate=rates.get(row.id)??null;return {key:row.id,cells:[row.name,plain(Number(row.sold)),plain(Number(row.sold_before)),<Delta key="d" now={Number(row.sold)} before={Number(row.sold_before)}/>,percentText(share(Number(row.sold),sold)),money(Number(row.revenue)),percentText(rate),<LevelFlag key="l" level={ceilingLevel(rate,ceiling)}/>]};})} total={['Tổng',plain(sold),plain(num(before.sold)),<Delta key="d" now={sold} before={num(before.sold)}/>,sold?'100,0%':'—',money(products.reduce((all,row)=>all+Number(row.revenue),0)),'','']}/></Panel></>;
}

function StoresTab({board,period,revenue,prior,sameDays}:{board:Board;period:string;revenue:number|null;prior:number|null;sameDays:boolean}){
 const stores=board.stores??[],items=stores.map(row=>({name:row.name,value:Number(row.revenue)}));
 return <><div className="v15-grid2 board-even"><Panel title="Tỷ trọng doanh thu" note={`Kỳ này ${period}`}><ShareChart label="Tỷ trọng doanh thu theo điểm bán" items={items} format={money}/></Panel><Panel title="Doanh thu, cao xuống thấp"><RankBars items={items} format={money}/></Panel></div>
  <Panel title="Xếp hạng điểm bán" note="Doanh thu sau giảm trừ. Điểm lệch số ngày phiếu không tính tăng giảm." aside={<Link href="/app/sales">Mở Doanh thu →</Link>}><DataTable columns={[{label:'Điểm bán',left:true},{label:'Kỳ này'},{label:'Kỳ trước'},{label:'Tăng, giảm'},{label:'Tỷ trọng'},{label:'Ngày có phiếu'},{label:'Kỳ trước (ngày)'},{label:'Từ đầu tháng'}]} rows={stores.map((row,index)=>({key:row.id,cells:[<span key="n"><b className="board-place">{index+1}</b>{row.name}</span>,money(Number(row.revenue)),money(Number(row.revenue_before)),row.days===0&&row.days_before===0?'Không bán':row.days_before===0?'Mới có doanh thu':row.days!==row.days_before?<span key="m" className="board-near">Lệch {Math.abs(row.days_before-row.days)} ngày phiếu</span>:<Delta key="d" now={Number(row.revenue)} before={Number(row.revenue_before)}/>,percentText(share(Number(row.revenue),revenue)),plain(row.days),plain(row.days_before),money(Number(row.revenue_month))]}))} total={['Tổng',money(revenue),money(prior),sameDays?<Delta key="d" now={revenue} before={prior}/>:<span key="m" className="board-near">Lệch số ngày phiếu</span>,revenue?'100,0%':'—','','',money(stores.reduce((all,row)=>all+Number(row.revenue_month),0))]}/></Panel></>;
}

function WasteTab({board,asOf}:{board:Board;asOf:string}){
 const weeks=weekRows(board),month=`tháng ${Number(asOf.slice(5,7))}`,rows=(board.stores??[]).filter(row=>[row.destroyed,row.destroyed_before,row.destroyed_month,row.returned,row.returned_before,row.returned_month].some(Number)).sort((a,b)=>Number(b.destroyed_month)+Number(b.returned_month)-Number(a.destroyed_month)-Number(a.returned_month));
 const all=(key:'destroyed'|'destroyed_before'|'destroyed_month'|'destroyed_value'|'returned'|'returned_before'|'returned_month')=>rows.reduce((value,row)=>value+Number(row[key]),0);
 return <><div className="v15-grid2 board-even"><Panel title="Hàng hủy và thu hồi theo tuần" note={`Tuần cuối tính đến ${dayText(asOf)}`} aside={<Legend items={[[seriesColors[1],'Hủy'],[seriesColors[3],'Thu hồi']]}/>}><ColumnChart label="Hàng hủy và thu hồi theo tuần" colors={[seriesColors[1],seriesColors[3]]} names={['hủy','thu hồi']} format={count} groups={weeks.map(item=>({label:item.label,values:[item.destroyed,item.returned]}))}/></Panel>
  <Panel title={`Hàng hủy và thu hồi ${month}`} note="Cộng cả hai loại, nhiều nhất đến ít nhất"><RankBars items={rows.map(row=>({name:row.name,value:Number(row.destroyed_month)+Number(row.returned_month)}))} format={count}/></Panel></div>
  <Panel title="Chi tiết theo điểm bán" note="Số lượng theo sản phẩm. Giá trị hủy là số đã trừ vào doanh thu của điểm bán."><DataTable empty="Tháng này chưa ghi hàng hủy hoặc thu hồi." columns={[{label:'Điểm bán',left:true},{label:'Hủy kỳ này'},{label:'Hủy kỳ trước'},{label:'Thu hồi kỳ này'},{label:'Thu hồi kỳ trước'},{label:`Hủy ${month}`},{label:`Thu hồi ${month}`},{label:`Giá trị hủy ${month}`},{label:'Hủy trên doanh thu'}]} rows={rows.map(row=>({key:row.id,cells:[row.name,plain(Number(row.destroyed)),plain(Number(row.destroyed_before)),plain(Number(row.returned)),plain(Number(row.returned_before)),plain(Number(row.destroyed_month)),plain(Number(row.returned_month)),money(Number(row.destroyed_value)),percentText(share(Number(row.destroyed_value),Number(row.revenue_month)))]}))} total={['Tổng',plain(all('destroyed')),plain(all('destroyed_before')),plain(all('returned')),plain(all('returned_before')),plain(all('destroyed_month')),plain(all('returned_month')),money(all('destroyed_value')),percentText(share(all('destroyed_value'),(board.stores??[]).reduce((value,row)=>value+Number(row.revenue_month),0)))]}/></Panel></>;
}

function CostTab({board,periods:[now,before],totals:[sum,sumBefore],asOf}:{board:Board;periods:[BoardPeriod,BoardPeriod];totals:[BoardTotals,BoardTotals];asOf:string}){
 const revenue=num(now.revenue),months=board.months,targets=board.targets;
 const line=(label:string,current:number|null,prior:number|null,ceiling:number|null)=>{const rate=share(current,revenue);return {key:label,cells:[label,money(current),money(prior),<Delta key="d" now={current} before={prior} good={-1}/>,percentText(rate),percentText(ceiling),<LevelFlag key="l" level={current==null?{text:label.startsWith('Lương')?'Chưa có chấm công':'Chưa có số',tone:'unknown'}:ceilingLevel(rate,ceiling)}/>]};};
 const monthly=months?costGroups.flatMap(group=>{
  const [current,last]=months,amount=sumCosts(current.costs,group.kinds),old=sumCosts(last.costs,group.kinds),rate=share(amount,Number(current.revenue)),ceiling=group.target?targetValue(targets,group.target):group.kinds[0]==='maintenance'?customTarget(targets,'maintenanceAndDepreciationRate'):null;
  const child=group.kinds.length>1?group.kinds.filter(kind=>current.costs[kind]!=null||last.costs[kind]!=null):[];
  const cells=(label:ReactNode,a:number|null,b:number|null,flag:ReactNode,limit:number|null)=>[label,a==null?'Chưa có số':money(a),b==null?'—':money(b),a==null||b==null?'—':<Delta key="d" now={a} before={b} good={-1}/>,percentText(share(a,Number(current.revenue))),percentText(limit),flag];
  return [{key:group.label,strong:child.length>0,cells:cells(group.label,amount,old,<LevelFlag key="l" level={ceilingLevel(rate,ceiling)}/>,ceiling)},
   ...child.map(kind=>({key:kind,cells:cells(<span key="k" className="board-note">{kinds[kind]}</span>,num(current.costs[kind]),num(last.costs[kind]),'',null)}))];
 }):[];
 return <><Panel title="Nhân sự và nguyên liệu của kỳ đang chọn" note="Lương theo bộ phận ghi trên bảng chấm công từng ngày. Nguyên liệu theo phiếu xuất sản xuất."><DataTable columns={[{label:'Khoản',left:true},{label:'Kỳ này'},{label:'Kỳ trước'},{label:'Tăng, giảm'},{label:'Trên doanh thu'},{label:'Trần'},{label:'Nhận xét',left:true}]} rows={[line('Nguyên liệu xuất sản xuất',num(sum.material_cost),num(sumBefore.material_cost),targetValue(targets,'foodCost')),line('Lương sản xuất',num(now.wages?.SX),num(before.wages?.SX),targetValue(targets,'productionLabor')),line('Lương bán hàng',num(now.wages?.BH),num(before.wages?.BH),null),line('Lương quản lý, văn phòng',num(now.wages?.VP),num(before.wages?.VP),targetValue(targets,'managementLabor'))]}/></Panel>
  <section className="v14-box v14-dashpanel"><div className="v14-section-head"><div className="v14-dash-heading"><h3>Chi phí tháng {Number(asOf.slice(5,7))} so với tháng trước và trần</h3><small>Theo tháng chịu chi phí, không theo ngày trả tiền. Doanh thu tính đến {dayText(asOf)}.</small></div><Link className="v14-dash-action" href="/app/targets"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M4 6h12M4 14h12"/><circle cx="8" cy="6" r="2"/><circle cx="12" cy="14" r="2"/></svg><span>Cài ngưỡng mục tiêu</span><svg className="v14-dash-action-arrow" aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M4 10h11m-4-4 4 4-4 4"/></svg></Link></div>
   <div className="v15-body"><DataTable empty="Cần quyền xem chi phí." columns={[{label:'Khoản',left:true},{label:'Tháng này'},{label:'Tháng trước'},{label:'Tăng, giảm'},{label:'Trên doanh thu'},{label:'Trần'},{label:'Nhận xét',left:true}]} rows={monthly}/></div></section></>;
}

function StockTab({userId,date}:{userId:string;date:string}){
 const query=useQuery({queryKey:[userId,'operations-inventory-overview',date],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('operations_inventory_overview',{p_date:date}).abortSignal(signal);if(error)throw new Error('Không tải được tổng hợp kho.');return data as InventoryOverview;}});
 const totals=query.data?.totals;
 return <Panel title="Tồn kho theo nhóm" note="Số lượng còn thiếu của từng mặt hàng nằm ở Cảnh báo và bổ sung hàng." aside={<Link href="/app/reorder">Mở Cảnh báo và bổ sung hàng →</Link>}>
  {query.isError?<p role="alert">{query.error.message}</p>:query.isPending?<p className="board-muted">Đang tải tồn kho…</p>:<>{query.data.warehouse_issue&&<p className="board-near">{query.data.warehouse_issue}</p>}
   <DataTable columns={[{label:'Nhóm',left:true},{label:'Số mặt hàng'},{label:'Dưới tối thiểu'},{label:'Chưa rõ số lượng'},{label:'Kiểm kê gần nhất'},{label:'Giá trị tồn'}]} rows={query.data.groups.map(row=>({key:row.key,cells:[row.label,plain(row.item_count),plain(row.below_minimum_count),plain(row.unknown_quantity_count),row.last_count_date?dayText(row.last_count_date):'—',money(num(row.inventory_value_vnd))]}))} total={['Tổng',plain(totals?.item_count),plain(totals?.below_minimum_count),'','',money(num(totals?.inventory_value_vnd))]}/></>}
 </Panel>;
}
