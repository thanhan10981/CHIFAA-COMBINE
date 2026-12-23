'use client';
import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import Decimal from 'decimal.js';
import {browserSupabase} from '@/lib/supabase/browser';
import {formatNumber} from '@/lib/format';
type Period={start:string;end:string;days:number;documents:number;gross:string|null;revenue:string|null;hours:string|null;produced:Record<string,string>|null;wages:Record<string,string|null>|null};
type Compare={as_of:string|null;periods?:[Period,Period]};
const modes={day:'Ngày có phiếu gần nhất với hôm trước',weekday:'Cùng thứ tuần trước',week:'Tuần này với cùng số ngày tuần trước',last_week:'Hai tuần đủ gần nhất',month:'Tháng này với cùng kỳ tháng trước',four:'Bốn ngày cùng thứ với cuối tháng trước'};
const date=(day:string)=>day.split('-').reverse().join('/');
const display=(n?:string|null,suffix='')=>n==null?'—':formatNumber(new Decimal(n).toDecimalPlaces(2).toString())+suffix;
const ratio=(a?:string|null,b?:string|null,factor=1)=>a!=null&&b!=null&&new Decimal(b).gt(0)?new Decimal(a).div(b).mul(factor).toString():null;
export function OperationsComparison({userId,reference}:{userId:string;reference:string}){
 const [mode,change]=useState('week');
 const query=useQuery({queryKey:[userId,'operations-comparison',reference,mode],enabled:!!reference,staleTime:30000,queryFn:async({signal})=>{
  const {data,error}=await browserSupabase().rpc('operations_comparison',{p_date:reference,p_mode:mode}).abortSignal(signal);
  if(error)throw new Error('Không tải được đối chiếu vận hành. Kiểm tra quyền xem doanh thu.');
  return data as Compare;
 }});
 const pair=query.data?.periods;
 const periodLabel=(p:Period)=>date(p.start)+(p.end===p.start?'':' – '+date(p.end));
 function comparison([x,y]:[Period,Period]){
  const missing=x.days!==y.days||x.days===0;
  function row(name:string,a?:string|null,b?:string|null,suffix=' đ',needsSales=false){
   const diff=a==null||b==null||(missing&&needsSales)?null:new Decimal(a).minus(b);
   const change=diff==null?null:suffix==='%'?display(diff.toString(),' điểm %'):display(ratio(diff.toString(),b,100),'%');
   return <tr key={name}><td>{name}</td><td>{display(a,suffix)}</td><td>{display(b,suffix)}</td><td>{display(diff?.toString(),suffix)}</td><td>{change??'—'}</td></tr>;
  }
  const units=Array.from(new Set([...Object.keys(x.produced??{}),...Object.keys(y.produced??{})]));
  return <>
   <p>Đến {date(query.data!.as_of!)} · Kỳ này có {x.days} ngày ghi nhận bán hàng, kỳ trước có {y.days} ngày. {missing?'Chênh số ngày có phiếu nên chưa kết luận tăng giảm doanh thu.':''}</p>
   <div className="period-evidence"><table><thead><tr><th>Chỉ tiêu</th><th>{periodLabel(x)}</th><th>{periodLabel(y)}</th><th>Chênh lệch</th><th>Biến động</th></tr></thead>
    <tbody>
     {row('Doanh thu sau giảm trừ',x.revenue,y.revenue,' đ',true)}
     {row('Phiếu bán đã ghi',String(x.documents),String(y.documents),'')}
     {row('Giờ công sản xuất',x.hours,y.hours,' giờ')}
     {units.map(u=>row('Sản lượng · '+u,x.produced?.[u],y.produced?.[u],' '+u))}
     {units.map(u=>row('Năng suất · '+u+'/giờ',ratio(x.produced?.[u],x.hours),ratio(y.produced?.[u],y.hours),' '+u+'/giờ'))}
     {row('Lương sản xuất',x.wages?.SX,y.wages?.SX)}
     {row('Lương bán hàng',x.wages?.BH,y.wages?.BH)}
     {row('Lương văn phòng',x.wages?.VP,y.wages?.VP)}
     {row('Lương SX / doanh thu',ratio(x.wages?.SX,x.revenue,100),ratio(y.wages?.SX,y.revenue,100),'%',true)}
    </tbody></table></div>
   <p>So sánh đến ngày có phiếu bán gần nhất trong hoặc trước ngày chọn. Tiền công tính theo ca. Chưa có ca hoặc thiếu đơn giá thì để trống.</p>
  </>;
 }
 return <section className="period-comparison"><header><h3>So sánh nhịp vận hành</h3><select aria-label="Kỳ đối chiếu vận hành" value={mode} onChange={e=>change(e.target.value)}>{Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></header>
  {query.isPending?<p>Đang đối chiếu…</p>:query.isError?<p role="alert">{query.error.message}</p>:pair?comparison(pair):<p>Chưa có phiếu bán đến ngày chọn.</p>}
 </section>;
}
