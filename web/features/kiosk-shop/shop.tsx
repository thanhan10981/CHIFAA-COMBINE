'use client';
import {useCallback,useRef,useState,type ReactNode} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {LoadingState,useNotify} from '@/components/feedback';
import {browserSupabase} from '@/lib/supabase/browser';
import {Icon} from '@/components/icons';
import {addDays,localToday,lowMarks,outcomeUnknown,shopError,type ShopDay} from './model';
import {FormDialog,Layer,Modal,Shop,type Form,type Send} from './shared';
import {Pos,SaleDialog} from './pos';
import {PrintSheet,usePrinting,type PrintJob} from './print';
import {GoodsTab,MenuTab,RiceTab} from './tabs-goods';
import {CashTab,CloseTab,HomeTab,PayTab,ResultTab,TimeTab} from './tabs-money';
import {PrintTab} from './tab-print';
import '@/features/operations/kiosk.css';
import '@/features/operations/kiosk-orders.css';
import './kiosk-shop.css';

const allTabs=[['home','Tổng quan','dashboard'],['rice','Cơm nắm','order'],['own','Hàng riêng & kho','inventory'],['menu','Công thức món','recipe'],['pay','Nhận chuyển khoản','bank'],['close','Chốt ngày','count'],['cash','Thu chi','cash'],['time','Chấm công','clock'],['pl','Lãi lỗ','chart'],['print','Máy in','print']] as const;
const bar=[['home','Hôm nay','dashboard'],['rice','Đơn cơm','order'],['pos','Bán hàng','bag'],['own','Tồn kho','inventory'],['more','Thêm','menu']] as const;

/** One kiosk as a shop of its own. The same screen serves the owner, the kiosk's manager and a seller; the database decides what each may see and do. */
export function KioskShop({userId,storeId,startSelling=false,children}:{userId:string;storeId:string;startSelling?:boolean;children?:ReactNode}){
 const client=useQueryClient(),say=useNotify(),[printing]=usePrinting();
 const [picked,setPicked]=useState(''),[tab,setTab]=useState<string>('home'),[selling,setSelling]=useState(startSelling),[more,setMore]=useState(false),[form,setForm]=useState<Form|null>(null),[shown,setShown]=useState(''),[jobs,setJobs]=useState<PrintJob[]>([]),[busy,setBusy]=useState(false);
 const date=picked||localToday(),unsure=useRef<{request:string;key:string}|null>(null);
 const query=useQuery<ShopDay>({queryKey:[userId,'kiosk-shop',storeId,'day',date],staleTime:10_000,refetchInterval:current=>{const seen=current.state.data;return seen?.bank?.auto&&seen.sales.some(row=>row.id===shown&&row.status==='waiting')?4_000:30_000;},queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('kiosk_shop_day',{p_store:storeId,p_date:date}).abortSignal(signal);if(error)throw new Error(shopError(error));return data as ShopDay;}});
 const printed=useCallback((job:PrintJob)=>setJobs(rows=>rows.filter(row=>row!==job)),[]);
 const send:Send=async(action,input)=>{
  // An unanswered request is sent again under its own key, so it is saved once.
  const request=JSON.stringify([storeId,action,date,input]),key=unsure.current?.request===request?unsure.current.key:crypto.randomUUID();unsure.current=null;setBusy(true);
  try{
   const {data,error}=await browserSupabase().rpc('kiosk_shop_action',{p_store:storeId,p_action:action,p_date:date,p_input:input,p_key:key});
   if(error){if(outcomeUnknown(error))unsure.current={request,key};void client.invalidateQueries({queryKey:[userId,'kiosk-shop',storeId]});return {error:shopError(error),data:{}};}
   await client.invalidateQueries({queryKey:[userId,'kiosk-shop',storeId]});if(action==='remit')void client.invalidateQueries();
   return {error:null,data:(data??{}) as Record<string,string>};
  }finally{setBusy(false);}
 };
 const save=async(action:string,input:Record<string,unknown>,done:string)=>{const {error}=await send(action,input);say(error??done,error?'error':'success');return error;};
 const day=query.data;
 if(!day)return query.isError?<div className="ks-root"><section className="kiosk-page ks-page"><p className="ks-info">{query.error.message}</p><button type="button" className="button" onClick={()=>void query.refetch()}>Tải lại</button></section></div>:<LoadingState label="Đang mở cửa hàng ki-ốt…"/>;
 const owner=day.role!=='seller',tabs=allTabs.filter(([key])=>key!=='pl'||day.can_profit),active=tabs.some(([key])=>key===tab)?tab:'home',tooOld=!owner&&date<addDays(day.today,-1),locked=!!day.closing||tooOld;
 const go=(next:string,on?:string)=>{if(on)setPicked(on===day.today?'':on);setTab(next);setMore(false);setShown('');window.scrollTo(0,0);},pos=(open:boolean)=>{if(open&&date!==day.today)setPicked('');setSelling(open);setMore(false);};
 const sale=day.sales.find(row=>row.id===shown),marks=lowMarks(day),moreMarks=marks.pay+marks.cash;
 return <Shop.Provider value={{userId,storeId,date,day,owner,locked,busy,send,save,ask:setForm,say:message=>say(message),go,pos}}>
  <div className="ks-root"><section className="kiosk-page ks-page"><div className="page-heading kiosk-heading"><div><p className="eyebrow">ĐIỂM BÁN</p><h1>{day.store.name}</h1><p>{date.split('-').reverse().join('/')} · {day.closing?'Đã chốt ngày':date===day.today?'Đang bán':'Chưa chốt'} · {day.who}</p></div>
    <div className="ks-btns"><div className="ks-datebar"><input type="date" aria-label="Ngày đang xem" value={date} max={day.today} onChange={event=>setPicked(event.target.value===day.today?'':event.target.value)}/></div>{children}<button type="button" className="button primary" onClick={()=>pos(true)}>Bán hàng POS</button></div></div>
   {tooOld&&<p className="ks-info">Người bán chỉ sửa được số liệu hôm nay và hôm qua. Ngày này chỉ xem.</p>}{day.closing&&<p className="ks-info">Ngày {date.slice(8)}/{date.slice(5,7)} đã chốt, số liệu không sửa được. {owner?'Mở lại ngày ở mục Chốt ngày nếu cần sửa.':'Quản lý mở lại ngày nếu cần sửa.'}</p>}
   <div className="finished-goods-tabs ks-tabs" role="tablist" aria-label="Phần của ki-ốt">{tabs.map(([key,label])=><button type="button" role="tab" key={key} aria-selected={active===key} className={active===key?'active':''} onClick={()=>go(key)}>{label}</button>)}</div>
   {active==='home'&&<HomeTab/>}{active==='rice'&&<RiceTab/>}{active==='own'&&<GoodsTab/>}{active==='menu'&&<MenuTab/>}{active==='pay'&&<PayTab onShow={setShown}/>}{active==='close'&&<CloseTab key={date+(day.closing?.at??'')}/>}{active==='cash'&&<CashTab/>}{active==='time'&&<TimeTab/>}{active==='pl'&&<ResultTab/>}{active==='print'&&<PrintTab onPrint={setJobs}/>}
  </section></div>
  {!selling&&<Layer><nav id="ks-bar" aria-label="Mục ki-ốt">{bar.map(([key,label,icon])=>{const on=key===active||(key==='more'&&!bar.some(row=>row[0]===active)),mark=key==='rice'?marks.rice:key==='own'?marks.own:key==='more'?moreMarks:0;return <button type="button" key={key} className={on?'on':''} aria-current={on?'page':undefined} onClick={()=>key==='pos'?pos(true):key==='more'?setMore(true):go(key)}><Icon name={icon} size={22}/><span>{label}</span>{mark>0&&<i aria-label={`${mark} việc cần xem`}>{mark}</i>}</button>;})}</nav></Layer>}
  {selling&&<Pos onPrint={setJobs} onShow={setShown} onSettings={()=>{setSelling(false);go('print');}}/>}
  {more&&<Modal title="Mục khác" className="ks-sheet-menu" onClose={()=>setMore(false)}>{tabs.filter(([key])=>!bar.some(row=>row[0]===key)).map(([key,label,icon])=><button type="button" key={key} onClick={()=>go(key)}><Icon name={icon} size={22}/><span>{label}</span></button>)}</Modal>}
  {sale&&<SaleDialog key={sale.id+sale.status} sale={sale} onClose={()=>setShown('')} onPrint={setJobs}/>}
  {form&&<FormDialog key={form.title} form={form} onClose={()=>setForm(null)}/>}
  {jobs.length>0&&<PrintSheet key={jobs.length} job={jobs[0]} printing={printing} store={day.store.name} onDone={printed}/>}
 </Shop.Provider>;
}
