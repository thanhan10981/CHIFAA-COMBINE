import Decimal from 'decimal.js';
import type {SupabaseClient} from '@supabase/supabase-js';
import {browserSupabase} from '@/lib/supabase/browser';
import {costGroups,shiftDate,type Board,type BoardPeriod,type CompareMode,type Targets} from './board-model';

/**
 * Dựng số liệu của Dashboard vận hành từ các RPC và bảng đang có, dưới quyền của người đang đăng nhập.
 * Không cần hàm mới trong cơ sở dữ liệu. Chỉ đọc.
 */
type Row=Record<string,unknown>;
type Value=string|number|null;
export type RowFilter={column:string;from:string;to:string};
export type BoardReader={
 rpc:(name:string,args?:Row)=>Promise<unknown>;
 /** Mọi dòng khớp điều kiện, đã đọc hết các trang. */
 rows:(table:string,columns:string,options?:{range?:RowFilter;posted?:boolean;equals?:Row;notNull?:string})=>Promise<unknown[]>;
 /** Giá trị nhỏ nhất của một cột trong các chứng từ đã ghi. */
 first:(table:string,column:string)=>Promise<unknown>;
};
type SaleLine={product_id:string;delivered:Value;sold:Value;returned:Value;net_revenue_vnd:Value};
type Sale={sold_on:string;store_id:string;delivery_id:string|null;sales_lines:SaleLine[]};
type Adjustment={business_date:string;store_id:string;amount_vnd:Value};
type Batch={produced_on:string;production_batch_lines:{product_id:string;main_quantity:Value;extra_quantity:Value;rejected_quantity:Value}[]};
type Shift={starts_at:string;ends_at:string;break_minutes:number;department_snapshot:string;attendance_pay_snapshots:{hourly_rate_vnd:Value}|{hourly_rate_vnd:Value}[]|null;attendance_allowances:{kind:string;amount_vnd:Value}[]|null};
type Support={returned_on:string;disposition:string;deliveries:{store_id:string}|null;order_return_support_lines:{quantity:Value;support_amount_vnd:Value}[]};
type Delivery={delivery_date:string;delivery_items:{quantity:Value}[]};
type Issue={moved_on:string;inventory_movement_lines:{quantity:Value;unit_cost:Value}[]};
type Target={metric:string;value:Value;display_name:string|null;target_periods:{starts_on:string;ends_on:string;created_at:string}};

const pageSize=500;
/** Máy chủ có thể trả ít dòng hơn số yêu cầu, nên đọc tiếp cho đến khi đủ tổng số dòng. */
export function supabaseReader(signal:AbortSignal):BoardReader{
 const client=browserSupabase() as unknown as SupabaseClient;
 return {
  rpc:async(name,args={})=>{const {data,error}=await client.rpc(name,args).abortSignal(signal);if(error)throw new Error(error.message);return data;},
  first:async(table,column)=>{const {data,error}=await client.from(table).select(column).eq('status','posted').order(column).limit(1).abortSignal(signal);if(error)throw new Error(error.message);return (data[0] as unknown as Row|undefined)?.[column]??null;},
  rows:async(table,columns,{range,posted,equals,notNull}={})=>{
   const all:unknown[]=[];
   for(;;){
    let query=client.from(table).select(columns,{count:'exact'}).order('id').range(all.length,all.length+pageSize-1);
    if(range)query=query.gte(range.column,range.from).lt(range.column,range.to);
    if(posted)query=query.eq('status','posted');
    if(notNull)query=query.not(notNull,'is',null);
    for(const [column,value] of Object.entries(equals??{}))query=query.eq(column,value);
    const {data,error,count}=await query.abortSignal(signal);
    if(error)throw new Error(error.message);
    all.push(...data);
    if(!data.length||all.length>=(count??0))return all;
   }
  },
 };
}

const zero=new Decimal(0);
const add=(values:Value[])=>values.reduce<Decimal>((all,value)=>all.plus(value??0),zero);
/** Không có dòng nào là chưa có số, khác với tổng bằng 0. */
const sumOrNull=(values:Value[])=>values.length?add(values).toString():null;
const monthEnd=(month:string)=>shiftDate(`${shiftDate(month,31).slice(0,7)}-01`,-1);
const vietnamDay=(instant:string)=>new Date(Date.parse(instant)+7*36e5).toISOString().slice(0,10);
const within=(day:string,from:string,to:string)=>day>=from&&day<=to;
const shiftHours=(shift:Shift)=>new Decimal(Date.parse(shift.ends_at)-Date.parse(shift.starts_at)).div(6e4).minus(shift.break_minutes).div(60);
function shiftWage(shift:Shift){
 const pay=[shift.attendance_pay_snapshots].flat()[0];
 if(pay?.hourly_rate_vnd==null)return null;
 return shiftHours(shift).mul(pay.hourly_rate_vnd).toDecimalPlaces(0,Decimal.ROUND_HALF_UP).plus(add((shift.attendance_allowances??[]).filter(row=>row.kind==='daily'||row.kind==='support').map(row=>row.amount_vnd)));
}
const revenueOf=(sales:Sale[],adjustments:Adjustment[])=>{
 const lines=sales.flatMap(sale=>sale.sales_lines);
 return add(lines.map(line=>line.net_revenue_vnd)).plus(add(adjustments.map(row=>row.amount_vnd)));
};

export async function loadBoard(reader:BoardReader,date:string,mode:CompareMode):Promise<Board>{
 const base=await reader.rpc('operations_comparison',{p_date:date,p_mode:mode}) as {as_of:string|null;periods?:[BoardPeriod,BoardPeriod]};
 if(!base.as_of||!base.periods)return {as_of:null};
 const d=base.as_of,[now,before]=base.periods,month=`${d.slice(0,7)}-01`,lastMonth=`${shiftDate(month,-1).slice(0,7)}-01`;
 const weekday=(new Date(`${d}T00:00:00Z`).getUTCDay()+6)%7,firstWeek=shiftDate(d,-weekday-21);
 const from=[firstWeek,now.start,before.start,lastMonth].sort()[0],until=shiftDate(monthEnd(month),1);
 const access=await reader.rpc('my_access') as {permissions:{module:string;action:string}[]};
 const can=(module:string)=>access.permissions.some(row=>row.module===module&&row.action==='view');
 const none=Promise.resolve([]),range=(column:string)=>({column,from,to:until}),midnight=(day:string)=>`${day}T00:00:00+07:00`;
 const read=<T,>(when:boolean,...args:Parameters<BoardReader['rows']>)=>(when?reader.rows(...args):none) as Promise<T[]>;
 const costs=(start:string)=>can('expenses')?reader.rpc('finance_model_detail',{p_start:start,p_end:monthEnd(start)}) as Promise<{components:Record<string,{amount:string}>|null}>:Promise.resolve(null);
 const [allSales,adjustments,batches,shifts,supports,deliveries,issues,products,stores,targetRows,costsNow,costsBefore]=await Promise.all([
  read<Sale>(true,'sales_documents','id,sold_on,store_id,delivery_id,sales_lines!document_id(product_id,delivered,sold,returned,net_revenue_vnd)',{range:range('sold_on'),posted:true}),
  read<Adjustment>(true,'order_revenue_adjustments','id,business_date,store_id,amount_vnd',{range:range('business_date')}),
  read<Batch>(can('production'),'production_batches','id,produced_on,production_batch_lines!batch_id(product_id,main_quantity,extra_quantity,rejected_quantity)',{range:range('produced_on'),posted:true}),
  read<Shift>(can('attendance'),'attendance_shifts','id,starts_at,ends_at,break_minutes,department_snapshot,attendance_pay_snapshots!shift_id(hourly_rate_vnd),attendance_allowances!shift_id(kind,amount_vnd)',{range:{column:'starts_at',from:midnight(from),to:midnight(until)},posted:true}),
  read<Support>(can('returns'),'order_return_supports','id,returned_on,disposition,deliveries!delivery_id(store_id),order_return_support_lines!support_id(quantity,support_amount_vnd)',{range:range('returned_on'),posted:true}),
  read<Delivery>(can('deliveries'),'deliveries','id,delivery_date,delivery_items!delivery_id(quantity)',{range:range('delivery_date'),posted:true}),
  read<Issue>(can('production')&&can('inventory'),'inventory_movements','id,moved_on,inventory_movement_lines!movement_id(quantity,unit_cost)',{range:range('moved_on'),posted:true,equals:{kind:'issue'},notNull:'source_batch_id'}),
  read<{id:string;code:string;name:string;sale_unit:string|null}>(can('products'),'products','id,code,name,sale_unit'),
  read<{id:string;name:string}>(can('stores'),'stores','id,name'),
  read<Target>(can('targets'),'targets','id,metric,value,display_name,target_periods!period_id(starts_on,ends_on,created_at)',{equals:{active:true}}),
  costs(month),costs(lastMonth),
 ]);
 const sales=allSales.filter(sale=>sale.sales_lines.length);
 const work=shifts.map(shift=>({day:vietnamDay(shift.starts_at),department:shift.department_snapshot,hours:shiftHours(shift),wage:shiftWage(shift)}));
 const gone=[...supports.flatMap(row=>row.disposition==='destroyed'||row.disposition==='returned'?row.order_return_support_lines.map(line=>({day:row.returned_on,store:row.deliveries?.store_id,kind:row.disposition,source:'support',quantity:line.quantity,amount:line.support_amount_vnd})):[]),
  ...(can('returns')?sales.flatMap(sale=>sale.sales_lines.filter(line=>Number(line.returned)>0).map(line=>({day:sale.sold_on,store:sale.store_id,kind:'returned',source:'sale',quantity:line.returned,amount:0 as Value}))):[])];
 const made=batches.flatMap(batch=>batch.production_batch_lines.map(line=>({...line,day:batch.produced_on,quantity:add([line.main_quantity,line.extra_quantity]).toString()})));
 const seesWages=can('attendance')&&can('payroll');

 const daily=Array.from({length:21+weekday+1},(_,index)=>shiftDate(firstWeek,index)).map(day=>{
  const sold=sales.filter(row=>row.sold_on===day),lines=sold.flatMap(row=>row.sales_lines),crew=work.filter(row=>row.day===day&&row.department==='SX'),away=gone.filter(row=>row.day===day&&row.source==='support');
  return {day,revenue:lines.length&&lines.every(line=>line.net_revenue_vnd!=null)?revenueOf(sold,adjustments.filter(row=>row.business_date===day)).toString():null,sold:sumOrNull(lines.map(line=>line.sold)),
   produced:sumOrNull(made.filter(row=>row.day===day).map(row=>row.quantity)),hours:crew.length?crew.reduce((all,row)=>all.plus(row.hours),zero).toString():null,
   wage:seesWages&&crew.length&&crew.every(row=>row.wage)?crew.reduce((all,row)=>all.plus(row.wage!),zero).toString():null,
   destroyed:sumOrNull(away.filter(row=>row.kind==='destroyed').map(row=>row.quantity)),returned:sumOrNull(away.filter(row=>row.kind==='returned').map(row=>row.quantity))};
 });

 const totalsOf=({start,end}:BoardPeriod)=>{
  const lines=sales.filter(row=>within(row.sold_on,start,end)),flat=lines.flatMap(row=>row.sales_lines),output=made.filter(row=>within(row.day,start,end));
  const away=(kind:string)=>can('returns')?add(gone.filter(row=>row.kind===kind&&within(row.day,start,end)).map(row=>row.quantity)).toString():null;
  const used=issues.filter(row=>within(row.moved_on,start,end)).flatMap(row=>row.inventory_movement_lines);
  return {sold:sumOrNull(flat.map(line=>line.sold)),
   delivered:can('deliveries')?sumOrNull([...deliveries.filter(row=>within(row.delivery_date,start,end)).flatMap(row=>row.delivery_items.map(item=>item.quantity)),...lines.filter(row=>row.delivery_id==null).flatMap(row=>row.sales_lines.map(line=>line.delivered))]):null,
   destroyed:away('destroyed'),returned:away('returned'),made:sumOrNull(output.map(row=>row.quantity)),rejected:sumOrNull(output.map(row=>row.rejected_quantity)),
   material_cost:used.length&&used.every(line=>line.unit_cost!=null)?used.reduce((all,line)=>all.plus(new Decimal(line.quantity!).abs().mul(line.unit_cost!)),zero).toString():null};
 };

 const spans={now:[now.start,now.end],before:[before.start,before.end],month:[month,d]} as const;
 const salesIn=(span:keyof typeof spans)=>sales.filter(row=>within(row.sold_on,...spans[span]));
 const productRows=products.flatMap(product=>{
  const pick=(span:'now'|'before')=>salesIn(span).flatMap(row=>row.sales_lines).filter(line=>line.product_id===product.id),output=(span:'now'|'before')=>made.filter(row=>row.product_id===product.id&&within(row.day,...spans[span]));
  const current=pick('now'),old=pick('before'),madeNow=output('now'),madeBefore=output('before');
  if(!current.length&&!old.length&&!madeNow.length&&!madeBefore.length)return [];
  const quantity=(rows:typeof made)=>can('production')?add(rows.map(row=>row.quantity)).toString():null;
  return [{id:product.id,code:product.code,name:product.name,unit:product.sale_unit,sold:add(current.map(line=>line.sold)).toString(),sold_before:add(old.map(line=>line.sold)).toString(),revenue:add(current.map(line=>line.net_revenue_vnd)).toString(),made:quantity(madeNow),made_before:quantity(madeBefore)}];
 }).sort((a,b)=>Number(b.sold)-Number(a.sold)||a.code.localeCompare(b.code));

 const storeRows=stores.flatMap(store=>{
  const sold=(span:keyof typeof spans)=>salesIn(span).filter(row=>row.store_id===store.id),changes=(span:keyof typeof spans)=>adjustments.filter(row=>row.store_id===store.id&&within(row.business_date,...spans[span]));
  const away=(span:keyof typeof spans,kind:string)=>gone.filter(row=>row.store===store.id&&row.kind===kind&&within(row.day,...spans[span]));
  const every=['now','before','month'] as const;
  if(!every.some(span=>sold(span).length||changes(span).length||away(span,'destroyed').length||away(span,'returned').length))return [];
  const revenue=(span:keyof typeof spans)=>revenueOf(sold(span),changes(span)).toString(),days=(span:keyof typeof spans)=>new Set(sold(span).map(row=>row.sold_on)).size,quantity=(span:keyof typeof spans,kind:string)=>add(away(span,kind).map(row=>row.quantity)).toString();
  return [{id:store.id,name:store.name,revenue:revenue('now'),revenue_before:revenue('before'),revenue_month:revenue('month'),days:days('now'),days_before:days('before'),days_month:days('month'),
   destroyed:quantity('now','destroyed'),destroyed_before:quantity('before','destroyed'),destroyed_month:quantity('month','destroyed'),destroyed_value:add(away('month','destroyed').map(row=>row.amount)).toString(),
   returned:quantity('now','returned'),returned_before:quantity('before','returned'),returned_month:quantity('month','returned')}];
 }).sort((a,b)=>Number(b.revenue)-Number(a.revenue)||a.name.localeCompare(b.name));

 // Khoản chi của tháng theo kỳ chịu chi phí. Không gồm lãi vay và tiền nhập hàng.
 const monthKinds=costGroups.flatMap(group=>group.kinds);
 const monthOf=(start:string,detail:{components:Record<string,{amount:string}>|null}|null)=>{const end=monthEnd(start);return {month:start,revenue:revenueOf(sales.filter(row=>within(row.sold_on,start,end)),adjustments.filter(row=>within(row.business_date,start,end))).toString(),
  costs:Object.fromEntries(Object.entries(detail?.components??{}).filter(([kind])=>monthKinds.includes(kind)).map(([kind,row])=>[kind,row.amount]))};};

 const targets:Targets={};
 for(const row of targetRows.filter(({target_periods:period})=>period&&period.starts_on<=d&&period.ends_on>=d).sort((a,b)=>b.target_periods.starts_on.localeCompare(a.target_periods.starts_on)||b.target_periods.created_at.localeCompare(a.target_periods.created_at)))targets[row.metric]??={value:String(row.value),name:row.display_name};

 // Ngày trong tháng có bán hàng nhưng bộ phận có ca trong tháng lại chưa có chấm công.
 const soldDays=[...new Set(salesIn('month').map(row=>row.sold_on))].sort(),missing:Record<string,string[]>={};
 for(const department of ['SX','BH']){
  const worked=new Set(work.filter(row=>row.department===department&&within(row.day,month,d)).map(row=>row.day)),days=soldDays.filter(day=>!worked.has(day));
  if(worked.size&&days.length)missing[department]=days;
 }
 return {as_of:d,periods:base.periods,mode,daily,totals:[totalsOf(now),totalsOf(before)],products:can('products')?productRows:null,stores:can('stores')?storeRows:null,
  months:can('expenses')?[monthOf(month,costsNow),monthOf(lastMonth,costsBefore)]:null,targets:can('targets')?targets:null,missing_shifts:can('attendance')?missing:null,updated_at:new Date().toISOString()};
}
