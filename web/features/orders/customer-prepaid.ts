import type {browserSupabase} from '@/lib/supabase/browser';

type Money=string|number;
export type PrepaidRow={account_id:string;occurred_on:string;direction:string;amount_vnd:Money;note:string|null};
export type PrepaidEntry={p_action:'cash';p_date:string;p_input:{account_id:string;category:'other_in'|'other_out';amount:string;note:string};p_previous:null;p_key:string};
export type DeliveryCash={settledVnd:string;differenceVnd:string;balanceVnd:string;unpaidVnd:string};
export const prepaidInMarker='Khách trả dư đơn';
export const prepaidOutMarker='Dùng tiền khách trả dư cho đơn';
const orderCode=(orderId:string)=>orderId.slice(0,8).toUpperCase();
export const prepaidStoreTag=(storeId:string)=>`KH-${storeId.slice(0,8)}`;
const signed=(row:PrepaidRow)=>row.direction==='in'?BigInt(row.amount_vnd):-BigInt(row.amount_vnd);
const isPrepaid=(row:PrepaidRow)=>!!row.note&&(row.note.includes(prepaidInMarker)||row.note.includes(prepaidOutMarker));

// The delivery receipt can only cover the bill. Whatever the customer handed
// over beyond it, or the earlier surplus used now, becomes one signed cash line,
// so the cash book always changes by exactly the money received today.
// settleLimit is lower than the bill when the new order itself stays on credit.
export function planDeliveryCash(received:Money,settleLimit:Money,prepaid:Money,bill:Money=settleLimit):DeliveryCash{
 const cash=BigInt(received),limit=BigInt(settleLimit),before=BigInt(prepaid),available=cash+(before>0n?before:0n);
 const settled=available<limit?available:limit,difference=cash-settled;
 return {settledVnd:settled.toString(),differenceVnd:difference.toString(),balanceVnd:(before+difference).toString(),unpaidVnd:(BigInt(bill)-settled).toString()};
}
export function prepaidEntry(order:{id:string;store_id:string;delivery_date:string},accountId:string,differenceVnd:string,saleId:string):PrepaidEntry|null{
 const difference=BigInt(differenceVnd);if(difference===0n)return null;
 return {p_action:'cash',p_date:order.delivery_date,p_input:{account_id:accountId,category:difference>0n?'other_in':'other_out',amount:(difference>0n?difference:-difference).toString(),note:`${difference>0n?prepaidInMarker:prepaidOutMarker} ${orderCode(order.id)} · ${prepaidStoreTag(order.store_id)}`},p_previous:null,p_key:saleId};
}
// Money used on a later date still counts, otherwise settling an older order
// afterwards would spend the same surplus twice.
export function prepaidBalance(rows:readonly PrepaidRow[],storeId:string,date:string):string{
 const total=rows.filter(row=>isPrepaid(row)&&row.note!.endsWith(prepaidStoreTag(storeId))&&(row.direction==='out'||row.occurred_on<=date)).reduce((sum,row)=>sum+signed(row),0n);
 return total>0n?total.toString():'0';
}
export function prepaidForOrder(rows:readonly PrepaidRow[],orderId:string):string{
 return rows.filter(row=>isPrepaid(row)&&row.note!.includes(` ${orderCode(orderId)} · `)).reduce((sum,row)=>sum+signed(row),0n).toString();
}
export async function loadPrepaid(client:ReturnType<typeof browserSupabase>):Promise<PrepaidRow[]>{
 const rows:PrepaidRow[]=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await client.from('cash_ledger').select('account_id,occurred_on,direction,amount_vnd,note').eq('effective',true).is('reverses_id',null).ilike('note','%· KH-%').order('occurred_on').order('id').range(offset,offset+499);
  if(error)throw new Error('Không tải được tiền khách trả dư. Tải lại trang trước khi chốt giao hàng.');
  const page=data as PrepaidRow[];rows.push(...page);if(page.length<500)return rows;
 }
}
export async function postPrepaid(client:ReturnType<typeof browserSupabase>,entry:PrepaidEntry):Promise<void>{
 const {error}=await client.rpc('submit_entry',entry);
 if(!error)return;
 if(error.message.includes('FORBIDDEN'))throw new Error('Đã giao đơn, nhưng tài khoản cần quyền ghi và duyệt Sổ quỹ để ghi tiền khách trả dư.');
 if(error.message.includes('PERIOD_CLOSED'))throw new Error('Đã giao đơn, nhưng kỳ sổ quỹ đã khóa nên chưa ghi được tiền khách trả dư.');
 throw new Error('Đã giao đơn, nhưng chưa ghi được tiền khách trả dư vào Sổ quỹ.');
}
