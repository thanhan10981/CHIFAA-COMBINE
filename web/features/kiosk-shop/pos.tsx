'use client';
import {useState} from 'react';
import Image from 'next/image';
import {Layer,Modal,useShop} from './shared';
import {cartCount,cartLines,cartTotal,clock,dong,num,qty,quickCash,sum,tiles,transferMemo,transferQr,type Cart,type Sale,type Tile} from './model';
import {Bill,Labels,usePrinting,type LabelItem,type PrintJob,type Printing} from './print';

type Step={kind:'cash';given:string;fresh:boolean}|{kind:'list'}|null;
export function saleLabels(sale:Sale,byKey:ReadonlyMap<string,Tile>):{item:LabelItem;count:number}[]{
 return sale.lines.filter(line=>Number.isInteger(Number(line.quantity))).map(line=>({item:{name:line.name,price:Number(line.price),code:byKey.get(line.item_id?'i:'+line.item_id:'p:'+line.product_id)?.code??sale.no},count:Number(line.quantity)}));
}
export const labelTime=(date:string,iso:string)=>date.slice(8)+'/'+date.slice(5,7)+' '+clock(iso);

/** What this device prints by itself once a bill is paid. */
const autoJobs=(printing:Printing,sale:Sale,date:string,byKey:ReadonlyMap<string,Tile>):PrintJob[]=>[...(printing.bill.auto?[{kind:'bill' as const,sale,date}]:[]),...(printing.label.auto?[{kind:'labels' as const,items:saleLabels(sale,byKey),at:labelTime(date,sale.at)}]:[])];

/** Full-screen till: pick goods, take cash or a transfer, print, start the next bill. */
export function Pos({onPrint,onShow,onSettings}:{onPrint:(jobs:PrintJob[])=>void;onShow:(id:string)=>void;onSettings:()=>void}){
 const shop=useShop(),{day,date}=shop,[printing]=usePrinting();
 const [carts,setCarts]=useState<Cart[]>([{}]),[current,setCurrent]=useState(0),[group,setGroup]=useState('Tất cả'),[search,setSearch]=useState(''),[open,setOpen]=useState(false),[step,setStep]=useState<Step>(null),[error,setError]=useState('');
 const all=tiles(day),byKey=new Map(all.map(tile=>[tile.key,tile])),cart=carts[current]??{},count=cartCount(cart),total=cartTotal(cart,byKey);
 const waiting=day.sales.filter(sale=>sale.status==='waiting'),stopped=shop.locked||date!==day.today;
 const text=search.trim().toLowerCase(),groups=['Tất cả',...new Set(all.map(tile=>tile.group))];
 const shown=all.filter(tile=>text?tile.name.toLowerCase().includes(text)||tile.code.toLowerCase().includes(text):group==='Tất cả'||tile.group===group).sort((a,b)=>Number(b.left>0)-Number(a.left>0));
 // Own goods stop at the counted stock. Rice only warns: its shelf count depends on orders keyed in the kitchen.
 const room=(tile:Tile)=>tile.rice||(cart[tile.key]??0)+1<=tile.left;
 const setCart=(next:Cart)=>setCarts(rows=>rows.map((row,index)=>index===current?next:row));
 function add(tile:Tile){if(stopped)return;if(!room(tile)){shop.say(`${tile.name} chỉ còn ${qty(Math.max(0,tile.left))}.`);return;}if(tile.rice&&(cart[tile.key]??0)+1>tile.left)shop.say(`${tile.name}: đã quá số nhận từ bếp. Kiểm tra lại số nhận.`);setCart({...cart,[tile.key]:(cart[tile.key]??0)+1});}
 function less(key:string){const next={...cart};if((next[key]??0)>1)next[key]-=1;else delete next[key];setCart(next);}
 function clear(){setCarts(rows=>rows.length>1?rows.filter((_,index)=>index!==current):[{}]);if(carts.length>1)setCurrent(0);setOpen(false);}
 function scan(){const hit=all.find(tile=>tile.code.toLowerCase()===text);if(hit){add(hit);setSearch('');}}
 async function pay(method:'cash'|'bank',given?:string){
  setError('');const {error:failure,data}=await shop.send('sale',{lines:cartLines(cart),method,...(given?{given}:{})});
  if(failure){setError(failure);if(method==='bank')shop.say(failure);return;}
  const lines=Object.entries(cart).flatMap(([key,quantity])=>{const tile=byKey.get(key);return tile?[{item_id:tile.rice?null:key.slice(2),product_id:tile.rice?key.slice(2):null,name:tile.name,quantity:String(quantity),price:String(tile.price),amount:String(tile.price*quantity)}]:[];});
  clear();setStep(null);onShow(data.id);
  if(method==='cash'){
   const sale:Sale={id:data.id,no:data.no,at:new Date().toISOString(),method,status:'paid',source:'pos',total:data.total_vnd,given:given??data.total_vnd,paid:data.total_vnd,cashier:day.who,void_reason:null,lines};
   onPrint(autoJobs(printing,sale,date,byKey));
  }
 }
 const cash=step?.kind==='cash'?step:null,given=Number(cash?.given||0);
 const key=(value:string)=>{if(!cash)return;const before=cash.fresh?'':cash.given,next=(value==='⌫'?cash.given.slice(0,-1):before+value).replace(/^0+/,'').slice(0,9);setStep({kind:'cash',given:next,fresh:false});};
 return <><Layer><div id="ks-pos">
  <header><Image src="/logo-chifaa.png" alt="CHIFAA" width={42} height={42} unoptimized/><div><b>{day.store.name} · BÁN HÀNG</b><small>{day.who} · {date.split('-').reverse().join('/')}</small></div>
   <input type="search" placeholder="Tìm món hoặc quét mã" aria-label="Tìm món hoặc quét mã" value={search} onChange={event=>setSearch(event.target.value)} onKeyDown={event=>{if(event.key==='Enter')scan();}}/>
   <nav><button type="button" className="button" onClick={()=>setStep({kind:'list'})}>Hóa đơn{waiting.length?` (${waiting.length} chờ)`:''}</button><button type="button" className="button p-printer" onClick={onSettings}>Máy in</button><button type="button" className="button" onClick={()=>shop.pos(false)}>Quản lý ki-ốt</button></nav></header>
  {stopped&&<p className="p-shut">{shop.locked?'Ngày đã chốt. Quản lý mở lại ngày để bán tiếp.':'Đang xem ngày cũ. Chọn hôm nay để bán hàng.'}</p>}
  <div className="p-main"><section><div className="p-cats">{groups.map(name=><button type="button" key={name} className={name===group?'on':''} aria-pressed={name===group} onClick={()=>{setGroup(name);setSearch('');}}>{name}</button>)}</div>
   <div id="p-tiles">{shown.map(tile=>{const picked=cart[tile.key]??0;return <button type="button" key={tile.key} className={picked?'on':''} disabled={stopped||(!tile.rice&&tile.left<=0)} onClick={()=>add(tile)}><b>{tile.name}</b><span>{dong(tile.price)}</span><small className={tile.left<4?'low':''}>{tile.left>0?'Còn '+qty(tile.left):tile.rice?'Hết số đã nhận':'Hết hàng'}</small>{picked>0&&<i>{picked}</i>}</button>;})}{!shown.length&&<p className="kiosk-empty">{all.length?'Không tìm thấy món nào.':'Chưa có món để bán. Cơm hiện ra khi có đơn bếp giao trong ngày; hàng riêng hiện ra khi đã thêm món.'}</p>}</div></section>
   <aside id="p-cart" className={open?'open':''}><div id="p-tabs">{carts.map((row,index)=><button type="button" key={index} className={index===current?'on':''} aria-pressed={index===current} onClick={()=>setCurrent(index)}>Đơn {index+1}{cartCount(row)?` · ${cartCount(row)}`:''}</button>)}<button type="button" aria-label="Thêm đơn mới" onClick={()=>{if(!count){shop.say('Đơn này còn trống.');return;}if(carts.length>=5){shop.say('Tối đa 5 đơn cùng lúc.');return;}setCarts([...carts,{}]);setCurrent(carts.length);}}>+</button></div>
    <ul id="p-lines">{Object.entries(cart).map(([id,quantity])=>{const tile=byKey.get(id);return <li key={id}><div><b>{tile?.name??'Món đã ngừng bán'}</b><small>{dong(tile?.price??0)}</small></div><span><button type="button" aria-label={'Bớt '+(tile?.name??'món')} onClick={()=>less(id)}>−</button><em>{quantity}</em><button type="button" aria-label={'Thêm '+(tile?.name??'món')} disabled={!tile} onClick={()=>tile&&add(tile)}>+</button></span><strong>{num(quantity*(tile?.price??0))}</strong></li>;})}{!count&&<li className="none">Chạm món bên cạnh để thêm vào đơn.</li>}</ul>
    <div id="p-sum"><p><span>{count} món</span><strong>{dong(total)}</strong></p></div>
    <div className="p-pay"><button type="button" disabled={!count||stopped||shop.busy} onClick={()=>{setError('');setStep({kind:'cash',given:String(total),fresh:true});}}>Tiền mặt</button><button type="button" disabled={!count||stopped||shop.busy} onClick={()=>void pay('bank')}>Chuyển khoản</button><button type="button" className="p-x" onClick={clear}>Xóa đơn</button><button type="button" className="p-back" onClick={()=>setOpen(false)}>Chọn thêm món</button></div></aside></div>
  <button type="button" id="p-mini" hidden={!count||open} onClick={()=>setOpen(true)}><span>{count} món</span><b>{dong(total)}</b><em>Xem đơn</em></button>
 </div></Layer>
 {cash&&<Modal title="Thu tiền mặt" className="ks-cashpad" busy={shop.busy} onClose={()=>setStep(null)}><dl><dt>Cần thu</dt><dd>{dong(total)}</dd><dt>Khách đưa</dt><dd>{dong(given)}</dd><dt>Thối lại</dt><dd className={given>=total?'ks-pos-n':'ks-neg-n'}>{given>=total?dong(given-total):'Thiếu '+dong(total-given)}</dd></dl>
  <div className="p-quick">{quickCash(total).map((value,index)=><button type="button" key={value} onClick={()=>setStep({kind:'cash',given:String(value),fresh:true})}>{index?num(value):'Vừa đủ'}</button>)}</div>
  <div className="p-pad">{['1','2','3','4','5','6','7','8','9','000','0','⌫'].map(value=><button type="button" key={value} aria-label={value==='⌫'?'Xóa một số':undefined} onClick={()=>key(value)}>{value}</button>)}</div>
  <p className="ks-err" role="alert">{error}</p><footer className="ks-foot"><button type="button" className="button" disabled={shop.busy} onClick={()=>setStep(null)}>Quay lại</button><button type="button" className="button primary" disabled={given<total||shop.busy} onClick={()=>void pay('cash',String(given))}>{shop.busy?'Đang lưu…':'Hoàn tất'}</button></footer></Modal>}
 {step?.kind==='list'&&<Modal title="Hóa đơn trong ngày" className="ks-list" onClose={()=>setStep(null)}>
  {waiting.length>0&&<><h3>Chờ khách chuyển khoản</h3>{waiting.map(sale=><div key={sale.id}><p><b>{dong(sale.total)}</b><small>{clock(sale.at)} · {saleText(sale)}</small></p><button type="button" className="button primary" onClick={()=>onShow(sale.id)}>Mở mã QR</button></div>)}</>}
  <h3>Đã bán</h3>{day.sales.filter(sale=>sale.status!=='waiting').map(sale=><div key={sale.id} className={sale.status==='void'?'off':''}><p><b>{dong(sale.total)}</b><small>{sale.no} · {clock(sale.at)} · {sale.method==='cash'?'Tiền mặt':'Chuyển khoản'}{sale.status==='void'?' · Đã hủy':''}</small></p><button type="button" className="button" onClick={()=>onShow(sale.id)}>Xem, in lại</button></div>)}
  {!day.sales.some(sale=>sale.status!=='waiting')&&<p className="kiosk-empty">Chưa có hóa đơn nào.</p>}</Modal>}
 </>;
}
export const saleText=(sale:Sale)=>sale.lines.map(line=>`${qty(line.quantity)} ${line.name}`).join(' · ');

/** One bill: QR while the transfer is awaited, receipt and reprint once paid. */
export function SaleDialog({sale,onClose,onPrint}:{sale:Sale;onClose:()=>void;onPrint:(jobs:PrintJob[])=>void}){
 const shop=useShop(),{day,date}=shop,[printing]=usePrinting(),[labels,setLabels]=useState(false),byKey=new Map(tiles(day).map(tile=>[tile.key,tile]));
 if(sale.status==='waiting'){
  const url=transferQr(day.bank,sale.total,sale.no);
  const confirm=()=>shop.ask({title:'Tiền đã vào tài khoản?',note:`Kiểm tra thông báo ngân hàng, nội dung ${transferMemo(sale.no)}. Khách chuyển khác số tiền thì sửa lại cho đúng.`,fields:[{name:'amount',label:'Số tiền thực vào',kind:'money',value:num(sale.total),wide:true}],submit:'Xác nhận tiền đã vào',run:async values=>{const failure=await shop.save('sale_confirm',{id:sale.id,amount:values.amount},'Đã nhận chuyển khoản.');if(!failure)onPrint(autoJobs(printing,{...sale,status:'paid',paid:values.amount},date,byKey));return failure;}});
  return <Modal title="Khách quét mã để trả" className="ks-pay" onClose={onClose}><strong className="ks-amt">{dong(sale.total)}</strong>
   {url?<Image className="ks-qrimg" src={url} alt={'Mã VietQR '+dong(sale.total)} width={540} height={640} unoptimized/>:<p className="ks-info">Chưa có tài khoản ngân hàng nhận tiền. Quản lý khai trong mục Tài khoản nhận tiền của phần mềm.</p>}
   {day.bank&&<dl><dt>Số tài khoản</dt><dd>{day.bank.number}</dd><dt>Chủ tài khoản</dt><dd>{day.bank.holder}</dd><dt>Nội dung</dt><dd>{transferMemo(sale.no)}</dd></dl>}
   {day.bank&&<p className="ks-hint">{day.bank.auto?'Tiền vào đúng số thì hóa đơn tự hoàn tất, không cần bấm.':'Xem loa hoặc ứng dụng báo tiền vào rồi bấm “Tiền đã vào”.'}</p>}
   <footer className="ks-foot"><button type="button" className="button" disabled={shop.busy||shop.locked} onClick={()=>void shop.save('sale_cancel',{id:sale.id},'Đã hủy mã, hàng trở lại kệ.')}>Khách không trả</button><button type="button" className="button" onClick={onClose}>Để sau</button><button type="button" className="button primary" disabled={shop.locked} onClick={confirm}>Tiền đã vào</button></footer></Modal>;
 }
 const change=Number(sale.given??0)-Number(sale.total),items=saleLabels(sale,byKey),count=sum(items,row=>row.count),job:PrintJob={kind:'labels',items,at:labelTime(date,sale.at)};
 const title=sale.status==='void'?'Hóa đơn đã hủy':sale.method==='cash'&&change>0?'Thối lại '+dong(change):'Đã thanh toán '+dong(sale.paid??sale.total);
 return <Modal title={title} className="ks-bill" onClose={onClose}><div><p>{sale.no} · {sale.method==='cash'?'Tiền mặt':'Chuyển khoản'}{sale.void_reason?` · Lý do hủy: ${sale.void_reason}`:''}</p>
  <div className="ks-btns"><button type="button" className="button" onClick={()=>onPrint([{kind:'bill',sale,date}])}>In hóa đơn</button>{count>0&&<button type="button" className="button" onClick={()=>{setLabels(true);onPrint([job]);}}>In {count} tem</button>}{shop.owner&&sale.status==='paid'&&<button type="button" className="button" disabled={shop.locked} onClick={()=>shop.ask({title:'Hủy '+sale.no,note:`${dong(sale.total)}. Hàng trở lại kệ, hóa đơn không còn tính là đã bán.`,fields:[{name:'reason',label:'Lý do hủy',wide:true}],submit:'Hủy hóa đơn',run:values=>shop.save('sale_void',{id:sale.id,reason:values.reason},'Đã hủy hóa đơn.')})}>Hủy hóa đơn</button>}</div>
  <button type="button" className="button primary ks-next" onClick={onClose}>Xong</button><p className="ks-hint">Phiếu này không thay hóa đơn điện tử.</p></div>
  <div className="ks-desk">{labels?<Labels job={job} printing={printing} store={day.store.name}/>:<Bill sale={sale} date={date} store={day.store.name} printing={printing}/>}</div></Modal>;
}
