import {resolveCustomTargetFormula} from './custom-target-formulas';
import {fixedNames} from './expense-kinds';
import type {ModelDetail} from './finance-model-inputs';
import type {PeriodFigures} from './period-comparison';

/** Dữ liệu do board-source dựng và các phép tính thuần cho Dashboard vận hành, Tổng quan điều hành. */
export const compareModes={day:'Hôm nay với hôm trước',weekday:'Cùng thứ tuần trước',week:'Tuần này với tuần trước',last_week:'Hai tuần đủ gần nhất',month:'Tháng này với tháng trước',four:'4 ngày cuối tháng trước'} as const;
export type CompareMode=keyof typeof compareModes;
type Amount=string|null;
export type BoardPeriod={start:string;end:string;days:number;documents:number;gross:Amount;revenue:Amount;hours:Amount;produced:Record<string,string>|null;wages:Record<string,Amount>|null};
export type BoardTotals={sold:Amount;delivered:Amount;destroyed:Amount;returned:Amount;made:Amount;rejected:Amount;material_cost:Amount};
export type BoardDay={day:string;revenue:Amount;sold:Amount;produced:Amount;hours:Amount;wage:Amount;destroyed:Amount;returned:Amount};
export type BoardProduct={id:string;code:string;name:string;unit:string|null;sold:string;sold_before:string;revenue:string;made:Amount;made_before:Amount};
export type BoardStore={id:string;name:string;revenue:string;revenue_before:string;revenue_month:string;days:number;days_before:number;days_month:number;destroyed:string;destroyed_before:string;destroyed_month:string;destroyed_value:string;returned:string;returned_before:string;returned_month:string};
export type BoardMonth={month:string;revenue:string;costs:Record<string,string>};
export type Targets=Record<string,{value:string;name:string|null}>;
export type Board={as_of:string|null;periods?:[BoardPeriod,BoardPeriod];mode?:CompareMode;daily?:BoardDay[]|null;totals?:[BoardTotals,BoardTotals];products?:BoardProduct[]|null;stores?:BoardStore[]|null;months?:[BoardMonth,BoardMonth]|null;
 targets?:Targets|null;missing_shifts?:Record<string,string[]>|null;low_stock?:number|null;unknown_stock?:number|null;updated_at?:string};

export const num=(value:Amount|undefined)=>value==null||value===''?null:Number(value);
export const share=(part:number|null,whole:number|null)=>part==null||whole==null||whole<=0?null:part/whole*100;
export const divide=(a:number|null,b:number|null)=>a==null||b==null||b<=0?null:a/b;
export const changePercent=(now:number|null,before:number|null)=>now==null||before==null||before<=0?null:(now/before-1)*100;
export const shiftDate=(date:string,days:number)=>{const value=new Date(`${date}T00:00:00Z`);value.setUTCDate(value.getUTCDate()+days);return value.toISOString().slice(0,10);};

export type Level={text:string;tone:'good'|'near'|'bad'|'unknown'};
/** Mức cảnh báo theo số điểm phần trăm vượt trần: dưới 2 cần theo dõi, từ 2 vượt ngưỡng, từ 4 nghiêm trọng. */
export function ceilingLevel(percent:number|null,ceiling:number|null):Level{
 if(percent==null)return {text:'Chưa có số',tone:'unknown'};
 if(ceiling==null)return {text:'Chưa đặt trần',tone:'unknown'};
 const over=Math.round((percent-ceiling)*10)/10;
 if(over<=0)return {text:'Trong mục tiêu',tone:'good'};
 if(over<2)return {text:'Cần theo dõi',tone:'near'};
 return {text:over<4?'Vượt ngưỡng':'Vượt ngưỡng nghiêm trọng',tone:'bad'};
}
export const targetValue=(targets:Targets|null|undefined,metric:string)=>{const value=targets?.[metric]?.value;return value==null?null:Number(value);};
/** Trần tự đặt tên (sửa chữa, trả vay) được nhận theo tên đã lưu trong Kế hoạch & mục tiêu. */
export function customTarget(targets:Targets|null|undefined,formula:'maintenanceAndDepreciationRate'|'loanInterestRate'){
 const found=Object.entries(targets??{}).find(([metric,target])=>resolveCustomTargetFormula(metric,target.name??'')===formula);
 return found?Number(found[1].value):null;
}

/** Tổng phiếu chi theo nhóm trong tháng. */
export const costGroups:{label:string;kinds:string[];target?:string}[]=[
 {label:'Chi phí cố định',kinds:['rent_kitchen','rent_kiosk','power_kitchen','power_kiosk','water','internet','gas','fixed'],target:'fixedRate'},
 {label:'Văn phòng, quản lý',kinds:['office']},
 {label:'Vận chuyển, giao hàng',kinds:['delivery']},
 {label:'Marketing',kinds:['marketing'],target:'marketingRate'},
 {label:'Thiết bị, sửa chữa, bảo trì',kinds:['maintenance']},
];
export const sumCosts=(costs:Record<string,string>|undefined,kinds:string[])=>{const found=kinds.filter(kind=>costs?.[kind]!=null);return found.length?found.reduce((all,kind)=>all+Number(costs![kind]),0):null;};

export type Issue={title:string;detail:string;now:string;before:string;level:'Xử lý ngay'|'Theo dõi'|'Bổ sung số liệu';href:string;action:string};
const vnd=(value:number)=>`${new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0}).format(value)} đ`;
const pct=(value:number)=>`${new Intl.NumberFormat('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1}).format(value)}%`;
const days=(list:string[])=>list.map(day=>day.slice(5).split('-').reverse().map(Number).join('/')).join(', ');
const departments:Record<string,string>={SX:'sản xuất',BH:'bán hàng'};

/** Việc cần xử lý của Dashboard vận hành, lấy từ chính số liệu đang hiển thị. */
export function boardIssues(board:Board):Issue[]{
 if(!board.periods||!board.totals)return [];
 const [now,before]=board.periods,[sum,sumBefore]=board.totals,issues:Issue[]=[],revenue=num(now.revenue),prior=num(before.revenue);
 for(const [department,list] of Object.entries(board.missing_shifts??{}))if(list.length)issues.push({title:`Ngày bán hàng chưa có chấm công ${departments[department]??department}`,detail:days(list),now:`${list.length} ngày`,before:'',level:'Bổ sung số liệu',href:'/app/attendance',action:'Nhập chấm công. Thiếu ca làm lương và tỷ lệ nhân sự thấp hơn thực tế.'});
 const missing=(board.stores??[]).filter(store=>store.days<store.days_before);
 if(missing.length)issues.push({title:'Điểm bán ít ngày có phiếu hơn kỳ trước',detail:missing.map(store=>`${store.name} (${store.days}/${store.days_before} ngày)`).join(', '),now:`${missing.length} điểm`,before:'',level:'Bổ sung số liệu',href:'/app/sales',action:'Kiểm tra phiếu còn thiếu hoặc ngày điểm bán nghỉ.'});
 const change=now.days===before.days?changePercent(revenue,prior):null;
 if(change!=null&&change<=-5)issues.push({title:'Doanh thu giảm',detail:'Cùng số ngày có phiếu',now:vnd(revenue!),before:vnd(prior!),level:change<=-10?'Xử lý ngay':'Theo dõi',href:'/app/sales',action:'Xem mục 01 và 04 của Dashboard vận hành để tìm ngày và điểm bán giảm.'});
 for(const store of (board.stores??[]).filter(row=>row.days===row.days_before&&(changePercent(num(row.revenue),num(row.revenue_before))??0)<=-20).slice(0,3))issues.push({title:`${store.name} giảm doanh thu`,detail:`Giảm ${pct(-changePercent(num(store.revenue),num(store.revenue_before))!)}`,now:vnd(Number(store.revenue)),before:vnd(Number(store.revenue_before)),level:'Theo dõi',href:'/app/sales',action:'Trao đổi với điểm bán về lượng đặt và món bán chậm.'});
 const labor=share(num(now.wages?.SX),revenue),ceiling=targetValue(board.targets,'productionLabor'),level=ceilingLevel(labor,ceiling);
 if(level.tone==='bad'||level.tone==='near')issues.push({title:'Lương sản xuất trên doanh thu vượt trần',detail:`Trần ${pct(ceiling!)}`,now:pct(labor!),before:share(num(before.wages?.SX),prior)==null?'':pct(share(num(before.wages?.SX),prior)!),level:level.tone==='bad'?'Xử lý ngay':'Theo dõi',href:'/app/attendance',action:'Xếp giờ công theo sản lượng của từng ngày.'});
 for(const [title,part,partBefore,metric] of [['Hàng hủy trên lượng giao vượt trần',sum.destroyed,sumBefore.destroyed,'cancel'],['Hàng thu hồi trên lượng giao vượt trần',sum.returned,sumBefore.returned,'returnRate']] as const){
  const rate=share(num(part),num(sum.delivered)),limit=targetValue(board.targets,metric),old=share(num(partBefore),num(sumBefore.delivered));
  if(rate!=null&&limit!=null&&rate>limit)issues.push({title,detail:`Trần ${pct(limit)}`,now:pct(rate),before:old==null?'':pct(old),level:'Theo dõi',href:'/app/kiosk',action:'Xem mục 05 của Dashboard vận hành để biết điểm bán nào phát sinh nhiều.'});
 }
 if(board.low_stock)issues.push({title:'Vật tư dưới mức tối thiểu',detail:'Tồn kho nguyên liệu hiện tại',now:`${board.low_stock} mặt hàng`,before:'',level:'Xử lý ngay',href:'/app/reorder',action:'Mở Đề xuất đặt hàng để bổ sung.'});
 if(board.unknown_stock)issues.push({title:'Vật tư chưa xác định được tồn',detail:'Thiếu kiểm kê hoặc quy đổi đơn vị',now:`${board.unknown_stock} mặt hàng`,before:'',level:'Bổ sung số liệu',href:'/app/counts',action:'Kiểm kê hoặc bổ sung quy đổi.'});
 const order={'Xử lý ngay':0,'Theo dõi':1,'Bổ sung số liệu':2};
 return issues.sort((a,b)=>order[a.level]-order[b.level]);
}

export type CostRow={key:string;label:string;amount:number|null;ceiling:number|null;note?:string;href?:string};
/** Các dòng chi phí của Tổng quan. Cộng lại đúng bằng tổng chi phí của báo cáo. */
export function costRows(costs:Record<string,Amount>,staff:Record<string,{earned:Amount}>|null|undefined,targets:Targets|null|undefined):CostRow[]{
 const at=(key:string)=>num(costs[key]),known=staff!=null&&Object.values(staff).every(row=>row.earned!=null),total=at('staff_vnd');
 const wage=(department:string)=>known?num(staff[department]?.earned)??0:null;
 const rest=known&&total!=null?total-Object.values(staff).reduce((all,row)=>all+Number(row.earned),0):null;
 const rows:CostRow[]=[{key:'food',label:'Giá vốn theo sản xuất',amount:at('food_vnd'),ceiling:targetValue(targets,'foodCost'),note:'Nguyên liệu đã xuất cho sản xuất'}];
 if(known)rows.push({key:'SX',label:'Lương sản xuất',amount:wage('SX'),ceiling:targetValue(targets,'productionLabor'),note:'Theo chấm công từng ngày'},
  {key:'BH',label:'Lương bán hàng',amount:wage('BH'),ceiling:null,note:'Theo chấm công từng ngày'},
  {key:'VP',label:'Lương quản lý, văn phòng',amount:wage('VP'),ceiling:targetValue(targets,'managementLabor'),note:'Theo chấm công từng ngày'},
  ...(rest?[{key:'staff-rest',label:'Phụ cấp tháng và phần chênh bảng lương',amount:rest,ceiling:null}]:[]));
 else rows.push({key:'staff',label:'Nhân sự (chưa tách bộ phận)',amount:total,ceiling:null});
 const financial='financial_vnd' in costs?(at('interest_paid_vnd')==null||at('financial_vnd')==null?null:at('interest_paid_vnd')!+at('financial_vnd')!):at('interest_paid_vnd');
 rows.push({key:'fixed',label:'Chi phí cố định',amount:at('fixed_vnd'),ceiling:targetValue(targets,'fixedRate'),note:'Thuê, điện, nước, internet'},
  {key:'office',label:'Chi phí văn phòng',amount:at('office_vnd'),ceiling:null,note:'Phiếu chi, không gồm lương'},
  {key:'delivery',label:'Vận chuyển, giao hàng',amount:at('delivery_vnd'),ceiling:null},
  {key:'marketing',label:'Marketing',amount:at('marketing_vnd'),ceiling:targetValue(targets,'marketingRate')},
  {key:'maintenance',label:'Thiết bị, sửa chữa, bảo trì',amount:at('maintenance_vnd'),ceiling:customTarget(targets,'maintenanceAndDepreciationRate')},
  {key:'depreciation',label:'Khấu hao',amount:at('depreciation_vnd'),ceiling:targetValue(targets,'depreciationRate')},
  {key:'financial',label:'Lãi vay và phí tài chính',amount:financial,ceiling:customTarget(targets,'loanInterestRate')},
  {key:'recovery',label:'Hàng hủy, hỗ trợ điểm bán',amount:at('recovery_vnd'),ceiling:null,note:'Chỉ khoản chưa trừ vào doanh thu'},
  {key:'other',label:'Chi phí khác',amount:at('other_vnd'),ceiling:null,note:'Gồm phiếu chưa phân loại'});
 return rows;
}

export type FinanceAlert={title:string;detail:string;href:string;action:string;now:string;level:Issue['level']};
/** Việc còn thiếu làm sai lãi lỗ của kỳ. Tổng quan và Chiến lược kinh doanh dùng chung danh sách này. */
export function financeAlerts({finance,detail,cash,minCash,link}:{finance:PeriodFigures|undefined;detail:ModelDetail|undefined;cash:number|null;minCash:number|null;link:(path:string,extra?:Record<string,string>)=>string}):FinanceAlert[]{
 const alerts:FinanceAlert[]=[],other=num(finance?.costs.other_vnd),recovery=num(finance?.costs.recovery_vnd),missing=(detail?.fixed??[]).filter(item=>item.invoice==null&&item.actual==null&&item.estimate==null).map(item=>fixedNames[item.kind]);
 if(finance?.unconfirmed_expenses)alerts.push({title:`${finance.unconfirmed_expenses} phiếu chi chưa xác định tháng và khoản mục`,now:`${finance.unconfirmed_expenses} phiếu`,detail:'Báo cáo đang tính các phiếu này theo ngày chi, nên tiền trả cho tháng trước vẫn nằm trong chi phí kỳ này.',href:'#period-production',action:'Phân loại',level:'Bổ sung số liệu'});
 if(other!=null&&other>0)alerts.push({title:`${vnd(other)} đang nằm ở Chi phí khác`,now:vnd(other),detail:'Kiểm tra lương, điện, nước đã trả cho tháng trước. Lương đã tính theo chấm công nên phiếu trả lương không cộng thêm.',href:link('/app/cash',{bucket:'other',pnl:'1'}),action:'Xem phiếu',level:'Theo dõi'});
 if(missing.length)alerts.push({title:`Chưa có số tháng này: ${missing.join(', ')}`,now:`${missing.length} khoản`,detail:'Nhập số tạm tính khi chưa có hóa đơn. Nhập 0 nếu tháng này không phát sinh.',href:'#period-production',action:'Nhập số',level:'Bổ sung số liệu'});
 if(finance?.pending_loans)alerts.push({title:`${finance.pending_loans} khoản trả vay chờ tách gốc và lãi`,now:`${finance.pending_loans} khoản`,detail:'Lợi nhuận chưa gồm lãi của các khoản này.',href:'/app/loans',action:'Xem khoản vay',level:'Bổ sung số liệu'});
 if(recovery!=null&&recovery>0)alerts.push({title:`${vnd(recovery)} hàng hủy, hỗ trợ đang tính vào chi phí`,now:vnd(recovery),detail:'Nếu khoản này đã trừ vào doanh thu, phân loại lại thành “Hủy đã giảm doanh thu” để không trừ hai lần.',href:link('/app/cash',{bucket:'recovery'}),action:'Xem phiếu',level:'Theo dõi'});
 if(finance?.unlinked_receipts)alerts.push({title:`${finance.unlinked_receipts} phiếu nhập kho chưa liên kết mua hàng`,now:`${finance.unlinked_receipts} phiếu`,detail:'Không ảnh hưởng giá vốn sản xuất, nhưng cần khớp để đối chiếu công nợ.',href:'/app/stockhistory',action:'Xem kho',level:'Bổ sung số liệu'});
 if(cash!=null&&minCash!=null&&cash<minCash)alerts.push({title:'Tiền mặt và ngân hàng dưới mức tối thiểu',now:vnd(cash),detail:`Hiện có ${vnd(cash)}, mức tối thiểu ${vnd(minCash)}.`,href:'/app/cash',action:'Xem Sổ quỹ',level:'Xử lý ngay'});
 return alerts;
}
