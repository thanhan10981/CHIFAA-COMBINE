'use client';
import {useState} from 'react';
import Image from 'next/image';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {browserSupabase} from '@/lib/supabase/browser';
import {LoadingState,useNotify} from '@/components/feedback';
import {formatVnd} from '@/lib/format';
import {bankError,bankName,momoBin,plainQr,providers,reasonText,type Receiving,type Transfer,type Workspace} from './model';
import './bank-transfers.css';

type Account={id:string;name:string;bank_bin:string|null;account_number:string|null;account_holder:string|null};
type Call=[name:'bank_transfer_book'|'bank_transfer_dismiss'|'bank_feed_save'|'kiosk_receiving_save',args:Record<string,unknown>,done:string];
const vietnam={timeZone:'Asia/Ho_Chi_Minh'} as const;
const localDay=(shift=0)=>new Intl.DateTimeFormat('en-CA',vietnam).format(new Date(Date.now()+shift*86_400_000));
const moment=(iso:string)=>new Intl.DateTimeFormat('vi-VN',{...vietnam,hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'}).format(new Date(iso));

function Code({title,to,auto,note,children}:{title:string;to:Receiving|null;auto:boolean;note:string;children?:React.ReactNode}){
 return <article className="panel bt-code"><header><h2>{title}</h2><span className={'bt-tag'+(auto?' ok':'')}>{auto?'Tự duyệt':'Xác nhận tay'}</span></header>
  {to?<><Image src={plainQr(to)} alt={`Mã QR ${bankName(to.bin)} ${to.holder}`} width={540} height={640} unoptimized/><dl><dt>Nơi nhận</dt><dd>{bankName(to.bin)}</dd><dt>Số tài khoản</dt><dd>{to.number}</dd><dt>Tên</dt><dd>{to.holder}</dd></dl></>:<p className="notice">Chưa có tài khoản nhận tiền. Khai trong Quản trị hệ thống, mục Tài khoản ngân hàng nhận tiền.</p>}
  <p>{note}</p>{children}</article>;
}
function KioskPlace({kiosk,busy,save}:{kiosk:Workspace['kiosks'][number];busy:boolean;save:(call:Call)=>void}){
 const [open,setOpen]=useState(false),[number,setNumber]=useState(kiosk.own?.number??''),[holder,setHolder]=useState(kiosk.own?.holder??'');
 const send=(input:Record<string,string>,done:string)=>{setOpen(false);save(['kiosk_receiving_save',{p_store:kiosk.id,p_input:input},done]);};
 if(!open)return <button type="button" className="button" onClick={()=>setOpen(true)}>Đổi nơi nhận tiền ki-ốt</button>;
 return <form className="bt-form" onSubmit={event=>{event.preventDefault();send({bin:momoBin,number:number.trim(),holder:holder.trim()},'Ki-ốt nhận tiền qua MoMo.');}}>
  <label>Số tài khoản MoMo của cửa hàng<input required pattern="[A-Za-z0-9]{6,19}" title="6 đến 19 chữ và số" autoComplete="off" value={number} onChange={event=>setNumber(event.target.value)}/></label>
  <label>Tên cửa hàng, không dấu<input required minLength={3} maxLength={70} value={holder} onChange={event=>setHolder(event.target.value)}/></label>
  <div className="toolbar"><button className="button primary" disabled={busy}>Dùng MoMo</button>{kiosk.own&&<button type="button" className="button" disabled={busy} onClick={()=>send({number:''},'Ki-ốt nhận tiền vào tài khoản hộ kinh doanh.')}>Dùng tài khoản hộ kinh doanh</button>}<button type="button" className="button" onClick={()=>setOpen(false)}>Đóng</button></div></form>;
}
function Setup({data,accounts,busy,save}:{data:Workspace;accounts:Account[];busy:boolean;save:(call:Call)=>void}){
 const [provider,setProvider]=useState<string>(data.provider??'mona'),[account,setAccount]=useState(data.account_id??accounts[0]?.id??''),[secret,setSecret]=useState(''),[enabled,setEnabled]=useState(data.enabled);
 const address=typeof window==='undefined'?'':window.location.origin+'/api/bank-in';
 return <details className="panel bt-setup" open={!data.has_secret}><summary>Kết nối dịch vụ báo tiền vào</summary>
  <form className="bt-form" onSubmit={event=>{event.preventDefault();save(['bank_feed_save',{p_input:{provider,account_id:account,secret:secret.trim(),enabled}},enabled?'Đã bật tự duyệt khi tiền vào.':'Đã lưu, chưa bật tự duyệt.']);setSecret('');}}>
   <label>Dịch vụ<select value={provider} onChange={event=>setProvider(event.target.value)}>{Object.entries(providers).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   <label>Tài khoản được báo<select required value={account} onChange={event=>setAccount(event.target.value)}><option value="">Chọn tài khoản</option>{accounts.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
   <label className="bt-wide">Địa chỉ nhận thông báo, dán vào trang của dịch vụ<input readOnly value={address} onFocus={event=>event.target.select()}/></label>
   <label className="bt-wide">Khóa bảo mật (HMAC) lấy từ trang của dịch vụ<input type="password" autoComplete="new-password" minLength={16} maxLength={200} placeholder={data.has_secret?'Đã lưu. Để trống nếu không đổi':''} value={secret} onChange={event=>setSecret(event.target.value)}/></label>
   <label className="bt-check bt-wide"><input type="checkbox" checked={enabled} onChange={event=>setEnabled(event.target.checked)}/>Tự duyệt đơn khi tiền vào</label>
   <p className="bt-wide">Các khoản tự ghi mang tên người bật mục này trong nhật ký. Khóa đã lưu không hiện lại.</p>
   <button className="button primary" disabled={busy}>Lưu kết nối</button></form></details>;
}
function Row({row,canBook,busy,save}:{row:Transfer;canBook:boolean;busy:boolean;save:(call:Call)=>void}){
 const [act,setAct]=useState<'book'|'dismiss'|null>(null),[text,setText]=useState('');
 return <tr><td>{moment(row.paid_at)}</td><td><b>{formatVnd(row.amount)} đ</b></td><td>{row.content||'—'}</td><td>{row.label??'—'}</td>
  <td><span className={'bt-tag '+(row.status==='booked'?'ok':row.status==='review'?'wait':'')}>{row.status==='booked'?(row.automatic?'Đã tự duyệt':'Đã ghi tay'):row.status==='review'?'Chờ xem lại':'Bỏ qua'}</span>{reasonText(row)&&<small>{reasonText(row)}</small>}</td>
  <td>{row.status==='review'&&canBook&&(act?<form className="bt-act" onSubmit={event=>{event.preventDefault();save(act==='book'?['bank_transfer_book',{p_id:row.id,p_order_code:text.trim()},'Đã ghi khoản chuyển khoản.']:['bank_transfer_dismiss',{p_id:row.id,p_reason:text},'Đã bỏ qua khoản này.']);setAct(null);}}>
    <input autoFocus required={act==='dismiss'||!row.target} aria-label={act==='book'?'Mã đơn hoặc mã hóa đơn':'Lý do bỏ qua'} placeholder={act==='book'?(row.target?`Để trống: ${row.label}`:'Mã đơn 8 ký tự hoặc HD…'):'Lý do'} value={text} onChange={event=>setText(event.target.value)}/><button className="button primary" disabled={busy}>{act==='book'?'Ghi tiền':'Bỏ qua'}</button><button type="button" className="button" onClick={()=>setAct(null)}>Thôi</button></form>
   :<div className="bt-act"><button type="button" className="button" onClick={()=>{setText('');setAct('book');}}>Ghi vào đơn</button><button type="button" className="button" onClick={()=>{setText('');setAct('dismiss');}}>Bỏ qua</button></div>)}</td></tr>;
}

/** The two payment codes, the money that came in, and what still needs a person. */
export function BankTransfers({userId}:{userId:string}){
 const client=useQueryClient(),say=useNotify(),[from,setFrom]=useState(()=>localDay(-6)),[to,setTo]=useState(()=>localDay());
 const work=useQuery({queryKey:[userId,'bank-transfers',from,to],enabled:!!from&&!!to&&from<=to,refetchInterval:15_000,queryFn:async()=>{const {data,error}=await browserSupabase().rpc('bank_transfer_workspace',{p_from:from,p_to:to});if(error)throw new Error(bankError(error.message));return data as unknown as Workspace;}});
 const accounts=useQuery({queryKey:[userId,'bank-transfers-accounts'],queryFn:async()=>{const {data,error}=await browserSupabase().from('bank_accounts').select('id,name,bank_bin,account_number,account_holder').eq('kind','bank').eq('archived',false).order('code');if(error)throw new Error('Không tải được tài khoản nhận tiền.');return data as Account[];}});
 const run=useMutation({retry:false,mutationFn:async([name,args,done]:Call)=>{const {error}=await browserSupabase().rpc(name,args as never);if(error)throw new Error(bankError(error.message));return done;},onSuccess:done=>say(done,'success'),onError:error=>say(error.message,'error'),onSettled:()=>void client.invalidateQueries({queryKey:[userId]})});
 const data=work.data;
 if(work.isError||accounts.isError)return <section className="panel"><p role="alert">{(work.error??accounts.error)?.message}</p><button type="button" className="button" onClick={()=>{void work.refetch();void accounts.refetch();}}>Tải lại</button></section>;
 if(!data||!accounts.data)return <LoadingState label="Đang tải tiền chuyển khoản…"/>;
 const main=accounts.data.find(row=>row.bank_bin&&row.account_number&&row.account_holder),company:Receiving|null=main?{bin:main.bank_bin!,number:main.account_number!,holder:main.account_holder!}:null,auto=data.enabled&&data.account_id===main?.id;
 return <section className="bt-page"><header className="page-heading"><div><p className="eyebrow">CHIFAA / KHÁCH HÀNG</p><h1>Mã QR và tiền chuyển khoản</h1><p>{data.enabled?`Đang nhận báo tiền vào từ ${providers[data.provider!]}${data.last_at?`, lần cuối ${moment(data.last_at)}`:', chưa có lần nào'}.`:'Chưa bật tự duyệt. Tiền chuyển khoản vẫn xác nhận tay như trước.'}</p></div></header>
  <div className="bt-codes"><Code title="Đơn hàng của các điểm bán" to={company} auto={auto} note="Mỗi đơn có mã QR riêng trên hóa đơn, đã điền số tiền và mã đơn. Khách nên quét mã trên hóa đơn để đơn tự duyệt."/>
   {data.kiosks.map(kiosk=><Code key={kiosk.id} title={kiosk.name} to={kiosk.own??company} auto={!kiosk.own&&auto} note={kiosk.own?'Màn hình bán hàng tạo mã đã điền số tiền. Tiền vào MoMo chưa báo được cho phần mềm, nên người bán xem loa hoặc ứng dụng MoMo rồi bấm “Tiền đã vào”.':'Màn hình bán hàng tạo mã đã điền số tiền và mã hóa đơn.'}>{data.can_manage&&<KioskPlace key={kiosk.own?.number??''} kiosk={kiosk} busy={run.isPending} save={call=>run.mutate(call)}/>}</Code>)}</div>
  {data.can_manage&&<Setup key={`${data.provider}${data.enabled}${data.has_secret}`} data={data} accounts={accounts.data} busy={run.isPending} save={call=>run.mutate(call)}/>}
  <div className="panel"><div className="bt-head"><h2>Tiền đã vào{data.waiting>0&&<span className="bt-tag wait">{data.waiting} khoản chờ xem lại</span>}</h2><div><label>Từ ngày<input type="date" value={from} max={to} onChange={event=>event.target.value&&setFrom(event.target.value)}/></label><label>Đến ngày<input type="date" value={to} min={from} onChange={event=>event.target.value&&setTo(event.target.value)}/></label></div></div>
   {data.rows.length?<div className="table-wrap"><table className="bt-table"><thead><tr>{['Lúc','Số tiền','Nội dung','Đơn hoặc hóa đơn','Trạng thái','Thao tác'].map(label=><th key={label}>{label}</th>)}</tr></thead><tbody>{data.rows.map(row=><Row key={row.id+row.status} row={row} canBook={data.can_book} busy={run.isPending} save={call=>run.mutate(call)}/>)}</tbody></table></div>:<p className="empty">Chưa có khoản chuyển khoản nào được báo trong khoảng ngày này.</p>}</div>
 </section>;
}
