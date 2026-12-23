'use client';
import {useState} from 'react';
import Decimal from 'decimal.js';
import {formatNumber} from '@/lib/format';
import type {PeriodFigures} from './period-comparison';
import type {ModelDetail} from './finance-model-inputs';
import {costStatus,simulateMonth,scenarioProfit,type CostDriver} from './profit-simulation';

const amount=(n?:Decimal|null)=>n==null?'—':formatNumber(n.toFixed(0))+' đ';
const percent=(n?:Decimal|null)=>n==null?'—':formatNumber(n.mul(100).toFixed(2))+'%';
const D=(n:string|number|Decimal)=>new Decimal(n);
const options=['Đến nay','Cả tháng, gồm mua một lần','Cả tháng, chi thường xuyên','Chi phí theo mục tiêu','Chi phí bằng trần','Lương SX biến đổi hoàn toàn','Lương SX cố định hoàn toàn'];

export function ProfitScenarios({report,detail,end}:{report:PeriodFigures;detail:ModelDetail;end:string}){
 const [target,setTarget]=useState('10'),[capacity,setCapacity]=useState(''),[extra,setExtra]=useState(''),[sale,setSale]=useState('');
 const [edits,change]=useState<Record<string,string>>({});
 const {components,staff,last_sale:last}=detail;
 const tax=report.tax_months?.[0],c=report.costs;
 if(!tax?.whole||!last||!components||report.cost_total_vnd==null||report.sales_revenue_vnd==null||!D(report.sales_revenue_vnd).gt(0))return <p>Chưa đủ doanh thu, chi phí hoặc kỳ tính thuế để mô phỏng hòa vốn.</p>;
 const sales=D(report.sales_revenue_vnd),days=Number(end.slice(-2)),elapsed=Number(last.slice(-2));
 const items:CostDriver[]=[];
 const cost=(field:string)=>D(c[field+'_vnd']!);
 const parts=(...fields:string[])=>fields.reduce((n,k)=>n.plus(components[k]?.amount??0),D(0));
 const once=(...fields:string[])=>fields.reduce((n,k)=>n.plus(components[k]?.once??0),D(0));
 const sx=D(staff?.SX?.earned??0),bh=D(staff?.BH?.earned??0),vp=D(staff?.VP?.earned??0);
 const rest=cost('staff').minus(sx).minus(bh).minus(vp);
 const power=parts('power_kitchen','power_kiosk'),rent=parts('rent_kitchen','rent_kiosk'),water=parts('water'),internet=parts('internet');
 const field=(value:string,key:string)=>edits[key]??value;
 function row(name:string,n:Decimal,goal:number,cap:number,fixed=100,daily=false,single=D(0),productionLabor=false){
  const ratio=(def:number,k:string)=>D(field(String(def),name+k)||'0').div(100);
  items.push({name,productionLabor,amount:n,daily,fixed:ratio(fixed,'fixed'),once:single,goal:ratio(goal,'goal'),cap:ratio(cap,'cap')});
 }
 row('Giá vốn sản xuất',cost('food'),37,38,0,true);
 row('Nhân sự sản xuất',sx,13.5,15,50,true,D(0),true);
 row('Bán hàng chưa tách điểm',bh,7,8,100,true);
 row('Văn phòng và quản lý · lương',vp,2.3,3,100,true);
 if(!rest.isZero())row('Chênh bảng lương và tiền ca',rest,0,0,100,true);
 row('Quản lý, văn phòng',cost('office'),1,1.5,100,false,once('office'));
 row('Thuê mặt bằng',rent,4.5,5);
 row('Điện',power,2.8,3.5,50);
 row('Nước',water,0.3,0.5,50);
 row('Internet',internet,0.1,0.2);
 const otherFixed=cost('fixed').minus(rent).minus(power).minus(water).minus(internet);
 if(otherFixed.gt(0))row('Cố định chưa tách và gas',otherFixed,0,0);
 row('Vận chuyển',cost('delivery'),0.5,1,0,true,once('delivery'));
 row('Hỗ trợ ngoài giảm trừ',cost('recovery'),0,0,0,true,once('recovery'));
 row('Thiết bị và bảo trì',cost('maintenance'),0.5,1,100,false,once('maintenance'));
 row('Khấu hao',cost('depreciation'),0.8,1);
 row('Marketing',cost('marketing'),0.8,1.5,100,false,once('marketing'));
 row('Lãi vay và tài chính',cost('interest_paid').plus(cost('financial')),1,1.5,100,false,once('financial'));
 row('Chi phí khác',cost('other'),0.3,0.5,100,false,once('other'));
 const total=items.reduce((n,r)=>n.plus(r.amount),D(0));
 const complete=total.eq(report.cost_total_vnd)&&rest.gte(0)&&items.every(r=>r.cap.lte(1)&&r.goal.lte(1)&&r.cap.gte(0)&&r.goal.gte(0));
 const m=complete&&target!==''&&D(target).gte(0)&&D(target).lt(100)?simulateMonth({sales:sales.toString(),days,elapsed,target,tax,items}):null;
 const entries=m?[m.actual,m.full,m.recurring,m.goal,m.cap,m.productionVariable,m.productionFixed]:[];
 const thresholds=(r:CostDriver,k:'goal'|'cap'|'fixed')=><input className="model-rate" type="number" min="0" max="100" step="0.1" aria-label={r.name+' '+({goal:'mục tiêu',cap:'trần',fixed:'phần cố định'})[k]} value={field(r[k].mul(100).toString(),r.name+k)} onChange={event=>change({...edits,[r.name+k]:event.target.value})}/>;
 const daily=(required?:Decimal|null)=>required&&days>elapsed?amount(Decimal.max(0,required.minus(sales)).div(days-elapsed)):'—';
 const scenarios=[0,500000,5000000,10000000,20000000,50000000,sales,100000000,110000000,130000000,150000000,200000000,300000000,500000000,m?.recurring.breakEven,m?.recurring.goal,...(sale!==''&&D(sale).gte(0)?[D(sale)]:[])];
 return <details className="model-details"><summary>Ngưỡng chi phí, điểm hòa vốn và doanh thu mục tiêu</summary>
  <p>Mô phỏng theo nhịp bán từ đầu tháng đến ngày {elapsed}/{Number(end.slice(5,7))}. Chi theo ngày quy ra {days} ngày. Chi cố định lấy trọn tháng. Mức trần và giả định dưới đây chỉ dùng cho lần xem này.</p>
  <p>Hai nhóm bán hàng gộp chung. Lương văn phòng và quản lý dùng chung trần. Phần cố định của lương sản xuất, điện và nước mặc định là 50% theo mẫu. Mua một lần chỉ loại khỏi kịch bản chi thường xuyên.</p>
  {otherFixed.gt(0)&&<p className="period-warning">Còn {amount(otherFixed)} chi cố định chưa tách riêng hoặc thuộc gas. Kiểm tra phân loại điện, nước trước khi dùng dự báo.</p>}
  <div className="period-evidence"><table><thead><tr><th>Khoản mục</th><th>Trong kỳ</th><th>% DT</th><th>Mục tiêu %</th><th>Trần %</th><th>Cố định %</th><th>Vượt trần / còn lại</th><th>Đánh giá</th></tr></thead>
   <tbody>{items.map(r=>{const excess=r.amount.minus(r.cap.mul(sales));return <tr key={r.name}><td>{r.name}</td><td>{amount(r.amount)}{r.once.gt(0)&&<small className="model-origin">Một lần {amount(r.once)}</small>}</td><td>{percent(r.amount.div(sales))}</td><td>{thresholds(r,'goal')}</td><td>{thresholds(r,'cap')}</td><td>{thresholds(r,'fixed')}</td><td>{r.cap.isZero()?'—':(excess.gt(0)?'Vượt ':'Còn ')+amount(excess.abs())}</td><td>{costStatus(r.amount,sales,r.cap)}</td></tr>})}</tbody></table></div>
  <div className="model-form"><label>Mục tiêu lãi sau thuế (%)<input type="number" min="0" max="99.9" step="0.1" value={target} onChange={e=>setTarget(e.target.value)}/></label><button onClick={()=>{change({});setTarget('10')}}>Đặt lại giả định</button></div>
  {!m?<p className="period-warning">Kiểm tra số liệu lương, tỷ lệ và tổng nhóm chi phí trước khi mô phỏng.</p>:<>
   <p>Doanh thu ước cả tháng <b>{amount(m.projected)}</b>. Theo chi phí cả tháng gồm mua một lần, mỗi ngày còn lại cần {daily(m.full.breakEven)} để hòa vốn và {daily(m.full.goal)} để đạt mục tiêu.</p>
   <div className="period-evidence"><table><thead><tr><th>Kịch bản</th><th>Chi cố định</th><th>Biến phí / DT</th><th>Hòa vốn</th><th>Đạt lãi {target}%</th><th>Lãi dự báo cả tháng</th></tr></thead><tbody>
    {entries.map((x,i)=><tr key={options[i]}><td>{options[i]}</td><td>{amount(x.fixed)}</td><td>{percent(x.variable)}</td><td>{amount(x.breakEven)}</td><td>{amount(x.goal)}</td><td>{i===0?'—':amount(x.projectedProfit)}</td></tr>)}
   </tbody></table></div>
   <p>Dấu “—” khi thiếu căn cứ hoặc tỷ lệ chi không cho phép đạt mục tiêu. Bảng trên chưa cộng chi phí mở rộng.</p>
   <details className="model-details"><summary>Lãi lỗ theo mức doanh thu · chi thường xuyên</summary>
    <div className="model-form"><label>Doanh thu thử<input type="number" min="0" value={sale} onChange={e=>setSale(e.target.value)}/></label><label>Công suất mỗi bậc (đ)<input type="number" min="1" value={capacity} onChange={e=>setCapacity(e.target.value)}/></label><label>Chi phí thêm mỗi bậc (đ)<input type="number" min="0" value={extra} onChange={e=>setExtra(e.target.value)}/></label></div>
    {(!capacity||!extra||D(capacity).lte(0)||D(extra).lt(0))&&<p>Chưa tính mở rộng vì thiếu công suất hoặc chi phí thêm.</p>}
    <div className="period-evidence"><table><thead><tr><th>Doanh thu</th><th>Lãi sau thuế</th><th>Tỷ suất</th></tr></thead><tbody>{scenarios.map((v,i)=>{
     if(v==null)return null;
     const n=D(v),profit=scenarioProfit(m.recurring,n,capacity?D(capacity):undefined,extra&&D(extra).gte(0)?D(extra):undefined);
     return <tr key={i}><td>{amount(n)}</td><td>{amount(profit)}</td><td>{percent(n.gt(0)&&profit?profit.div(n):null)}</td></tr>;
    })}</tbody></table></div>
   </details>
  </>}
 </details>;
}
