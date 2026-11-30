'use client';
import {loadMenuPages,sortProductsByMenuOrder} from '@/lib/product-order';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import Image from 'next/image';
import {useMutation,useQuery} from '@tanstack/react-query';
import Decimal from 'decimal.js';
import {browserSupabase} from '@/lib/supabase/browser';
import {LoadingState} from '@/components/feedback';
import {Icon,ShoppingBag} from '@/components/icons';
import {formatNumber,formatVnd} from '@/lib/format';
import {localDate} from '@/features/catalog/material-types';
import {publicOrderShift} from './public-order-shift';
import {quantityDiscountRate,type QuantityDiscountRule} from './quantity-discount';
import {publicCartLineAmounts} from './public-cart-amounts';
import {invoiceAmounts,invoicePaymentForOrder,SalesInvoice,type InvoiceLine,type InvoiceReceivingAccount} from './sales-invoice';
import './sales-invoice.css';

type Product={product_id:string;code:string;name:string;sale_unit:string;price_vnd:string|null;image_path:string|null;discount_rate?:string|null;discount_eligible?:boolean};
type Topping={version_id:string;code:string;name:string;unit:string};
type ToppingCatalogRow={product_id:string;options:Topping[];required?:boolean;unavailable?:boolean;unavailable_count?:number};
type StoreContact={name:string;phone:string;address:string};
type ToppingSelection=Topping&{quantity:string};
type Line={product:Product;quantity:string;toppings?:ToppingSelection[]};
type Submission={p_date:string;p_shift:string;p_contact:{name:string;phone:string;address:string};p_items:{product_id:string;quantity:string;price_vnd:string;toppings:{version_id:string;quantity:string}[]}[];p_note:string;p_link_token:string|null;p_payment_method:'cash'|'bank';p_key:string};
type SavedOrderAccess={order_id:string;key:string};
type CustomerOrderHistory={id:string;delivery_date:string;created_date:string;created_at:string;shift:string;status:string;rejection_reason:string|null;guest_name:string|null;guest_phone:string|null;guest_address:string|null;note:string|null;customer_payment_method:'cash'|'bank'|null;store_name:string|null;items:InvoiceLine[];status_history:{from_status:string|null;to_status:string;note:string|null;created_at:string}[];bank_account:{bank_bin:string;account_number:string;account_holder:string}|null};
const customerOrderHistoryStorageKey='chifaa.public-order-history.v1';
const customerOrderStatus:Record<string,string>={submitted:'Chờ CHIFAA duyệt',approved:'Đã duyệt',scheduled:'Đã lên kế hoạch',fulfilled:'Đã giao hoàn tất',rejected:'Đã từ chối',cancelled:'Đã hủy',draft:'Nháp'};
const messages:Record<string,string>={PRODUCT_NOT_AVAILABLE:'Món vừa ngừng nhận đặt. Vui lòng chọn lại thực đơn.',PRICE_CHANGED:'Giá món vừa thay đổi. Vui lòng xem giá mới và chọn lại món.',ORDER_CUTOFF:'Đã qua giờ nhận đơn cho ngày này. Vui lòng chọn ngày giao khác.',DAILY_CAPACITY:'Số lượng đã vượt khả năng nhận đơn trong ngày. Vui lòng chọn ngày khác.',RATE_LIMIT:'Bạn gửi đơn quá nhanh. Vui lòng đợi một phút rồi thử lại.',INVALID_CONTACT:'Vui lòng kiểm tra tên, số điện thoại và địa chỉ giao.',INVALID_ORDER:'Vui lòng kiểm tra ngày giao.',INVALID_LINK:'Link điểm bán không hợp lệ hoặc đã bị thu hồi. Hãy liên hệ CHIFAA để nhận link mới.',INVALID_TOPPING_ALLOCATION:'Số phần topping chưa hợp lệ. Hãy chọn số nguyên dương cho từng loại.',TOPPING_ALLOCATION_EXCEEDS_ORDER_QUANTITY:'Tổng số topping không được nhiều hơn tổng số món.',TOPPING_NOT_AVAILABLE:'Topping vừa thay đổi hoặc không còn áp dụng cho món này. Hãy tải lại thực đơn.'};
const subscribeLinkToken=(onChange:()=>void)=>{window.addEventListener('hashchange',onChange);return()=>window.removeEventListener('hashchange',onChange);};
const getLinkToken=()=>window.location.hash.slice(1)||null;
const getServerLinkToken=()=>null;
const subscribeSavedOrders=(onChange:()=>void)=>{window.addEventListener('storage',onChange);window.addEventListener('chifaa-public-order-history',onChange);return()=>{window.removeEventListener('storage',onChange);window.removeEventListener('chifaa-public-order-history',onChange);};};
const getSavedOrders=()=>{try{return window.localStorage.getItem(customerOrderHistoryStorageKey)??'[]';}catch{return '[]';}};
const getServerSavedOrders=()=>'[]';
function parseSavedOrders(snapshot:string):SavedOrderAccess[]{try{const parsed=JSON.parse(snapshot);return Array.isArray(parsed)?parsed.filter((item):item is SavedOrderAccess=>!!item&&typeof item.order_id==='string'&&typeof item.key==='string'&&/^[0-9a-f-]{36}$/i.test(item.order_id)&&/^[0-9a-f-]{36}$/i.test(item.key)).slice(0,50):[];}catch{return [];}}
function saveCustomerOrderAccess(order:SavedOrderAccess){const current=parseSavedOrders(getSavedOrders()),next=[order,...current.filter(item=>item.order_id!==order.order_id)].slice(0,50);try{window.localStorage.setItem(customerOrderHistoryStorageKey,JSON.stringify(next));window.dispatchEvent(new Event('chifaa-public-order-history'));}catch{}}
const subscribeOrderShift=(onChange:()=>void)=>{const timer=window.setInterval(onChange,30_000);return()=>window.clearInterval(timer);};
const getOrderShift=()=>publicOrderShift();
const getServerOrderShift=()=>'AM' as const;
messages.TOPPING_REQUIRED='Vui lòng chọn đủ topping cho từng phần món trước khi gửi đơn.';
function toppingIssue(line:Line,configured:ToppingCatalogRow|undefined){
 const selected=line.toppings??[],options=configured?.options??[],quantity=Number(line.quantity),assigned=selected.reduce((sum,t)=>sum+Number(t.quantity),0);
 if(selected.some(t=>!options.some(option=>option.version_id===t.version_id)))return 'Topping của món vừa thay đổi. Vui lòng chọn lại topping.';
 if(configured?.unavailable||Number(configured?.unavailable_count??0)>0||((configured?.required||options.length>0)&&!options.length))return 'Topping của món đang được cập nhật. Vui lòng chọn món khác hoặc thử tải lại.';
 if(selected.some(t=>!/^[1-9]\d{0,5}$/.test(t.quantity))||assigned>quantity)return 'Số phần topping chưa hợp lệ. Vui lòng chỉnh lại phân bổ.';
 if((configured?.required||options.length>0)&&assigned!==quantity)return `Cần chọn topping cho đủ ${quantity} món (còn ${quantity-assigned} món chưa chọn).`;
 return null;
}
export function PublicShop(){
 const [date,setDate]=useState(localDate),[offset,setOffset]=useState(0),[basket,setBasket]=useState<Record<string,Line>>({}),[name,setName]=useState(''),[phone,setPhone]=useState(''),[address,setAddress]=useState(''),[note,setNote]=useState(''),[paymentMethod,setPaymentMethod]=useState<'cash'|'bank'>('cash'),[pending,setPending]=useState<Submission|null>(null),[confirmation,setConfirmation]=useState(''),[historyOpen,setHistoryOpen]=useState(false),[selectedHistoryOrder,setSelectedHistoryOrder]=useState(''),linkToken=useSyncExternalStore(subscribeLinkToken,getLinkToken,getServerLinkToken),savedOrders=useSyncExternalStore(subscribeSavedOrders,getSavedOrders,getServerSavedOrders),shift=useSyncExternalStore(subscribeOrderShift,getOrderShift,getServerOrderShift);
 const savedOrderAccesses=parseSavedOrders(savedOrders);
 const prefilledLink=useRef<string|null>(null);
 const catalog=useQuery({queryKey:['public-portal','catalog',date,offset,linkToken],staleTime:0,refetchInterval:30_000,queryFn:async({signal})=>{const all=await loadMenuPages(async pageOffset=>{const {data,error}=linkToken?await browserSupabase().rpc('public_order_catalog_linked',{p_date:date,p_offset:pageOffset,p_limit:100,p_link_token:linkToken}).abortSignal(signal):await browserSupabase().rpc('public_order_catalog',{p_date:date,p_offset:pageOffset,p_limit:100}).abortSignal(signal);if(error)throw new Error(error.code==='PGRST202'?'Cổng đặt hàng đang được cập nhật. Vui lòng thử lại sau.':'Chưa tải được thực đơn. Vui lòng thử lại.');return data as {rows:Product[];total:string;store_contact?:StoreContact;quantity_discount_rule?:QuantityDiscountRule};});return {...all,rows:all.rows.slice(offset,offset+100)};}});
 useEffect(()=>{
  if(!linkToken){prefilledLink.current=null;return;}
  const contact=catalog.data?.store_contact;
  if(!contact||prefilledLink.current===linkToken)return;
  setName(contact.name??'');setPhone(contact.phone??'');setAddress(contact.address??'');prefilledLink.current=linkToken;
 },[catalog.data?.store_contact,linkToken]);
 const toppingCatalog=useQuery({queryKey:['public-portal','toppings',date],staleTime:0,refetchInterval:30_000,retry:false,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('public_order_topping_catalog_v2',{p_date:date}).abortSignal(signal);if(error)throw new Error(error.code==='PGRST202'?'Cổng đặt hàng đang được cập nhật lựa chọn topping. Vui lòng thử lại sau.':'Chưa tải được lựa chọn topping. Vui lòng thử lại trước khi gửi đơn.');const result=data as {schema_version?:number;rows?:ToppingCatalogRow[]}|null;if(result?.schema_version!==1||!Array.isArray(result.rows))throw new Error('Cổng đặt hàng đang được cập nhật lựa chọn topping. Vui lòng thử lại sau.');return result.rows;}});
 const toppingsByProduct=new Map((toppingCatalog.data??[]).map(row=>[row.product_id,row]));
 const lines=sortProductsByMenuOrder(Object.values(basket).filter(line=>Number(line.quantity)>0),line=>line.product.code);
 const allocationIssues=lines.flatMap(line=>{const issue=toppingIssue(line,toppingsByProduct.get(line.product.product_id));return issue?[{line,message:issue}]:[];});
 const allocationsValid=allocationIssues.length===0;
 const orderQuantity=lines.reduce((sum,line)=>sum.plus(line.quantity),new Decimal(0));
 const lineRate=(line:Line)=>linkToken?quantityDiscountRate(line.product,orderQuantity.toString(),catalog.data?.quantity_discount_rule):'0';
 const lineAmounts=(line:Line)=>publicCartLineAmounts(line.product.price_vnd,line.quantity,lineRate(line));
 const lineDiscount=(line:Line)=>lineAmounts(line).discount;
 const discount=lines.reduce((sum,line)=>sum.plus(lineDiscount(line)),new Decimal(0));
 const total=lines.reduce((sum,line)=>sum.plus(lineAmounts(line).total),new Decimal(0));
 const orderHistory=useQuery({queryKey:['public-customer-order-history',savedOrderAccesses],enabled:savedOrderAccesses.length>0,staleTime:0,refetchInterval:30_000,retry:false,queryFn:async({signal})=>{const {data,error}=await browserSupabase().rpc('public_customer_order_history',{p_orders:savedOrderAccesses}).abortSignal(signal);if(error)throw new Error('Không tải được lịch sử đơn hàng. Hãy thử tải lại.');return data as CustomerOrderHistory[];}});
 const submit=useMutation({retry:false,mutationFn:async(shiftAtSubmit:string)=>{
  let request=pending;
  if(!request){
   if(!lines.length)throw new Error('Chọn ít nhất một món trước khi gửi đơn.');
   if(toppingCatalog.isPending||toppingCatalog.isError)throw new Error('Vui lòng tải đầy đủ lựa chọn topping trước khi gửi đơn.');
   if(allocationIssues.length)throw new Error(`${allocationIssues[0].line.product.name}: ${allocationIssues[0].message}`);
   if(name.trim().length<2||!/^\+?\d{8,15}$/.test(phone.replace(/[\s().-]/g,''))||address.trim().length<5)throw new Error('Nhập tên, số điện thoại và địa chỉ giao hợp lệ.');
   request={p_date:date,p_shift:shiftAtSubmit,p_contact:{name:name.trim(),phone:phone.trim(),address:address.trim()},p_items:lines.map(line=>{if(!/^[1-9]\d{0,5}$/.test(line.quantity)||line.product.price_vnd===null)throw new Error('Số lượng phải là số nguyên từ 1 đến 999999 và món phải có giá.');const assigned=(line.toppings??[]).reduce((sum,t)=>sum+Number(t.quantity),0);if(assigned>Number(line.quantity))throw new Error(`Số phần topping của ${line.product.name} đang nhiều hơn số món.`);return {product_id:line.product.product_id,quantity:line.quantity,price_vnd:line.product.price_vnd,toppings:(line.toppings??[]).map(t=>({version_id:t.version_id,quantity:t.quantity}))};}),p_note:note.trim(),p_link_token:linkToken,p_payment_method:paymentMethod,p_key:crypto.randomUUID()};
   setPending(request);
  }
  const {data,error}=await browserSupabase().rpc('submit_public_order_with_toppings',request);
  if(error){
   if(error.code==='P0001'||error.code.startsWith('22')||error.code.startsWith('23')){
    setPending(null);const code=Object.keys(messages).find(code=>error.message.includes(code));
    if(code==='PRICE_CHANGED'||code==='PRODUCT_NOT_AVAILABLE'){setBasket({});void catalog.refetch();}
    if(code==='TOPPING_REQUIRED'||code==='TOPPING_NOT_AVAILABLE')void toppingCatalog.refetch();
    throw new Error(code?messages[code]:'Đơn chưa được chấp nhận. Vui lòng kiểm tra thông tin và thử lại.');
   }
   throw new Error('Chưa rõ kết quả gửi. Bấm “Kiểm tra lại lần gửi” để kiểm tra cùng đơn, tránh tạo trùng.');
  }
  return {...data as {order_id:string;status:string},request};
 },onSuccess:result=>{setPending(null);setBasket({});setConfirmation(result.order_id);setSelectedHistoryOrder(result.order_id);setHistoryOpen(true);saveCustomerOrderAccess({order_id:result.order_id,key:result.request.p_key});}});
 const locked=submit.isPending||!!pending;
 function quantity(product:Product,value:string){if(locked||product.price_vnd===null)return;if(value!==''&&!/^\d{1,6}$/.test(value))return;setConfirmation('');setBasket(current=>{const existing=current[product.product_id];let remaining=Math.max(0,Number(value||0));const toppings=(existing?.toppings??[]).flatMap(t=>{const count=Math.min(Number(t.quantity),remaining);remaining-=count;return count>0?[{...t,quantity:String(count)}]:[];});return {...current,[product.product_id]:{...existing,product,quantity:value,toppings}};});}
 function setToppingCount(product:Product,topping:Topping,value:number){if(locked)return;setBasket(current=>{const existing=current[product.product_id];if(!existing)return current;const toppings=existing.toppings??[],others=toppings.filter(t=>t.version_id!==topping.version_id),available=Math.max(0,Number(existing.quantity||0)-others.reduce((sum,t)=>sum+Number(t.quantity),0)),count=Math.max(0,Math.min(Math.floor(value),available)),next=count?[...others,{...topping,quantity:String(count)}]:others;return {...current,[product.product_id]:{...existing,toppings:next}};});}
 function resetToppings(product:Product){if(locked)return;setBasket(current=>{const existing=current[product.product_id];return existing?{...current,[product.product_id]:{...existing,toppings:[]}}:current;});}
 const selectedReceipt=orderHistory.data?.find(order=>order.id===selectedHistoryOrder)??null;
 const selectedReceiptLines=selectedReceipt?.items??[];
 const receiptAccount:InvoiceReceivingAccount[] = selectedReceipt?.bank_account?[{id:'public-receiving-bank',kind:'bank',...selectedReceipt.bank_account}]:[];
 const receiptPayment=selectedReceipt?.status&&!['rejected','cancelled'].includes(selectedReceipt.status)
  ?invoicePaymentForOrder(receiptAccount,null,selectedReceiptLines,selectedReceipt.id,invoiceAmounts(selectedReceiptLines).net):null;
 return <section className="public-shop">
  <div className="public-hero"><div><p className="eyebrow">CHIFAA / ĐẶT HÀNG</p><h1>Món ngon, sẵn sàng mỗi sáng.</h1><p>Chọn món, nhập số lượng và gửi đơn. CHIFAA sẽ liên hệ xác nhận.</p><span className="public-open"><Icon name="check" size={14}/>{linkToken?'Link đặt hàng của điểm bán':'Đặt hàng trực tiếp, không cần tài khoản'}</span></div><div className="public-hero-actions">{savedOrderAccesses.length>0&&<button type="button" className="button" onClick={()=>setHistoryOpen(value=>!value)}>{historyOpen?'Ẩn lịch sử':'Lịch sử đặt hàng'} ({savedOrderAccesses.length})</button>}<span className="public-hero-icon"><ShoppingBag size={36}/></span></div></div>
  {confirmation&&<div className="public-confirmation" role="status"><Icon name="check" size={22}/><div><strong>Đã nhận đơn #{confirmation.slice(0,8)}</strong><p>Đơn đang chờ CHIFAA xác nhận qua thông tin liên hệ bạn cung cấp.</p></div></div>}
  {historyOpen&&<section className="public-order-history panel" aria-label="Lịch sử đặt hàng"><header><div><h2>Lịch sử đặt hàng</h2><p>Các đơn đã gửi trên trình duyệt này.</p></div><button type="button" className="button" onClick={()=>void orderHistory.refetch()} disabled={orderHistory.isFetching}>Tải lại</button></header>
   {orderHistory.isPending?<LoadingState compact label="Đang tải lịch sử đơn hàng…"/>:orderHistory.isError?<div className="public-order-error" role="alert">{orderHistory.error.message}</div>:<div className="public-order-history-list">{(orderHistory.data??[]).map(order=>{const amounts=invoiceAmounts(order.items);return <button type="button" className={'public-order-history-item'+(selectedHistoryOrder===order.id?' selected':'')} key={order.id} onClick={()=>setSelectedHistoryOrder(order.id)}><span><strong>Đơn #{order.id.slice(0,8)}</strong><small>Giao {order.delivery_date} · {order.shift} · {customerOrderStatus[order.status]??order.status}</small></span><b>{formatVnd(amounts.net)} đ</b></button>;})}{!orderHistory.data?.length&&<p>Chưa có đơn đặt hàng đã lưu trên trình duyệt này.</p>}</div>}
   {selectedReceipt&&<div className="customer-order-receipt"><div className="customer-order-receipt-toolbar print-hide"><div><strong>Phiếu đặt hàng #{selectedReceipt.id.slice(0,8)}</strong><span>{customerOrderStatus[selectedReceipt.status]??selectedReceipt.status}</span></div><button type="button" className="button primary" onClick={()=>window.print()}>In phiếu</button></div>
    <SalesInvoice order={{id:selectedReceipt.id,delivery_date:selectedReceipt.delivery_date,store_name:selectedReceipt.store_name,guest_name:selectedReceipt.guest_name,guest_phone:selectedReceipt.guest_phone,guest_address:selectedReceipt.guest_address,note:selectedReceipt.note}} lines={selectedReceiptLines} payment={receiptPayment} documentTitle="PHIẾU ĐẶT HÀNG" documentDate={selectedReceipt.created_date} documentNotice={selectedReceipt.status==='submitted'?'Đơn đang chờ CHIFAA xác nhận. Phiếu và mã QR không xác nhận CHIFAA đã nhận tiền.':selectedReceipt.status==='rejected'?`Đơn đã bị từ chối${selectedReceipt.rejection_reason?`: ${selectedReceipt.rejection_reason}`:'.'}`:!receiptPayment&&!['cancelled'].includes(selectedReceipt.status)?'Chưa có duy nhất một tài khoản ngân hàng VietQR hợp lệ để tạo mã thanh toán. CHIFAA sẽ xác nhận thông tin khi liên hệ.':`Trạng thái đơn: ${customerOrderStatus[selectedReceipt.status]??selectedReceipt.status}. Phiếu đặt hàng không thay thế xác nhận thanh toán.`}/>
    <div className="customer-order-history-timeline">{selectedReceipt.status_history.map((event,index)=><div key={`${event.created_at}-${index}`}><span>{customerOrderStatus[event.to_status]??event.to_status}</span><time>{new Date(event.created_at).toLocaleString('vi-VN')}</time>{event.note&&<small>{event.note}</small>}</div>)}</div>
   </div>}
  </section>}
  <div className="public-shop-layout"><section className="public-menu panel"><header><div><h2>Thực đơn CHIFAA</h2><p>Các món đã được công bố trong danh mục món bán.</p></div><label>Ngày giao<input aria-label="Ngày giao" type="date" required min={localDate()} value={date} disabled={locked} onChange={e=>{if(!e.target.value)return;setDate(e.target.value);setBasket({});setOffset(0);setConfirmation('');}}/></label></header>
  {toppingCatalog.isPending&&<p role="status">Đang tải lựa chọn topping…</p>}
  {toppingCatalog.isError&&<div className="public-order-error" role="alert"><p>{toppingCatalog.error.message}</p><button type="button" className="button" disabled={toppingCatalog.isFetching||locked} onClick={()=>void toppingCatalog.refetch()}>Tải lại topping</button></div>}
  {catalog.isPending?<LoadingState label="Đang tải thực đơn…"/>:catalog.isError?<div role="alert"><p>{catalog.error.message}</p><button className="button" onClick={()=>void catalog.refetch()}>Thử lại</button></div>:<>
   {catalog.data.quantity_discount_rule?.version===2&&<p className="public-delivery-note">Chiết khấu tính trên tổng số phần của điểm bán: áp dụng mức đã cài đặt; điểm bán có mức 15% sẽ lên 17% khi đơn trên 50 phần.</p>}
   <div className="public-products">{sortProductsByMenuOrder(catalog.data.rows).map(product=>{
    const imageUrl=product.image_path?browserSupabase().storage.from('product-images').getPublicUrl(product.image_path).data.publicUrl:null;
    const line=basket[product.product_id],configured=toppingsByProduct.get(product.product_id),options=configured?.options??[],assigned=(line?.toppings??[]).reduce((sum,t)=>sum+Number(t.quantity),0),productQuantity=Number(line?.quantity??0);
    const unavailable=!!configured?.unavailable||Number(configured?.unavailable_count??0)>0||!!(configured?.required&&!options.length),issue=productQuantity>0&&line?toppingIssue(line,configured):null,stale=(line?.toppings??[]).some(t=>!options.some(option=>option.version_id===t.version_id));
    return <article className={'public-product'+(productQuantity>0?' selected':'')} key={product.product_id}>
     <div className="public-food-image">{imageUrl?<Image src={imageUrl} alt={product.name} width={320} height={200} unoptimized/>:<span className="public-food-icon"><Icon name="box" size={24}/></span>}</div>
     <div className="public-product-copy"><small>{product.code} · {product.sale_unit}</small><h3>{product.name}</h3><strong>{product.price_vnd===null?'Chưa có giá':formatVnd(product.price_vnd)+' đ'}<small> / {product.sale_unit}</small></strong>{linkToken&&Number(lineRate({product,quantity:'1'}))>0&&<small>Chiết khấu đơn hàng {formatNumber(String(Number(lineRate({product,quantity:'1'}))*100))}%</small>}</div>
     <div className="public-quantity"><button type="button" aria-label={'Giảm '+product.name} disabled={locked||!productQuantity||product.price_vnd===null} onClick={()=>quantity(product,String(Math.max(0,productQuantity-1)))}>−</button><input aria-label={'Số lượng '+product.name} inputMode="numeric" type="number" min="0" max="999999" step="1" placeholder="0" disabled={locked||product.price_vnd===null} value={basket[product.product_id]?.quantity??''} onChange={e=>quantity(product,e.target.value)}/><button type="button" aria-label={'Tăng '+product.name} disabled={locked||productQuantity>=999999||product.price_vnd===null} onClick={()=>quantity(product,String(productQuantity+1))}>+</button></div>
     {(configured?.required||options.length>0||unavailable||stale)&&<fieldset className="public-topping-options" aria-label={'Topping cho '+product.name+' (bắt buộc)'}><legend>Topping <span>1 phần/món</span></legend>
      {unavailable?<p className="public-order-error">Topping của món đang được cập nhật. Vui lòng chọn món khác hoặc thử tải lại.</p>:options.map(t=>{
       const selectedTopping=line?.toppings?.find(chosen=>chosen.version_id===t.version_id),count=Number(selectedTopping?.quantity??0),otherCount=(line?.toppings??[]).filter(chosen=>chosen.version_id!==t.version_id).reduce((sum,chosen)=>sum+Number(chosen.quantity),0),max=Math.max(0,productQuantity-otherCount);
       return <div className={'public-topping-row'+(count>0?' selected':'')} key={t.version_id}><label><input type="checkbox" aria-label={t.name+' · '+t.unit} checked={count>0} disabled={locked||stale||(count===0&&max===0)} onChange={e=>setToppingCount(product,t,e.target.checked?max:0)}/><span>{t.name}</span></label>{count>0&&<div className="public-topping-quantity"><button type="button" aria-label={'Giảm '+t.name+' cho '+product.name} disabled={locked||stale||count===0} onClick={()=>setToppingCount(product,t,count-1)}>−</button><output>{count}</output><button type="button" aria-label={'Tăng '+t.name+' cho '+product.name} disabled={locked||stale||count>=max} onClick={()=>setToppingCount(product,t,count+1)}>+</button></div>}</div>;
      })}
      {!unavailable&&<small className={'public-topping-allocation'+(productQuantity>0&&assigned<productQuantity?' incomplete':'')} role="status">{productQuantity===0?'Chọn số lượng trước':`Đã chọn ${assigned}/${productQuantity}`}{productQuantity>0&&assigned<productQuantity?` · còn ${productQuantity-assigned}`:''}</small>}
      {issue&&!unavailable&&(stale||assigned>=productQuantity)&&<p className="public-order-error" role="alert">{issue}</p>}
      {stale&&<button type="button" className="button" disabled={locked} onClick={()=>resetToppings(product)}>Chọn lại topping</button>}
     </fieldset>}
    </article>;
   })}</div>{catalog.data.rows.length===0&&<p className="empty">Chưa có món được công bố. Vui lòng quay lại sau.</p>}<footer className="public-pagination"><span>{catalog.data.total} món · Trang {offset/100+1}</span>{Number(catalog.data.total)>100&&<><button className="button" disabled={locked||offset===0} onClick={()=>setOffset(offset-100)}>Trước</button><button className="button" disabled={locked||offset+100>=Number(catalog.data.total)} onClick={()=>setOffset(offset+100)}>Sau</button></>}</footer></>}
  </section><aside className="public-checkout panel"><h2><ShoppingBag size={20}/>Đơn của bạn <span>{lines.length} món</span></h2>{lines.length?<ul className="public-cart">{lines.map(line=>{const rate=lineRate(line),amounts=lineAmounts(line);return <li key={line.product.product_id}><div className="public-cart-item-copy"><strong>{line.product.name}</strong><small>Số lượng: {line.quantity} {line.product.sale_unit} × {formatVnd(line.product.price_vnd)} đ = {formatVnd(amounts.gross)} đ</small>{Number(rate)>0&&<small className="public-cart-discount">Chiết khấu {formatNumber(String(Number(rate)*100))}%: − {formatVnd(amounts.discount)} đ</small>}{line.toppings?.length?<small className="public-cart-toppings">Topping: {line.toppings.map(t=>`${t.quantity} ${t.name}`).join(", ")}</small>:null}</div><div className="public-cart-item-total"><strong>{formatVnd(amounts.total)} đ</strong><small>Thành tiền</small></div></li>;})}</ul>:<p className="public-cart-empty">Chọn số lượng ở thực đơn để thêm món.</p>}<div className="public-total public-total-detail"><span>Tổng số lượng món</span><strong>{formatNumber(orderQuantity.toString())} món</strong></div><div className="public-total public-total-detail"><span>Tổng chiết khấu</span><strong>− {formatVnd(discount.toString())} đ</strong></div><div className="public-total"><span>Tổng thanh toán</span><strong>{formatVnd(total.toString())} đ</strong></div><p className="public-delivery-note">Chi phí giao hàng (nếu có) được CHIFAA xác nhận khi liên hệ.</p>
   <form onSubmit={e=>{e.preventDefault();const shiftAtSubmit=pending?.p_shift??publicOrderShift();submit.mutate(shiftAtSubmit);}}><input type="hidden" name="shift" value={shift}/><fieldset disabled={locked}><label>Tên người nhận *<input required autoComplete="name" minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><label>Số điện thoại *<input type="tel" required autoComplete="tel" maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)}/></label><label>Địa chỉ / điểm giao *<textarea required autoComplete="street-address" minLength={5} maxLength={500} rows={2} value={address} onChange={e=>setAddress(e.target.value)}/></label><div role="radiogroup" aria-label="Phương thức thanh toán"><span>Phương thức thanh toán</span><label><input type="radio" name="payment_method" value="cash" checked={paymentMethod==='cash'} onChange={()=>setPaymentMethod('cash')}/> Tiền mặt</label><label><input type="radio" name="payment_method" value="bank" checked={paymentMethod==='bank'} onChange={()=>setPaymentMethod('bank')}/> Chuyển khoản</label></div><label>Ghi chú<textarea maxLength={2000} rows={2} value={note} onChange={e=>setNote(e.target.value)}/></label></fieldset>{submit.isError&&<p className="public-order-error" role="alert">{submit.error.message}</p>}{!pending&&allocationIssues.map(({line,message})=><p className="public-order-error" role="alert" key={line.product.product_id}>{line.product.name}: {message}</p>)}<button className="button primary public-submit" disabled={submit.isPending||(!pending&&(!lines.length||!allocationsValid||catalog.isPending||catalog.isError||toppingCatalog.isPending||toppingCatalog.isError))}>{submit.isPending?'Đang gửi…':pending?'Kiểm tra lại lần gửi':'Gửi đơn đặt hàng'}<Icon name="arrow" size={16}/></button><small className="public-pending-note">{linkToken?'Đơn sẽ được chuyển về điểm bán liên kết. CHIFAA vẫn cần xác nhận đơn.':'Đơn sẽ được CHIFAA kiểm tra và xác nhận.'}</small></form>
  </aside></div>
 </section>;
}
