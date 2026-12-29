'use client';
import {createContext,useContext,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {ActionDialog} from '@/components/feedback';
import {decimalInput,wholeInput,type ShopDay} from './model';

export type Values=Record<string,string>;
export type Field={name:string;label:string;kind?:'text'|'money'|'decimal'|'date'|'month';value?:string;options?:[string,string][];optional?:boolean;wide?:boolean;placeholder?:string;show?:(values:Values)=>boolean};
export type Form={title:string;note?:ReactNode|((values:Values)=>ReactNode);fields:Field[];submit:string;danger?:boolean;change?:(name:string,values:Values)=>Values;run:(values:Values)=>Promise<string|null>};
export type Send=(action:string,input:Record<string,unknown>)=>Promise<{error:string|null;data:Record<string,string>}>;
export type ShopContext={userId:string;storeId:string;date:string;day:ShopDay;owner:boolean;locked:boolean;busy:boolean;send:Send;save:(action:string,input:Record<string,unknown>,done:string)=>Promise<string|null>;ask:(form:Form)=>void;say:(message:string)=>void;go:(tab:string,date?:string)=>void;pos:(open:boolean)=>void};
export const Shop=createContext<ShopContext|null>(null);
export function useShop(){const shop=useContext(Shop);if(!shop)throw new Error('Thiếu dữ liệu ki-ốt');return shop;}

/** Dialogs and the till sit above the app shell, outside its scroll area. */
export function Layer({children}:{children:ReactNode}){return typeof document==='undefined'?null:createPortal(<div className="workspace ks-layer"><div className="ks-root">{children}</div></div>,document.body);}
export function Modal({title,onClose,className='',busy,children}:{title:string;onClose:()=>void;className?:string;busy?:boolean;children:ReactNode}){return <Layer><ActionDialog title={title} onClose={onClose} busy={busy} className={className}>{children}</ActionDialog></Layer>;}

export const Badge=({tone,children}:{tone:'received'|'approved'|'pending'|'rejected';children:ReactNode})=><span className={'badge kiosk-status kiosk-status-'+tone}>{children}</span>;
export function Card({kicker,title,note,actions,children}:{kicker:string;title:string;note?:ReactNode;actions?:ReactNode;children:ReactNode}){
 return <section className="card table-panel kiosk-section"><div className="card-head ks-head"><div><span className="kiosk-section-kicker">{kicker}</span><h2>{title}</h2>{note&&<p>{note}</p>}</div>{actions&&<div className="ks-btns">{actions}</div>}</div>{children}</section>;
}
export function Kpis({rows}:{rows:{label:string;value:ReactNode;note:ReactNode;tone?:'pos'|'neg'}[]}){
 return <div className="stats">{rows.map(row=><div className="stat" key={row.label}><div><label>{row.label}</label><strong className={row.tone?`ks-${row.tone}-n`:''}>{row.value}</strong><span>{row.note}</span></div></div>)}</div>;
}
export type Row={key:string;cells:ReactNode[];className?:string};
/** A table that turns into labelled blocks on a phone; "—" cells are left out there. */
export function Table({head,rows,foot,className='',empty='Chưa có dòng nào.'}:{head:string[];rows:Row[];foot?:ReactNode[];className?:string;empty?:string}){
 const line=(cells:ReactNode[])=>cells.map((cell,index)=><td key={head[index]+index} data-l={head[index]} className={[index?'':'kiosk-product-cell',index&&cell==='—'?'ks-nil':''].filter(Boolean).join(' ')||undefined}>{cell}</td>);
 if(!rows.length)return <p className="kiosk-empty">{empty}</p>;
 return <div className="table-wrap"><table className={className}><thead><tr>{head.map((name,index)=><th key={name+index}>{name}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.key} className={row.className}>{line(row.cells)}</tr>)}</tbody>{foot&&<tfoot><tr>{line(foot)}</tr></tfoot>}</table></div>;
}

export function FormDialog({form,onClose}:{form:Form;onClose:()=>void}){
 const [values,setValues]=useState<Values>(()=>Object.fromEntries(form.fields.map(field=>[field.name,field.value??field.options?.[0]?.[0]??'']))),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const shown=form.fields.filter(field=>field.show?.(values)??true);
 const change=(name:string,value:string)=>setValues(current=>{const next={...current,[name]:value};return {...next,...form.change?.(name,next)};});
 async function submit(){
  const clean:Values={};
  for(const field of shown){
   const raw=(values[field.name]??'').trim(),value=field.kind==='money'?wholeInput(raw):field.kind==='decimal'?decimalInput(raw):raw;
   if(!value&&(raw||!field.optional)){setError(`${field.kind==='money'||field.kind==='decimal'?'Kiểm tra lại':'Nhập'} "${field.label}".`);return;}
   clean[field.name]=value;
  }
  setBusy(true);setError('');
  try{const failure=await form.run(clean);if(failure)setError(failure);else onClose();}finally{setBusy(false);}
 }
 return <Modal title={form.title} onClose={onClose} busy={busy} className="ks-form"><form onSubmit={event=>{event.preventDefault();void submit();}}>
  {form.note&&<p>{typeof form.note==='function'?form.note(values):form.note}</p>}
  <div className="form-grid">{shown.map(field=><label key={field.name} className={field.wide?'wide':''}>{field.label}{field.options?<select value={values[field.name]} disabled={busy} onChange={event=>change(field.name,event.target.value)}>{field.options.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
   :<input type={field.kind==='date'||field.kind==='month'?field.kind:'text'} inputMode={field.kind==='money'?'numeric':field.kind==='decimal'?'decimal':undefined} placeholder={field.placeholder} disabled={busy} value={values[field.name]} onChange={event=>change(field.name,field.kind==='money'?moneyText(event.target.value):event.target.value)}/>}</label>)}</div>
  <p className="ks-err" role="alert">{error}</p>
  <footer className="entry-dialog-footer ks-foot"><button type="button" className="button" disabled={busy} onClick={onClose}>Đóng</button><button className="button primary" disabled={busy}>{busy?'Đang lưu…':form.submit}</button></footer>
 </form></Modal>;
}
/** Groups thousands while typing. */
export function moneyText(text:string){const digits=text.replace(/\D/g,'').slice(0,12);return digits?Number(digits).toLocaleString('vi-VN'):'';}
