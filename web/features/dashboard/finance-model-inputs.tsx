'use client';

import {useState,type FormEvent} from 'react';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import Decimal from 'decimal.js';
import {browserSupabase} from '@/lib/supabase/browser';
import {formatNumber} from '@/lib/format';
import {ProfitScenarios} from './profit-scenarios';
import {taxNote} from './management-tax';
import type {PeriodFigures} from './period-comparison';

import {fixedNames,kinds} from './expense-kinds';
export type Evidence={id:string;day:string;account?:string;origin:string|null;note:string|null;amount_vnd:string|null;kind?:string;revision_id?:string;recognized_on?:string;once_only?:boolean;cost_vnd?:string;original_vnd?:string;reason?:string};
type Fixed={kind:keyof typeof fixedNames;day:string|null;previous:string|null;estimate:string|null;actual:string|null;invoice:string|null;note:string|null};
type Account={kind:string;early_in:string;early_out:string;opening:string;incoming:string;outgoing:string;adjustment:string;closing:string;initialized:boolean};
export type ModelDetail={
 fixed:Fixed[]|null;tax:{previous:string;annual:string|null;vat_cut:string;pit_cut:string}|null;
 cash:Account[]|null;allocation:{prior:string;current:string;future:string;excluded:string;pending:string}|null;
 last_sale:string|null;components:Record<string,{amount:string;once:string}>|null;
 staff:Record<string,{hours:string;earned:string|null}>|null;can_edit:boolean;can_tax:boolean;
};
const money=(v?:string|null)=>v==null?'—':formatNumber(v)+' đ';
const numeric=(name:string,label:string,initial?:string|null,max?:string,required=false)=><label>{label}<input type="number" name={name} min="0" max={max} step={max==='100'?'0.0001':'1'} required={required} defaultValue={initial??''}/></label>;
type Input=Record<string,string|boolean|null>;

function RevisionForm({userId,base,children,done}:{userId:string;base:Input;children:React.ReactNode;done?:()=>void}){
 const client=useQueryClient();
 const [request,setRequest]=useState<{value:string;key:string}>();
 const mutation=useMutation({retry:false,mutationFn:async({input,key}:{input:Input;key:string})=>{
  const {error}=await browserSupabase().rpc('save_finance_revision',{p_input:input,p_key:key});
  if(error)throw new Error(({ALLOCATION_CHANGED:'Dữ liệu đã đổi. Tải lại trước khi lưu.',PERIOD_CLOSED:'Kỳ liên quan đã khóa.',FORBIDDEN:'Thiếu quyền duyệt chi phí.',INVALID_INTEREST:'Tiền lãi phải nằm trong số đã trả.',INVALID_ANNUAL_REVENUE:'Để trống doanh thu năm khi chưa xác định.'} as Record<string,string>)[error.message]??'Chưa xác nhận lưu. Kiểm tra số tiền và kỳ rồi thử lại.');
 },onSuccess:async()=>{await client.invalidateQueries({predicate:q=>q.queryKey[0]===userId});done?.();}});
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const input:Input={...base};
  new FormData(e.currentTarget).forEach((v,k)=>{input[k]=String(v).trim()});
  const value=JSON.stringify(input),key=request?.value===value?request.key:crypto.randomUUID();
  setRequest({value,key});mutation.mutate({input,key});
 }
 return <form onSubmit={save} className="model-form">
  {children}
  <label>Diễn giải điều chỉnh<input name="note" required minLength={3} maxLength={500} placeholder="Căn cứ ghi nhận"/></label>
  <button disabled={mutation.isPending} type="submit">{mutation.isPending?'Đang lưu…':'Lưu phân bổ'}</button>
  {mutation.isError&&<span role="alert">{mutation.error.message}</span>}
  {mutation.isSuccess&&<span role="status">Đã lưu</span>}
 </form>;
}
export function ExpenseDecision({userId,row,done}:{userId:string;row:Evidence;done:()=>void}){
 const [kind,setKind]=useState(row.kind??'other');
 return <div className="model-decision">
  <strong>{row.note} · {money(row.original_vnd)}</strong>
  <p>Giữ nguyên sổ quỹ. Chọn đúng tháng và khoản mục. Phiếu gắn với điện, nước hoặc tiền thuê sẽ thay số tạm của cùng khoản trong tháng đó.</p>
  <RevisionForm userId={userId} base={{expense_id:row.id,previous:row.revision_id??null}} done={done}>
   <label>Phân loại<select name="kind" value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   <label>Ngày thuộc kỳ<input type="date" name="day" required defaultValue={row.recognized_on}/></label>
   {kind==='interest'&&numeric('actual','Tiền lãi trong tổng đã trả',row.kind==='interest'?row.cost_vnd:null,row.original_vnd,true)}
   <label><input type="checkbox" name="once" defaultChecked={row.once_only} value="true"/> Mua một lần</label>
  </RevisionForm>
 </div>;
}

function FixedInputs({items,userId,start,end,edit}:{items:Fixed[];userId:string;start:string;end:string;edit:boolean}){
 const [selected,select]=useState<Fixed['kind']|null>(null);
 const item=items.find(x=>x.kind===selected);
 return <details className="model-details"><summary>Tiền thuê, điện, nước và chi phí cố định trong tháng</summary>
  <p>Ghi riêng tiền thuê từng tháng dù thanh toán nhiều tháng một lần. Với phiếu trả gộp, chọn “Trả trước, đã phân bổ riêng”. Nhập tạm tính khi chưa có hóa đơn. Số thật bằng 0 vẫn thay số tạm. Phiếu đã phân loại được ưu tiên cao nhất.</p>
  <div className="period-evidence"><table><thead><tr><th>Khoản</th><th>Tạm tính</th><th>Số thật</th><th>Phiếu đã xếp</th><th>Ghi nhận</th>{edit&&<th>Thao tác</th>}</tr></thead>
   <tbody>{items.map(x=><tr key={x.kind}><td>{fixedNames[x.kind]}<br/><small>{x.note}</small></td><td>{money(x.estimate)}</td><td>{money(x.actual)}</td><td>{money(x.invoice)}</td><td>{money(x.invoice??x.actual??x.estimate)}</td>{edit&&<td><button onClick={()=>select(selected===x.kind?null:x.kind)}>{selected===x.kind?'Đóng':'Nhập số'}</button></td>}</tr>)}</tbody></table></div>
  {item&&<RevisionForm key={item.kind+item.previous} userId={userId} base={{kind:item.kind,previous:item.previous}} done={()=>select(null)}>
   <label>{fixedNames[item.kind]} · ngày ghi nhận<input type="date" name="day" required min={start} max={end} defaultValue={item.day??start}/></label>
   {numeric('estimate','Tạm tính',item.estimate)}{numeric('actual','Số thật',item.actual)}
   <small>Để cả hai ô trống để gỡ số đã nhập. Thao tác này không lập phiếu chi.</small>
  </RevisionForm>}
 </details>;
}
export function ModelInputs({detail,userId,start,end,report}:{detail:ModelDetail;userId:string;start:string;end:string;report:PeriodFigures}){
 const {fixed,tax,cash,allocation:a,staff}=detail;
 const month=start.endsWith('-01')&&start.slice(0,7)===end.slice(0,7)&&new Date(Date.parse(end)+86400000).getUTCDate()===1;
 const year=start.slice(0,4);
 const split=a?Decimal.sum(a.prior,a.current,a.future,a.excluded,a.pending):null;
 const staffNames:Record<string,string>={SX:'Sản xuất',BH:'Bán hàng',VP:'Văn phòng'};
 return <>
  {month&&<ProfitScenarios report={report} detail={detail} end={end}/>}
  {month&&fixed&&<FixedInputs items={fixed} start={start} end={end} edit={detail.can_edit} userId={userId}/>}
  <details className="model-details"><summary>Thuế quản trị tạm tính · {year}</summary>
   <p>{taxNote} Mẫu dùng GTGT 3% và TNCN 1,5%. Nếu doanh thu năm đã xác nhận trên 3 tỷ, mẫu chưa quy định cách tính TNCN.</p>
   <p>Doanh thu năm {money(tax?.annual)} · Giảm GTGT {tax?.vat_cut??0}% · Giảm TNCN {tax?.pit_cut??0}%</p>
   {detail.can_tax&&year===end.slice(0,4)&&<RevisionForm key={tax?.previous??year} userId={userId} base={{kind:'tax',day:year+'-01-01',previous:tax?.previous??null}}>
    {numeric('actual','Doanh thu năm đã xác nhận',tax?.annual)}
    {numeric('vat_cut','Giảm GTGT (%)',tax?.vat_cut??'0','100',true)}
    {numeric('pit_cut','Giảm TNCN (%)',tax?.pit_cut??'0','100',true)}
   </RevisionForm>}
  </details>
  {cash&&<details className="model-details"><summary>Đối chiếu tiền mặt, ngân hàng và kỳ chịu chi phí</summary>
   <p>Thu chi bao gồm toàn bộ giao dịch trong kỳ. Số đầu kỳ gồm số dư chuyển sang và số dư khai báo trong kỳ. Điều chỉnh kiểm quỹ chỉ ảnh hưởng số dư. Tiền mặt nộp vào ngân hàng hiện ở cột chi của Tiền mặt và cột thu của Ngân hàng, không nằm trong tổng thu, tổng chi.</p>
   <div className="period-evidence"><table><thead><tr><th>Quỹ</th><th>Đầu kỳ</th><th>Thu từ khi mở quỹ</th><th>Chi từ khi mở quỹ</th><th>Điều chỉnh</th><th>Cuối kỳ</th></tr></thead>
    <tbody>{cash.map(x=><tr key={x.kind}><td>{x.kind==='cash'?'Tiền mặt':'Ngân hàng'}</td><td>{x.initialized?money(x.opening):'Chưa khai báo'}</td><td>{money(new Decimal(x.incoming).minus(x.early_in).toString())}</td><td>{money(new Decimal(x.outgoing).minus(x.early_out).toString())}</td><td>{money(x.adjustment)}</td><td>{x.initialized?money(x.closing):'—'}</td></tr>)}</tbody></table></div>
   {cash.some(x=>new Decimal(x.early_in).gt(0)||new Decimal(x.early_out).gt(0))&&<p className="period-warning">Trước khi khai báo số dư có thu {money(cash.reduce((s,x)=>s.plus(x.early_in),new Decimal(0)).toString())}, chi {money(cash.reduce((s,x)=>s.plus(x.early_out),new Decimal(0)).toString())}. Các khoản này nằm trong thu chi toàn kỳ ở trên và được tách khi tính lại số dư.</p>}
   {a&&<><dl>{([['Kỳ trước',a.prior],['Kỳ này',a.current],['Kỳ sau',a.future],['Ngoài chi phí hoặc ghi riêng',a.excluded],['Chờ tách gốc và lãi',a.pending],['Chênh với thực chi',report.cash_out_vnd!=null&&split?new Decimal(report.cash_out_vnd).minus(split).toString():null]] as const).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{money(value)}</dd></div>)}</dl>
    <p>Các dòng trên phân loại tiền đã chi. Lương và nguyên liệu liên quan kỳ trước vẫn đi theo nguồn chấm công và xuất sản xuất khi tính lãi lỗ.</p></>}
  </details>}
  {staff&&<details className="model-details"><summary>Tiền công theo bộ phận</summary><dl>{Object.entries(staff).map(([k,x])=><div key={k}><dt>{staffNames[k]??k} · {formatNumber(new Decimal(x.hours).toFixed(2))} giờ</dt><dd>{money(x.earned)}</dd></div>)}</dl>
   <p>Tiền ca và phụ cấp theo ca. Tổng nhân sự còn bao gồm phụ cấp tháng hoặc bảng lương chốt khi xem trọn kỳ. Chưa tách các nhóm bán hàng khi chấm công chưa phân biệt điểm bán.</p></details>}
 </>;
}
