'use client';
import {useEffect,useRef,useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import Image from 'next/image';
import {clock,code128,dong,num,qty,type Sale} from './model';

export type Printing={bill:{width:'80'|'58';auto:boolean};label:{size:'50x30'|'40x30'|'72x22';auto:boolean;price:boolean;code:boolean;expiry:string}};
const defaults:Printing={bill:{width:'80',auto:false},label:{size:'50x30',auto:false,price:true,code:true,expiry:''}};
const storageKey='chifaa-kiosk-printing',changed='chifaa-kiosk-printing-changed';
// Each till, tablet or phone keeps its own paper sizes.
let cache:{text:string;value:Printing}|null=null;
function read(){
 let text='';try{text=localStorage.getItem(storageKey)??'';}catch{/* Private mode: use the defaults. */}
 if(cache?.text===text)return cache.value;
 let value=defaults;try{const saved=JSON.parse(text) as Partial<Printing>;value={bill:{...defaults.bill,...saved.bill},label:{...defaults.label,...saved.label}};}catch{/* Nothing saved yet. */}
 cache={text,value};return value;
}
export function usePrinting():[Printing,(next:Printing)=>void]{
 const value=useSyncExternalStore(notify=>{window.addEventListener('storage',notify);window.addEventListener(changed,notify);return()=>{window.removeEventListener('storage',notify);window.removeEventListener(changed,notify);};},read,()=>defaults);
 return [value,next=>{try{localStorage.setItem(storageKey,JSON.stringify(next));}catch{/* Settings then last until the page closes. */}window.dispatchEvent(new Event(changed));}];
}

function Barcode({text}:{text:string}){
 const widths=code128(text);if(!widths)return null;
 const starts=widths.map((_,index)=>widths.slice(0,index).reduce((total,width)=>total+width,0)),total=starts.at(-1)!+widths.at(-1)!;
 return <svg viewBox={`0 0 ${total+20} 44`} role="img" aria-label={'Mã vạch '+text} width={(total+20)*1.4} height={44*1.4} shapeRendering="crispEdges">{widths.map((width,index)=>index%2?null:<rect key={starts[index]} x={starts[index]+10} y={0} width={width} height={32} fill="#000"/>)}<text x={(total+20)/2} y={42} textAnchor="middle" fontSize={10} fill="#000">{text}</text></svg>;
}
export type LabelItem={name:string;price:number;code:string};
export function Label({item,index,count,printing,store,at}:{item:LabelItem;index:number;count:number;printing:Printing;store:string;at:string}){
 const {label}=printing;
 return <div className={`ks-paper ks-tem t${label.size}`}><b>{item.name}</b><p>{label.price&&<strong>{dong(item.price)}</strong>}<span>{at}{label.expiry&&<><br/>HSD: {label.expiry}</>}</span></p>{label.code&&<Barcode text={item.code}/>}<small>CHIFAA · {store} · {index}/{count}</small></div>;
}
export function Bill({sale,date,store,printing}:{sale:Sale;date:string;store:string;printing:Printing}){
 return <div className={'ks-paper w'+printing.bill.width}><Image src="/logo-chifaa.png" alt="" width={52} height={52} unoptimized/><b className="c">CHIFAA · {store}</b><h3>PHIẾU TÍNH TIỀN</h3>
  <p><span>Số: {sale.no}</span></p><p><span>{date.split('-').reverse().join('/')} {clock(sale.at)}</span></p><p><span>Thu ngân: {sale.cashier}</span></p>{sale.status!=='paid'&&<b className="c">{sale.status==='void'?'ĐÃ HỦY':'CHỜ CHUYỂN KHOẢN'}</b>}<hr/>
  {sale.lines.map((line,index)=><div key={index}><b>{line.name}</b><p><span>{qty(line.quantity)} × {num(line.price)}</span><span>{num(line.amount)}</span></p></div>)}<hr/>
  <p className="t"><span>Tổng cộng</span><span>{dong(sale.total)}</span></p>
  {sale.method==='cash'?<><p><span>Khách đưa</span><span>{num(sale.given??sale.total)}</span></p><p><span>Tiền thối</span><span>{num(Number(sale.given??sale.total)-Number(sale.total))}</span></p></>:<p><span>Chuyển khoản</span><span>{num(sale.paid??sale.total)}</span></p>}
  <hr/><b className="c">Cảm ơn quý khách!</b></div>;
}
export type PrintJob={kind:'bill';sale:Sale;date:string}|{kind:'labels';items:{item:LabelItem;count:number}[];at:string};
export function Labels({job,printing,store}:{job:Extract<PrintJob,{kind:'labels'}>;printing:Printing;store:string}){
 const count=job.items.reduce((total,row)=>total+row.count,0),flat=job.items.flatMap(row=>Array.from({length:row.count},()=>row.item));
 const labels=flat.map((item,index)=><Label key={index} item={item} index={index+1} count={count} printing={printing} store={store} at={job.at}/>);
 if(printing.label.size!=='72x22')return labels;
 return Array.from({length:Math.ceil(labels.length/2)},(_,index)=><div className="ks-pair" key={index}>{labels.slice(index*2,index*2+2)}</div>);
}
/** Puts one job on paper through the device's own print dialog and driver. */
export function PrintSheet({job,printing,store,onDone}:{job:PrintJob;printing:Printing;store:string;onDone:(job:PrintJob)=>void}){
 const sheet=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  // A receipt is as long as its content: 96 CSS pixels are 25.4 mm.
  const length=Math.max(60,Math.ceil((sheet.current?.offsetHeight??0)*25.4/96)+8);
  const size=job.kind==='bill'?`${printing.bill.width}mm ${length}mm`:printing.label.size==='72x22'?'72mm 22mm':printing.label.size.split('x').map(value=>value+'mm').join(' ');
  const style=document.createElement('style');style.textContent=`@page{size:${size};margin:0 ${job.kind!=='bill'?'0':printing.bill.width==='80'?'4mm':'5mm'}}`;document.head.append(style);document.body.classList.add('ks-printing');
  let state:'waiting'|'printing'|'done'='waiting';const finish=()=>{if(state!=='printing')return;state='done';onDone(job);};
  window.addEventListener('afterprint',finish);
  const timer=setTimeout(()=>{state='printing';window.print();},250);
  return()=>{clearTimeout(timer);window.removeEventListener('afterprint',finish);style.remove();document.body.classList.remove('ks-printing');};
 },[job,printing,onDone]);
 return createPortal(<div className="ks-sheet" ref={sheet}>{job.kind==='bill'?<Bill sale={job.sale} date={job.date} store={store} printing={printing}/>:<Labels job={job} printing={printing} store={store}/>}</div>,document.body);
}
