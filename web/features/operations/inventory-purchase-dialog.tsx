'use client';
import {useMemo,useState} from 'react';
import Decimal from 'decimal.js';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {ActionDialog,ToastNotice} from '@/components/feedback';
import {browserSupabase} from '@/lib/supabase/browser';
import {materialCategories} from '@/features/catalog/material-types';
import {formatVnd} from '@/lib/format';
import type {InventoryRow} from './inventory-replenishment';
import {inventoryPages,type InventoryResult} from './inventory-replenishment';

type Line={material_id:string;quantity:string;unit_cost:string};
type Account={id:string;code:string;name:string;kind:'cash'|'bank'};
type PurchaseRequest={p_warehouse:string;p_date:string;p_lines:{material_id:string;unit_id:string;quantity:string;unit_cost:string}[];p_payment_method:'cash'|'bank'|'credit';p_account_id:string|null;p_partner:string;p_due_on:string|null;p_note:string;p_key:string};
export function InventoryPurchaseDialog({rows,date,warehouse,userId,onClose,onSaved}:{rows:InventoryRow[];date:string;warehouse:string;userId:string;onClose:()=>void;onSaved:()=>void}){
 const cache=useQueryClient(),[lines,setLines]=useState<Line[]>([]),[payment,setPayment]=useState<'cash'|'bank'|'credit'>('cash'),[account,setAccount]=useState(''),[partner,setPartner]=useState(''),[dueOn,setDueOn]=useState(''),[note,setNote]=useState(''),[group,setGroup]=useState(''),[pending,setPending]=useState<PurchaseRequest|null>(null);
 const catalog=useQuery({queryKey:[userId,'inventory','purchase-catalog',warehouse,date],queryFn:async()=>{const read=async(offset:number)=>{const {data,error}=await browserSupabase().rpc('inventory_workspace',{p_warehouse:warehouse,p_date:date,p_need_date:date,p_search:'',p_category:'',p_status:'all',p_offset:offset});if(error)throw new Error('Không tải được danh sách vật tư đầy đủ cho phiếu nhập.');return data as InventoryResult;};return inventoryPages(read);}});
 const eligible=(catalog.data?.rows??rows).filter(row=>row.unit_id&&row.unit);
 const groups=[...new Set(eligible.map(row=>row.category))];
 const accounts=useQuery({queryKey:[userId,'inventory-purchase-accounts'],queryFn:async()=>{const {data,error}=await browserSupabase().from('bank_accounts').select('id,code,name,kind').eq('archived',false).order('code').limit(300);if(error)throw new Error('Không tải được tài khoản tiền mặt/ngân hàng.');return data as Account[];}});
 const total=useMemo(()=>lines.reduce((sum,line)=>{if(!line.quantity||!line.unit_cost)return sum;try{return sum.plus(new Decimal(line.quantity).mul(line.unit_cost));}catch{return sum;}},new Decimal(0)),[lines]);
 const save=useMutation({retry:false,mutationFn:async()=>{
  const valid=lines.filter(line=>line.quantity&&line.unit_cost);
  if(!valid.length)throw new Error('Thêm ít nhất một vật tư và nhập số lượng, đơn giá.');
  if(valid.length!==lines.length||valid.some(line=>!/^\d+(?:\.\d{1,6})?$/.test(line.quantity)||new Decimal(line.quantity).lte(0)||!/^\d+(?:\.\d{1,6})?$/.test(line.unit_cost)))throw new Error('Kiểm tra số lượng và đơn giá các dòng.');
  if(payment==='credit'&&(partner.trim().length<2||note.trim().length<3))throw new Error('Nhập tên nhà cung cấp và nội dung công nợ.');
  if(payment!=='credit'&&!account)throw new Error('Chọn tài khoản chi tiền.');
  const request:PurchaseRequest=pending??{p_warehouse:warehouse,p_date:date,p_lines:valid.map(line=>({...line,unit_id:eligible.find(row=>row.id===line.material_id)!.unit_id!})),p_payment_method:payment,p_account_id:payment==='credit'?null:account,p_partner:partner.trim(),p_due_on:dueOn||null,p_note:note.trim()||'Nhập hàng nguyên liệu',p_key:crypto.randomUUID()};setPending(request);
  const {error}=await browserSupabase().rpc('post_inventory_purchase',request as never);
  if(error){if(error.code==='PGRST202'||error.code==='P0001'||/^(22|23|42)/.test(error.code))setPending(null);throw new Error(error.code==='PGRST202'?'Cần cập nhật migration luồng nhập hàng trước khi dùng.':error.message.includes('FORBIDDEN')?'Tài khoản chưa đủ quyền ghi kho và chứng từ thanh toán tương ứng.':'Chưa xác nhận lưu. Kiểm tra kỳ khóa, quyền và dữ liệu; có thể thử lại cùng lần gửi.');}
 },onSuccess:()=>{setPending(null);for(const key of ['inventory','dashboard','entry-workspace'])void cache.invalidateQueries({queryKey:[userId,key]});onSaved();}});
 const add=(row:InventoryRow)=>setLines(current=>current.some(line=>line.material_id===row.id)?current:[...current,{material_id:row.id,quantity:'',unit_cost:''}]);
 const remove=(id:string)=>setLines(current=>current.filter(line=>line.material_id!==id));
 const update=(id:string,key:'quantity'|'unit_cost',value:string)=>setLines(current=>current.map(line=>line.material_id===id?{...line,[key]:value.trim().replace(',','.')} :line));
 return <ActionDialog title="Nhập hàng nhiều vật tư" className="inventory-dialog inventory-purchase-dialog" busy={save.isPending||!!pending} onClose={onClose}>
  <p>Chọn vật tư theo nhóm, nhập lượng và giá theo đơn vị chuẩn. Tổng tiền được tính từ các dòng nhập.</p>
  {catalog.isError&&<ToastNotice tone="error" message={catalog.error.message}/>}
  <div className="purchase-add"><label>Nhóm vật tư<select aria-label="Nhóm vật tư nhập hàng" value={group} onChange={event=>setGroup(event.target.value)} disabled={!!pending}><option value="">Tất cả nhóm</option>{groups.map(id=><option value={id} key={id}>{materialCategories[id as keyof typeof materialCategories]??id}</option>)}</select></label><div className="purchase-materials">{eligible.filter(row=>!group||row.category===group).map(row=><button type="button" className="button" key={row.id} disabled={!!pending||lines.some(line=>line.material_id===row.id)} onClick={()=>add(row)}><span><b>{row.name}</b><small>{row.code} · {materialCategories[row.category as keyof typeof materialCategories]??row.category}</small></span><strong>{lines.some(line=>line.material_id===row.id)?'Đã thêm':'＋'}</strong></button>)}</div></div>
  <form onSubmit={event=>{event.preventDefault();save.mutate();}}><div className="purchase-lines"><div className="purchase-lines-head"><b>Danh sách nhập</b><span>{lines.length} vật tư</span></div>{lines.map(line=>{const row=eligible.find(item=>item.id===line.material_id)!;return <div className="purchase-line" key={line.material_id}><div className="purchase-line-name"><b>{row.name}</b><small>{row.code} · {row.unit}</small></div><label>Số lượng<input aria-label={'Số lượng '+row.name} inputMode="decimal" value={line.quantity} disabled={!!pending||save.isPending} onChange={event=>update(row.id,'quantity',event.target.value)}/></label><label>Đơn giá / {row.unit}<input aria-label={'Đơn giá '+row.name} inputMode="decimal" value={line.unit_cost} disabled={!!pending||save.isPending} onChange={event=>update(row.id,'unit_cost',event.target.value)}/></label><strong>{line.quantity&&line.unit_cost&&/^\d+(?:\.\d{1,6})?$/.test(line.quantity)&&/^\d+(?:\.\d{1,6})?$/.test(line.unit_cost)?formatVnd(new Decimal(line.quantity).mul(line.unit_cost).toFixed(0))+' đ':'—'}</strong><button type="button" className="purchase-remove" aria-label={'Bỏ '+row.name} onClick={()=>remove(row.id)}>×</button></div>;})}{!lines.length&&<div className="purchase-empty">Chọn vật tư phía trên để bắt đầu phiếu.</div>}</div>
   <div className="purchase-total"><span>Tổng tiền nhập</span><strong>{formatVnd(total.toFixed(0))} đ</strong></div>
   <fieldset className="purchase-payment" disabled={save.isPending||!!pending}><legend>Thanh toán</legend><div className="purchase-payment-options">{([['cash','Tiền mặt'],['bank','Chuyển khoản'],['credit','Công nợ']] as const).map(([value,label])=><button type="button" className={payment===value?'selected':''} key={value} disabled={!!pending} onClick={()=>{setPayment(value);setAccount('');}}>{label}</button>)}</div>
    {payment==='credit'?<div className="purchase-payment-fields"><label>Nhà cung cấp<input required minLength={2} maxLength={120} value={partner} onChange={event=>setPartner(event.target.value)} placeholder="Tên nhà cung cấp"/></label><label>Hạn thanh toán<input type="date" value={dueOn} onChange={event=>setDueOn(event.target.value)}/></label><label className="purchase-wide">Nội dung công nợ<input required minLength={3} maxLength={500} value={note} onChange={event=>setNote(event.target.value)} placeholder="Ví dụ: Nhập nguyên liệu theo đơn hàng…"/></label></div>:<div className="purchase-payment-fields"><label className="purchase-wide">Tài khoản chi<select required value={account} onChange={event=>setAccount(event.target.value)}><option value="">Chọn tài khoản…</option>{(accounts.data??[]).filter(item=>item.kind===payment).map(item=><option value={item.id} key={item.id}>{item.code} · {item.name}</option>)}</select></label><label className="purchase-wide">Nội dung phiếu chi<input maxLength={500} value={note} onChange={event=>setNote(event.target.value)} placeholder="Mặc định: Nhập hàng nguyên liệu"/></label></div>}
   </fieldset>{accounts.isError&&payment!=='credit'&&<ToastNotice tone="error" message={accounts.error.message}/ >}{save.isError&&<ToastNotice tone="error" message={save.error.message}/>}
   <div className="toolbar"><button type="button" className="button" disabled={save.isPending||!!pending} onClick={onClose}>Đóng</button><button className="button primary" disabled={save.isPending||!lines.length}>{save.isPending?'Đang ghi…':'Ghi phiếu nhập hàng'}</button></div>
  </form>
 </ActionDialog>;
}
