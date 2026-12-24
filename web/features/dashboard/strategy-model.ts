import Decimal from 'decimal.js';
import {num,shiftDate,type Board,type BoardStore} from './board-model';
import type {ModelDetail} from './finance-model-inputs';
import type {FoodCostReport} from './food-cost-report';
import {modelRates} from './management-tax';
import type {PeriodFigures} from './period-comparison';
import {requiredRevenue,scenarioProfit} from './profit-simulation';

/** Phép tính của trang Chiến lược kinh doanh. Cùng cách tách chi phí cố định, biến đổi và thuế với phần hòa vốn của Báo cáo điều hành. */
export type StrategyCost={key:string;label:string;month:number;fixed:number};
export type Plan={days:number;monthDays:number;revenue:number;once:number;profitTarget:number;rates:ReturnType<typeof modelRates>;costs:StrategyCost[];waste:number};
/** price, volume, ingredient, hours: phần trăm tăng giảm. wasteCut: phần trăm hàng hủy giảm được. extra: chi thêm mỗi tháng. */
export type Scenario={price:number;volume:number;ingredient:number;hours:number;wasteCut:number;extra:number};
export const baseScenario:Scenario={price:0,volume:0,ingredient:0,hours:0,wasteCut:0,extra:0};
/** Mức đề xuất, chưa phải quy định. Các trần khác lấy từ Kế hoạch & mục tiêu. */
export const proposed={wasteShare:1.5,largestStore:30,spareKitchen:20,profitMargin:10};

/** Quy chi phí của tháng về một tháng đủ ngày, bỏ khoản mua một lần. null khi thiếu doanh thu, chi phí hoặc chấm công. */
export function buildPlan(finance:PeriodFigures|undefined,detail:ModelDetail|undefined,asOf:string,waste:number,profitTarget=proposed.profitMargin):Plan|null{
 const revenue=num(finance?.sales_revenue_vnd),tax=finance?.tax_months?.[0],components=detail?.components,staff=detail?.staff;
 if(!finance||!tax?.whole||finance.cost_total_vnd==null||revenue==null||revenue<=0||!components||!staff||Object.values(staff).some(row=>row.earned==null))return null;
 const days=Number(asOf.slice(8)),monthDays=Number(shiftDate(`${shiftDate(`${asOf.slice(0,7)}-28`,7).slice(0,7)}-01`,-1).slice(8)),scale=monthDays/days;
 const cost=(field:string)=>num(finance.costs[`${field}_vnd`])??0,part=(...kinds:string[])=>kinds.reduce((sum,kind)=>sum+Number(components[kind]?.amount??0),0),once=(kind:string)=>Number(components[kind]?.once??0),wage=(department:string)=>Number(staff[department]?.earned??0);
 const costs:StrategyCost[]=[];let bought=0;
 const row=(key:string,label:string,amount:number,fixed:number,daily=false,single=0)=>{bought+=single;if(Math.abs(amount)>=.5)costs.push({key,label,month:(amount-single)*(daily?scale:1),fixed});};
 const rent=part('rent_kitchen','rent_kiosk'),power=part('power_kitchen','power_kiosk'),water=part('water'),internet=part('internet');
 row('food','Giá vốn theo sản xuất',cost('food'),0,true);
 row('production','Lương sản xuất',wage('SX'),.5,true);
 row('sales','Lương bán hàng',wage('BH'),1,true);
 row('management','Lương quản lý, văn phòng',wage('VP'),1,true);
 row('staff-rest','Phụ cấp và phần chênh bảng lương',cost('staff')-wage('SX')-wage('BH')-wage('VP'),1,true);
 row('rent','Thuê mặt bằng',rent,1);row('power','Điện',power,.5);row('water','Nước',water,.5);row('internet','Internet',internet,1);
 row('fixed-rest','Cố định khác',cost('fixed')-rent-power-water-internet,1);
 row('office','Chi phí văn phòng',cost('office'),1,false,once('office'));
 row('delivery','Vận chuyển, giao hàng',cost('delivery'),0,true,once('delivery'));
 row('recovery','Hỗ trợ ngoài giảm trừ',cost('recovery'),0,true,once('recovery'));
 row('maintenance','Thiết bị, sửa chữa, bảo trì',cost('maintenance'),1,false,once('maintenance'));
 row('depreciation','Khấu hao',cost('depreciation'),1);
 row('marketing','Marketing',cost('marketing'),1,false,once('marketing'));
 row('financial','Lãi vay và phí tài chính',cost('interest_paid')+cost('financial'),1,false,once('financial'));
 row('other','Chi phí khác',cost('other'),1,false,once('other'));
 return {days,monthDays,revenue,once:bought,profitTarget,rates:modelRates(tax),costs,waste};
}

const costOf=(plan:Plan,key:string)=>plan.costs.find(cost=>cost.key===key)?.month??0;
export const monthRevenue=(plan:Plan)=>plan.revenue/plan.days*plan.monthDays;
/** Hàng hủy đã trừ vào doanh thu nên cộng lại để có doanh số trước khi hủy. */
const foodRatio=(plan:Plan)=>costOf(plan,'food')/plan.monthDays*plan.days/(plan.revenue+plan.waste);
export const wasteShare=(plan:Plan)=>plan.waste/plan.revenue*100;

/** Ước một tháng đủ ngày theo nhịp bán hiện nay, chưa gồm khoản mua một lần. profit null khi chưa đủ căn cứ tính thuế. */
export function runScenario(plan:Plan,scenario:Scenario){
 const volume=1+scenario.volume/100,revenue=monthRevenue(plan)*volume*(1+scenario.price/100);
 const foodSaved=plan.waste/plan.days*plan.monthDays*volume*(1+scenario.ingredient/100)*foodRatio(plan)*scenario.wasteCut/100;
 let fixed=0,variable=0;
 const costs=plan.costs.map(cost=>{
  const rate=cost.key==='food'?1+scenario.ingredient/100:cost.key==='production'?1+scenario.hours/100:1;
  const still=cost.month*cost.fixed*rate,moving=cost.month*(1-cost.fixed)*rate*volume-(cost.key==='food'?foodSaved:0);
  fixed+=still;variable+=moving;
  return {key:cost.key,label:cost.label,amount:still+moving};
 });
 if(scenario.extra){fixed+=scenario.extra;costs.push({key:'extra',label:'Chi thêm',amount:scenario.extra});}
 const model={fixed:new Decimal(fixed),variable:new Decimal(variable).div(revenue),rates:plan.rates},profit=scenarioProfit(model,new Decimal(revenue))?.toNumber()??null;
 if(profit!=null)costs.push({key:'tax',label:'Thuế tạm tính',amount:revenue-fixed-variable-profit});
 return {revenue,costs,profit,margin:profit==null?null:profit/revenue*100,breakEven:requiredRevenue(model,new Decimal(0))?.toNumber()??null,target:requiredRevenue(model,new Decimal(plan.profitTarget).div(100))?.toNumber()??null};
}

export type MenuGroup='Chủ lực'|'Bán nhiều, lời ít'|'Lời khá, bán ít'|'Xem lại';
/** Ma trận thực đơn: bán chạy khi đạt 70% phần chia đều; lời khá khi lãi gộp mỗi phần từ mức bình quân trở lên. */
export function menuMatrix(report:FoodCostReport,ceiling:number){
 const sold=report.rows.filter(row=>Number(row.sold_quantity)>0),known=sold.filter(row=>row.cost_complete&&row.revenue_complete&&row.food_cost_per_quantity_vnd!=null&&row.realized_price_per_quantity_vnd!=null&&Number(row.realized_price_per_quantity_vnd)>0);
 const rows=known.map(row=>{const price=Number(row.realized_price_per_quantity_vnd),cost=Number(row.food_cost_per_quantity_vnd);return {id:row.product_id,name:row.name??row.code??'Món chưa có tên',price,cost,foodCost:cost/price*100,sold:Number(row.sold_quantity),margin:price-cost};});
 const units=rows.reduce((sum,row)=>sum+row.sold,0),average=units?rows.reduce((sum,row)=>sum+row.sold*row.margin,0)/units:0,popular=rows.length?.7/rows.length:0;
 return {average,popular:popular*100,unknown:sold.filter(row=>!known.includes(row)).map(row=>row.name??row.code??'Món chưa có tên'),rows:rows.map(row=>{
  const share=row.sold/units,often=share>=popular,rich=row.margin>=average;
  const group:MenuGroup=often?(rich?'Chủ lực':'Bán nhiều, lời ít'):rich?'Lời khá, bán ít':'Xem lại';
  return {...row,share:share*100,group,profit:row.sold*row.margin,priceAtCeiling:Math.ceil(row.cost/(ceiling/100)/500)*500,overCeiling:Math.max(0,row.cost-row.price*ceiling/100)*row.sold};
 }).sort((a,b)=>b.profit-a.profit)};
}
export type Menu=ReturnType<typeof menuMatrix>;

export type StoreRole='Trụ cột'|'Giữ lại'|'Điểm nhỏ'|'Nuôi thêm'|'Chưa đủ số để xét';
export type StoreRow={id:string;name:string;sales:number;share:number;perDay:number;days:number;change:number|null;lost:number;waste:number;returned:number;role:StoreRole};
/** Vai trò từng điểm bán theo tháng đang xem và hai tuần đủ 7 ngày gần nhất (board mở ở chế độ last_week). */
export function storePortfolio(board:Board):StoreRow[]{
 const stores=(board.stores??[]).filter((row:BoardStore)=>Number(row.revenue_month)>0),all=stores.reduce((sum,row)=>sum+Number(row.revenue_month),0);
 return stores.map(row=>{
  const sales=Number(row.revenue_month),share=sales/all*100,perDay=row.days_month?sales/row.days_month:0,now=Number(row.revenue),before=Number(row.revenue_before);
  const comparable=row.days>0&&row.days===row.days_before&&before>0,change=comparable?(now/before-1)*100:null;
  const role:StoreRole=share>=15?'Trụ cột':row.days_month<7||row.days===0?'Chưa đủ số để xét':change!=null&&change<=-10?'Giữ lại':perDay<150000?'Điểm nhỏ':'Nuôi thêm';
  return {id:row.id,name:row.name,sales,share,perDay,days:row.days_month,change,lost:comparable?Math.max(0,before-now):0,waste:Number(row.destroyed_month),returned:Number(row.returned_month),role};
 }).sort((a,b)=>b.sales-a.sales);
}

export type Gate={label:string;need:string;now:number|null;limit:number|null;atLeast?:boolean;pass:boolean|null;source:'target'|'proposed'};
/** Điều kiện mở điểm mới. pass null khi chưa có số liệu hoặc chưa đặt trần. */
export function expansionGates(plan:Plan,margin:number|null,stores:StoreRow[],ceilings:{food:number|null;labour:number|null}):Gate[]{
 const share=(key:string)=>costOf(plan,key)/monthRevenue(plan)*100;
 const under=(label:string,now:number|null,limit:number|null,source:Gate['source']):Gate=>({label,need:'không quá',now,limit,source,pass:now==null||limit==null?null:Math.round(now*10)<=Math.round(limit*10)});
 return [
  {label:'Lãi sau thuế trên doanh thu',need:'từ',now:margin,limit:plan.profitTarget,atLeast:true,source:'proposed',pass:margin==null?null:margin>=plan.profitTarget},
  under('Giá vốn nguyên liệu trên doanh thu',share('food'),ceilings.food,'target'),under('Lương sản xuất trên doanh thu',share('production'),ceilings.labour,'target'),
  under('Hàng hủy trên doanh thu',wasteShare(plan),proposed.wasteShare,'proposed'),under('Tỷ trọng của điểm bán lớn nhất',stores[0]?.share??null,proposed.largestStore,'proposed'),
  {label:'Công suất bếp còn trống',need:'từ',now:null,limit:proposed.spareKitchen,atLeast:true,source:'proposed',pass:null},
 ];
}

export type NewPoint={rent:number;hours:number;wage:number;other:number;sales:number;setup:number};
/** Một điểm bán mới: mức bán mỗi ngày để đủ bù chi phí của chính điểm đó, và số tháng thu hồi vốn. */
export function newPointResult(plan:Plan,point:NewPoint){
 const variable=['food','production','power','delivery'].reduce((sum,key)=>{const cost=plan.costs.find(item=>item.key===key);return sum+(cost?cost.month*(1-cost.fixed)/monthRevenue(plan):0);},0)+plan.rates.vat.toNumber()+(plan.rates.pit?.toNumber()??0);
 const fixed=point.rent+point.hours*point.wage*30+point.other,profit=point.sales*30*(1-variable)-fixed;
 return {variable:variable*100,fixed,perDay:variable<1?fixed/30/(1-variable):null,profit,payback:profit>0?point.setup/profit:null,rentShare:point.sales>0?point.rent/(point.sales*30)*100:null};
}

/** Tiền có thể lấy lại mỗi tháng ở từng việc ưu tiên, tính trên nhịp bán hiện nay. null khi chưa đủ số. */
export function priorityGains(plan:Plan,menu:Menu|null,stores:StoreRow[],labourCeiling:number|null){
 const toMonth=plan.monthDays/plan.days,revenue=monthRevenue(plan),keep=1-plan.costs.reduce((sum,cost)=>sum+cost.month*(1-cost.fixed),0)/revenue-plan.rates.vat.toNumber()-(plan.rates.pit?.toNumber()??0);
 return {
  menu:menu?menu.rows.reduce((sum,row)=>sum+row.overCeiling,0)*toMonth:null,
  labour:labourCeiling==null?null:Math.max(0,costOf(plan,'production')-revenue*labourCeiling/100),
  waste:Math.max(0,plan.waste-plan.revenue*proposed.wasteShare/100)*toMonth*foodRatio(plan),
  stores:stores.reduce((sum,row)=>sum+row.lost,0)/7*plan.monthDays*keep,
 };
}
