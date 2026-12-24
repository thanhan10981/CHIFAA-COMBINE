import {changePercent,shiftDate,type Level} from './board-model';

/** Ngưỡng tăng trưởng lũy tiến: ngưỡng tháng này luôn tính trên doanh thu thực tế của tháng liền trước, không tính trên ngưỡng cũ. */
export const growthRate=10,quarterRate=30,flatBand=2;
/** app: đủ tháng. pace: ước theo nhịp bán. typed: người dùng nhập thử. partial: tháng bắt đầu dùng phần mềm. */
export type MonthSource='app'|'pace'|'typed'|'partial'|'none';
export type SalesHistory={first:string;asOf:string;months:Record<string,number>};
export type MonthRow={month:string;days:number;elapsed:number;soFar:number;revenue:number|null;source:MonthSource;base:number|null;target:number|null;change:number|null;reached:number|null;level:Level};

export const nextMonth=(month:string)=>shiftDate(`${month}-28`,7).slice(0,7);
export const lastDay=(month:string)=>shiftDate(`${nextMonth(month)}-01`,-1);
export const monthText=(month:string)=>`tháng ${Number(month.slice(5))}/${month.slice(0,4)}`;

/** band là khoảng coi như đi ngang, tính bằng phần trăm về mỗi phía. */
export function growthLevel(change:number|null,rate=growthRate,band=flatBand):Level{
 if(change==null)return {text:'Chưa so được',tone:'unknown'};
 const value=Math.round(change*10)/10;
 if(value>=rate)return {text:'Đạt ngưỡng tăng trưởng',tone:'good'};
 if(value>band)return {text:'Có tăng, chưa đạt ngưỡng',tone:'near'};
 return value>=-band?{text:'Dậm chân tại chỗ',tone:'near'}:{text:'Tụt so với tháng trước',tone:'bad'};
}

/**
 * Tháng đủ ngày lấy số thật, tháng đang chạy ước đủ tháng theo nhịp bán.
 * Tháng bắt đầu dùng phần mềm giữa chừng không dùng để so và không có mặt trong kết quả.
 */
export function growthMonths(history:SalesHistory,typed:Record<string,number>={},rate=growthRate,ahead=6):MonthRow[]{
 const rows:MonthRow[]=[],current=history.asOf.slice(0,7);
 let end=current;for(let step=0;step<ahead;step++)end=nextMonth(end);
 const oldest=[history.first.slice(0,7),...Object.keys(history.months)].sort().find(month=>month>=history.first.slice(0,7)&&month in history.months)??current;
 for(let month=oldest;month<=end;month=nextMonth(month)){
  const close=lastDay(month),days=Number(close.slice(8)),soFar=history.months[month]??0,elapsed=month>current?0:month===current?Number(history.asOf.slice(8)):days;
  let revenue:number|null=null,source:MonthSource='none';
  if(month<=current&&history.first<=`${month}-01`){source=history.asOf>=close?'app':'pace';revenue=source==='app'?soFar:soFar/elapsed*days;}
  else if(typed[month]>0){revenue=typed[month];source='typed';}
  else if(month<=current)source='partial';
  const base=rows.at(-1)?.revenue??null,target=base==null?null:base*(1+rate/100),change=changePercent(revenue,base);
  rows.push({month,days,elapsed,soFar,revenue,source,base,target,change,reached:target==null||revenue==null?null:revenue/target*100,level:growthLevel(change,rate)});
 }
 return rows.filter(row=>row.source!=='partial'||row.month===current);
}

export type QuarterRow={key:string;label:string;baseMonth:string;base:number|null;target:number|null;latest:MonthRow|null;change:number|null;needed:number|null;level:Level};
/**
 * Mục tiêu quý: doanh thu tháng cuối quý phải hơn tháng cuối quý trước đúng rate %. Mốc luôn là doanh thu thực tế.
 * needed là mức tăng mỗi tháng cần có ở các tháng còn lại để kịp mục tiêu.
 */
export function growthQuarters(rows:MonthRow[],rate=quarterRate):QuarterRow[]{
 return rows.filter(row=>Number(row.month.slice(5))%3===0).flatMap(baseRow=>{
  const position=rows.indexOf(baseRow),months=rows.slice(position+1,position+4);if(!months.length)return [];
  const month=Number(months[0].month.slice(5)),latest=[...months].reverse().find(row=>row.revenue!=null)??null,base=baseRow.revenue,target=base==null?null:base*(1+rate/100),change=changePercent(latest?.revenue??null,base);
  const done=latest?months.indexOf(latest)+1:0,onPace=((1+rate/100)**(done/3)-1)*100,start=latest?.revenue??base,left=3-done;
  const needed=target==null||!start||!left?null:((target/start)**(1/left)-1)*100;
  const level:Level=change==null?{text:'Chưa bắt đầu',tone:'unknown'}:change>=rate-.05?{text:'Đạt mục tiêu quý',tone:'good'}:!left?{text:'Không đạt mục tiêu quý',tone:'bad'}:change>=onPace-.05?{text:'Đúng tiến độ',tone:'good'}:change>=0?{text:'Chậm tiến độ',tone:'near'}:{text:'Dưới mốc đầu quý',tone:'bad'};
  return [{key:months[0].month,label:`Quý ${(month+2)/3}/${months[0].month.slice(0,4)}`,baseMonth:baseRow.month,base,target,latest,change,needed,level}];
 });
}

/** Nếu tháng nào cũng đạt ngưỡng thì doanh thu phải lên bao nhiêu, quy ra số phần mỗi ngày. */
export function growthLadder(start:number,month:string,rate:number,perPortion:number|null,count=6){
 const rows:{month:string;target:number;perDay:number;portions:number|null}[]=[];
 let target=start;
 for(let step=0;step<count;step++){month=nextMonth(month);target*=1+rate/100;const perDay=target/Number(lastDay(month).slice(8));rows.push({month,target,perDay,portions:perPortion?perDay/perPortion:null});}
 return rows;
}
