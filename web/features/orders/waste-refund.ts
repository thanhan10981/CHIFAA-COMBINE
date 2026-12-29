import type {browserSupabase} from '@/lib/supabase/browser';

type Money=string|number;
export type RefundAllocation={amount_vnd:Money;receipt:{account_id:string;received_on:string;status:string}|null};
export type WasteRefundPlan={accountId:string;amountVnd:string}|null;
export type WasteRefundRequest={supportId:string;deliveryId:string;orderId:string;date:string;wasteVnd:string;returned?:boolean};
type Receipt={id:string;account_id:string;received_on:string;status:string};
type RefundEntry={p_action:'cash';p_date:string;p_input:{account_id:string;category:'other_out';amount:string;note:string};p_previous:null;p_key:string};

export const wasteRefundMarker='Trừ tiền hàng hủy đơn';
const receivableTag=(receivableId:string)=>`PT-${receivableId.slice(0,8)}`;

// Only money collected above what the order is worth after waste leaves the
// cash book, and never more than the waste just recorded. Older differences on
// the same order may already have been settled by a cash count.
export function planWasteRefund(wasteVnd:Money,receivableVnd:Money,adjustments:{amount_vnd:Money}[],allocations:RefundAllocation[]):WasteRefundPlan{
 if(allocations.some(row=>!row.receipt))throw new Error('Cần quyền xem phiếu thu để tính số tiền cần trừ.');
 const posted=allocations.filter(row=>row.receipt!.status==='posted');
 const due=adjustments.reduce((sum,row)=>sum+BigInt(row.amount_vnd),BigInt(receivableVnd));
 const paid=posted.reduce((sum,row)=>sum+BigInt(row.amount_vnd),0n);
 const over=paid-due,waste=BigInt(wasteVnd),amount=over<waste?over:waste;
 if(amount<=0n)return null;
 const latest=posted.reduce((last,row)=>row.receipt!.received_on>last.receipt!.received_on?row:last);
 return {accountId:latest.receipt!.account_id,amountVnd:amount.toString()};
}
// The waste document id is the idempotency key: one waste entry can take money
// out at most once, even when the same request is sent again.
export function wasteRefundEntry(request:WasteRefundRequest,receivableId:string,plan:NonNullable<WasteRefundPlan>):RefundEntry{
 return {p_action:'cash',p_date:request.date,p_input:{account_id:plan.accountId,category:'other_out',amount:plan.amountVnd,note:`${wasteRefundMarker} ${request.orderId.slice(0,8).toUpperCase()} · ${receivableTag(receivableId)}`},p_previous:null,p_key:request.supportId};
}
export function refundedByReceivable(rows:{amount_vnd:Money;note:string|null}[]):Map<string,bigint>{
 const totals=new Map<string,bigint>();
 for(const row of rows){const tag=row.note?.includes(wasteRefundMarker)?row.note.match(/PT-([0-9a-f]{8})$/)?.[1]:undefined;if(tag)totals.set(tag,(totals.get(tag)??0n)+BigInt(row.amount_vnd));}
 return totals;
}

export async function settleWasteRefund(client:ReturnType<typeof browserSupabase>,request:WasteRefundRequest):Promise<string>{
 const failed=()=>new Error('Đã ghi hàng và giảm doanh thu, nhưng chưa trừ được tiền trong Sổ quỹ.');
 const sale=await client.from('sales_documents').select('id').eq('delivery_id',request.deliveryId).eq('status','posted').maybeSingle();
 if(sale.error||!sale.data)throw failed();
 const receivable=await client.from('receivables').select('id,amount_vnd').eq('sales_document_id',sale.data.id).eq('active',true).maybeSingle();
 if(receivable.error||!receivable.data)throw failed();
 const receivableId=receivable.data.id;
 const [adjustments,allocations]=await Promise.all([client.from('debt_adjustments').select('amount_vnd').eq('receivable_id',receivableId),client.from('receipt_allocations').select('amount_vnd,receipt_id').eq('receivable_id',receivableId)]);
 if(adjustments.error||allocations.error)throw failed();
 const linked=allocations.data as {amount_vnd:Money;receipt_id:string}[];
 const receiptIds=linked.map(row=>row.receipt_id);
 const receipts=receiptIds.length?await client.from('payment_receipts').select('id,account_id,received_on,status').in('id',receiptIds):{data:[],error:null};
 if(receipts.error)throw failed();
 const receiptMap=new Map(((receipts.data??[]) as Receipt[]).map(row=>[row.id,row]));
 const plan=planWasteRefund(request.wasteVnd,receivable.data.amount_vnd,adjustments.data,linked.map(row=>({amount_vnd:row.amount_vnd,receipt:receiptMap.get(row.receipt_id)??null})));
 if(!plan)return '0';
 const {error}=await client.rpc('submit_entry',wasteRefundEntry(request,receivableId,plan));
 if(error){
  if(error.message.includes('IDEMPOTENCY_CONFLICT'))throw new Error('Phiếu hủy này đã được trừ tiền trước đó. Kiểm tra lại trong Sổ quỹ.');
  if(error.message.includes('FORBIDDEN'))throw new Error('Đã ghi hàng và giảm doanh thu, nhưng tài khoản cần quyền ghi và duyệt Sổ quỹ để trừ tiền.');
  if(error.message.includes('PERIOD_CLOSED'))throw new Error('Đã ghi hàng và giảm doanh thu, nhưng kỳ sổ quỹ đã khóa nên chưa trừ được tiền.');
  throw failed();
 }
 return plan.amountVnd;
}
