import test,{before,after} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import type {PGlite} from '@electric-sql/pglite';
import {database,asUser,identities} from './database-fixture';
import {planWasteRefund,refundedByReceivable,settleWasteRefund} from '../features/orders/waste-refund';
import {dayAfter,netUnitPrice,nextOrderCredit} from '../features/orders/next-order-credit';
import {planDeliveryCash,prepaidBalance,prepaidEntry,prepaidForOrder,type PrepaidRow} from '../features/orders/customer-prepaid';
import {isKioskStore,kioskShortage} from '../features/orders/kiosk-settlement';
import {receivableStatus} from '../features/entry/receivable-balance';

type Result=Record<string,string>;
let db:PGlite,cash='',product='',store='',today='';
const rpc=async(name:string,args:unknown[],user=identities.admin)=>(await asUser(db,user,()=>db.query<{result:Result}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args))).rows[0].result;
// Runs the shipped queries against the real schema, as the signed-in admin.
const client={
 from:(table:string)=>{const where:string[]=[],params:unknown[]=[];let columns='*';
  const run=async()=>{const {rows}=await asUser(db,identities.admin,()=>db.query<Result>(`select ${columns} from public.${table} where ${where.join(' and ')}`,params));return rows;};
  const query={select:(value:string)=>{columns=value;return query;},eq:(key:string,value:unknown)=>{params.push(value);where.push(`${key}=$${params.length}`);return query;},in:(key:string,value:unknown[])=>{params.push(value);where.push(`${key}=any($${params.length})`);return query;},
   maybeSingle:async()=>{const rows=await run();assert.ok(rows.length<2);return {data:rows[0]??null,error:null};},then:(resolve:(value:unknown)=>void,reject:(reason:unknown)=>void)=>run().then(data=>resolve({data,error:null}),reject)};
  return query;},
 rpc:async(name:string,args:Result)=>{try{return {data:await rpc(name,[args.p_action,args.p_date,args.p_input,args.p_previous,args.p_key]),error:null};}catch(error){return {data:null,error:{message:(error as Error).message}};}}
} as unknown as Parameters<typeof settleWasteRefund>[0];
const book=async()=>Number((await db.query<{v:string}>("select coalesce(sum(case direction when 'in' then amount_vnd else -amount_vnd end),0)::text v from cash_ledger where effective and account_id=$1",[cash])).rows[0].v);
const revenueCut=async(support:string)=>Number((await db.query<{v:string}>('select sum(amount_vnd)::text v from order_revenue_adjustments where support_line_id in(select id from order_return_support_lines where support_id=$1)',[support])).rows[0].v);
async function deliver(quantity:number,paid:number,date=today){
 const order=(await rpc('submit_order',[store,date,'AM',[{product_id:product,quantity}],'Synthetic waste refund',randomUUID()],identities.a)).order_id;
 await rpc('review_order',[order,1,true,'',randomUUID()]);
 const version=(await db.query<{version:number}>('select version from customer_orders where id=$1',[order])).rows[0].version;
 const done=await rpc('fulfill_order_delivery_settle',[order,version,paid?'cash':'receivable',paid?cash:null,paid,randomUUID()]);
 const line=(await db.query<{id:string}>('select id from delivery_items where delivery_id=$1',[done.delivery_id])).rows[0].id;
 return {order,delivery:done.delivery_id,receivable:done.receivable_id,line};
}
async function waste(item:Awaited<ReturnType<typeof deliver>>,quantity:number){
 const saved=await rpc('record_order_return_event_for_store',[item.delivery,today,'destroyed',null,[{delivery_item_id:item.line,quantity:String(quantity)}],'Synthetic waste',randomUUID()]);
 return {supportId:saved.support_id,deliveryId:item.delivery,orderId:item.order,date:today,wasteVnd:saved.total_support_vnd};
}
before(async()=>{
 db=await database();const unit=randomUUID(),rice=randomUUID(),warehouse=randomUUID();product=randomUUID();store=randomUUID();
 today=(await db.query<{d:string}>("select (now() at time zone 'Asia/Ho_Chi_Minh')::date::text d")).rows[0].d;
 await db.query("insert into material_units(id,code,name,dimension) values($1,'g','g','mass')",[unit]);
 await db.query("insert into materials(id,code,name,usage_unit_id,purchase_unit_id) values($1,'RICE','Rice',$2,$2)",[rice,unit]);
 await db.query("insert into warehouses(id,code,name,kind) values($1,'ING','Ingredients','ingredient')",[warehouse]);
 await db.query("insert into products(id,code,name,sale_unit,published) values($1,'P','Product','portion',true)",[product]);
 await db.query("insert into stores(id,code,name) values($1,'S','Synthetic kiosk')",[store]);await db.query('insert into store_users(store_id,user_id) values($1,$2)',[store,identities.a]);
 await db.query("insert into store_product_prices(store_id,product_id,price_vnd,effective_from) values($1,$2,15000,'2020-01-01')",[store,product]);
 const recipe=await rpc('save_recipe',[{code:'R',name:'Recipe',kind:'product',effective_from:'2020-01-01',output_quantity:1,output_unit_id:unit},[{material_id:rice,quantity:1,unit_id:unit}],randomUUID()]);
 await rpc('publish_recipe',[recipe.version_id,1,product,1,randomUUID()]);
 for(const date of [today,dayAfter(today)]){const batch=(await db.query<{id:string}>("insert into production_batches(warehouse_id,produced_on,delivery_date,status) values($1,$2,$3,'posted') returning id",[warehouse,today,date])).rows[0].id;
 await db.query('insert into production_batch_lines(batch_id,product_id,recipe_version_id,main_quantity,extra_quantity,rejected_quantity) values($1,$2,$3,1000,0,0)',[batch,product,recipe.version_id]);}
 cash=(await db.query<{id:string}>("insert into bank_accounts(code,name,kind) values('CASH','Synthetic cash','cash') returning id")).rows[0].id;
});after(async()=>{await db?.close();});

test('KH-05 waste on a fully paid delivery lowers revenue and cash once, without an expense',async()=>{
 const start=await book(),item=await deliver(100,1_500_000);assert.equal(await book(),start+1_500_000);
 const request=await waste(item,2);assert.equal(await revenueCut(request.supportId),-30000);
 assert.equal(await settleWasteRefund(client,request),'30000');assert.equal(await book(),start+1_470_000);
 assert.equal(await settleWasteRefund(client,request),'30000');assert.equal(await book(),start+1_470_000,'sending the same waste again takes no more money');
 assert.equal((await db.query('select id from expenses')).rows.length,0);
 const second=await waste(item,3);assert.equal(await settleWasteRefund(client,second),'45000');assert.equal(await book(),start+1_425_000);
 const ledger=(await db.query<{amount_vnd:string;note:string}>("select amount_vnd,note from cash_ledger where effective and direction='out'")).rows;
 const refunded=refundedByReceivable(ledger).get(item.receivable.slice(0,8));assert.equal(refunded,75000n);
 assert.equal(receivableStatus({kind:'receivable',balance_vnd:'-75000'},refunded),'Đã trừ Sổ quỹ theo hàng hủy');
 const entry=(await db.query<{id:string}>("select id from entry_journal where input->>'amount'='45000'")).rows[0].id;
 await rpc('delete_entry',[entry,randomUUID()]);assert.equal(await book(),start+1_470_000,'the cash entry can be undone from the cash book');
});
test('KH-05 partly paid and unpaid deliveries only return money that was over-collected',async()=>{
 const start=await book(),partial=await deliver(10,140_000);
 assert.equal(await settleWasteRefund(client,await waste(partial,1)),'5000');assert.equal(await book(),start+135_000);
 const unpaid=await deliver(10,0),before=await book();
 assert.equal(await settleWasteRefund(client,await waste(unpaid,2)),'0');assert.equal(await book(),before);
});
test('KH-05 refund never exceeds the new waste, ignores reversed receipts and stops on hidden receipts',()=>{
 const receipt=(received_on:string,status='posted',account_id='a')=>({account_id,received_on,status});
 assert.deepEqual(planWasteRefund('30000',1500000,[{amount_vnd:-375000}],[{amount_vnd:1500000,receipt:receipt('2026-12-24')}]),{accountId:'a',amountVnd:'30000'});
 assert.equal(planWasteRefund(30000,1500000,[{amount_vnd:-30000}],[{amount_vnd:1500000,receipt:receipt('2026-12-24','reversed')}]),null);
 assert.throws(()=>planWasteRefund(30000,1500000,[],[{amount_vnd:1500000,receipt:null}]),/quyền/);
});
test('KH-04 waste at a customer store is taken off the next orders for paid and credit deliveries',async()=>{
 const tomorrow=dayAfter(today);
 const debt=async()=>Number((await db.query<{v:string}>("select (sum(r.amount_vnd)+coalesce((select sum(amount_vnd) from debt_adjustments),0)-coalesce((select sum(amount_vnd) from receipt_allocations),0))::text v from receivables r")).rows[0].v);
 for(const paid of [150_000,0]){
  const clean=await debt();
  const item=await deliver(10,paid),line=(await db.query<{price_vnd:string;discount_rate:string}>('select sl.price_vnd::text,sl.discount_rate::text from sales_lines sl join sales_documents sd on sd.id=sl.document_id where sd.delivery_id=$1',[item.delivery])).rows[0];
  const lines=[{delivery_item_id:item.line,...line}],credit=nextOrderCredit(lines,{[item.line]:'3'},{},{},{}),cashBefore=await book();
  const saved=await rpc('record_order_return_event_for_store',[item.delivery,today,'destroyed_credit',null,[{delivery_item_id:item.line,quantity:'3',pricing_mode:'unit_price',unit_price_vnd:netUnitPrice(line)}],'Synthetic store waste',randomUUID()]);
  assert.equal(credit,'45000');assert.equal(saved.total_support_vnd,credit);assert.equal(await book(),cashBefore,'money already collected stays');
  const old=clean+150_000-paid;assert.equal(await debt(),old,'the original order is unchanged');
  // Two portions are worth less than the credit, so the rest moves to the order after it.
  const deduction=async(order:string)=>(await rpc('order_delivery_detail',[order])).old_deduction_vnd;
  assert.equal(await deduction((await deliver(2,0,tomorrow)).order),'30000');
  assert.equal(await deduction((await deliver(10,0,tomorrow)).order),'15000');
  assert.equal(await deduction((await deliver(1,0,tomorrow)).order),'0');
 }
});
test('KH-04 credit uses the discounted price, an agreed price, or an agreed discount',()=>{
 const lines=[{delivery_item_id:'a',price_vnd:'15000',discount_rate:'0.17'}];
 assert.equal(nextOrderCredit(lines,{a:'2'},{},{},{}),'24900');assert.equal(nextOrderCredit(lines,{a:'2'},{a:'10000'},{},{}),'20000');
 assert.equal(nextOrderCredit(lines,{a:'2'},{},{a:'discount'},{a:'50'}),'12450');assert.equal(nextOrderCredit(lines,{},{},{},{}),'0');
 assert.equal(dayAfter('2026-12-31'),'2027-01-01');
});
const prepaidRows=async()=>(await db.query<PrepaidRow>("select account_id,occurred_on::text,direction,amount_vnd::text,note from cash_ledger where effective and reverses_id is null and note like '%· KH-%'")).rows;
// Mirrors the settlement in review-orders: one receipt up to the bill, one signed cash line for the rest.
async function collect(quantity:number,received:number,date=today){
 const order=(await rpc('submit_order',[store,date,'AM',[{product_id:product,quantity}],'Synthetic prepaid',randomUUID()],identities.a)).order_id;
 await rpc('review_order',[order,1,true,'',randomUUID()]);
 const version=(await db.query<{version:number}>('select version from customer_orders where id=$1',[order])).rows[0].version;
 const detail=await rpc('order_delivery_detail',[order]);
 const bill=(BigInt(quantity*15_000)-BigInt(detail.return_credit_available_vnd)+BigInt(detail.prior_store_debt_vnd)).toString();
 const before=prepaidBalance(await prepaidRows(),store,date),plan=planDeliveryCash(received,bill,before),book0=await book(),settles=plan.settledVnd!=='0';
 const saved=await rpc('fulfill_order_delivery_settle',[order,version,settles?'cash':'receivable',settles?cash:null,plan.settledVnd,randomUUID()]);
 const entry=prepaidEntry({id:order,store_id:store,delivery_date:date},cash,plan.differenceVnd,saved.sales_document_id);
 if(entry)for(let attempt=0;attempt<2;attempt++)await rpc('submit_entry',[entry.p_action,entry.p_date,entry.p_input,entry.p_previous,entry.p_key]);
 assert.equal(await book(),book0+received,'cash changes by exactly the money received');
 assert.equal(prepaidBalance(await prepaidRows(),store,date),plan.balanceVnd);
 return {order,bill,plan,revenue:saved.revenue_vnd,settledVnd:saved.paid_vnd};
}
test('KH-05 money handed over above or below the bill moves to the next orders',async()=>{
 // A new customer, so amounts from the other cases do not mix in.
 store=randomUUID();await db.query("insert into stores(id,code,name) values($1,'SYN-STORE','Synthetic customer')",[store]);await db.query('insert into store_users(store_id,user_id) values($1,$2)',[store,identities.a]);
 await db.query("insert into store_product_prices(store_id,product_id,price_vnd,effective_from) values($1,$2,15000,'2020-01-01')",[store,product]);
 const tomorrow=dayAfter(today);
 const first=await collect(20,500_000);
 assert.equal(first.revenue,'300000','the surplus is not revenue');assert.equal(first.plan.balanceVnd,'200000');assert.equal(prepaidForOrder(await prepaidRows(),first.order),'200000');
 // Smaller than the surplus: nothing to pay, the rest waits.
 const second=await collect(10,0,tomorrow);assert.equal(second.plan.settledVnd,'150000');assert.equal(second.plan.balanceVnd,'50000');assert.equal(prepaidForOrder(await prepaidRows(),second.order),'-150000');
 const third=await collect(10,100_000,tomorrow);assert.equal(third.plan.balanceVnd,'0');assert.equal(third.plan.unpaidVnd,'0');
 // Short by 30.000: the next bill asks for it, and an overpayment there clears it first.
 const short=await collect(10,120_000,tomorrow);assert.equal(short.plan.unpaidVnd,'30000');
 const next=await collect(10,200_000,tomorrow);assert.equal(next.bill,'180000');assert.equal(next.plan.balanceVnd,'20000');
 // The last surplus lowers this bill, so 130.000 settles it exactly.
 const last=await collect(10,130_000,tomorrow);assert.equal(last.plan.unpaidVnd,'0');assert.equal(last.plan.balanceVnd,'0');
});
test('KH-05 surplus rules: exact money, credit orders and orders settled out of date order',()=>{
 assert.deepEqual(planDeliveryCash(350_000,350_000,0),{settledVnd:'350000',differenceVnd:'0',balanceVnd:'0',unpaidVnd:'0'});
 assert.deepEqual(planDeliveryCash(500_000,350_000,0),{settledVnd:'350000',differenceVnd:'150000',balanceVnd:'150000',unpaidVnd:'0'});
 assert.deepEqual(planDeliveryCash(500_000,350_000,150_000),{settledVnd:'350000',differenceVnd:'150000',balanceVnd:'300000',unpaidVnd:'0'});
 assert.deepEqual(planDeliveryCash(0,0,150_000,350_000),{settledVnd:'0',differenceVnd:'0',balanceVnd:'150000',unpaidVnd:'350000'});
 assert.equal(prepaidEntry({id:randomUUID(),store_id:randomUUID(),delivery_date:'2026-12-25'},'a','0','k'),null);
 const id='11111111-0000-4000-8000-000000000000',row=(direction:string,occurred_on:string,amount_vnd:number,note:string):PrepaidRow=>({account_id:'a',direction,occurred_on,amount_vnd,note});
 const rows=[row('in','2026-12-25',150_000,'other_in: Khách trả dư đơn AAAAAAAA · KH-11111111'),row('out','2026-12-26',150_000,'other_out: Dùng tiền khách trả dư cho đơn BBBBBBBB · KH-11111111'),row('in','2026-12-25',9,'other_in: Khách trả dư đơn CCCCCCCC · KH-22222222')];
 assert.equal(prepaidBalance(rows.slice(0,1),id,'2026-12-24'),'0');assert.equal(prepaidBalance(rows.slice(0,1),id,'2026-12-25'),'150000');assert.equal(prepaidBalance(rows,id,'2026-12-25'),'0','money already used later is not used again');
});

test('KH-08 kiosk cash that is already net of waste matches revenue and leaves nothing for the next order',async()=>{
 const report=async()=>await rpc('executive_finance_summary',[today,today]);
 const storeRevenue=async()=>Number((await db.query<{v:string}>(`select ((select coalesce(sum(l.net_revenue_vnd),0) from sales_lines l join sales_documents d on d.id=l.document_id where d.store_id=$1 and d.sold_on=$2)
  +(select coalesce(sum(amount_vnd),0) from order_revenue_adjustments where store_id=$1 and business_date=$2 and kind='destroyed'))::text v`,[store,today])).rows[0].v);
 const totals=async()=>({cash:await book(),total:Number((await report()).sales_revenue_vnd),store:await storeRevenue()});
 const grew=async(run:()=>Promise<void>)=>{const from=await totals();await run();const to=await totals();return {cash:to.cash-from.cash,total:to.total-from.total,store:to.store-from.store};};
 let net:Awaited<ReturnType<typeof deliver>>|undefined;
 // 95 portions at 15,000 = 1,425,000 and 21 portions wasted = 315,000.
 assert.deepEqual(await grew(async()=>{
  net=await deliver(95,1_110_000);assert.equal(kioskShortage(true,'cash',String(1_425_000-1_110_000)),'315000');
  assert.equal(await settleWasteRefund(client,await waste(net,21)),'0','the counted cash is already net, nothing more leaves the cash book');
 }),{cash:1_110_000,total:1_110_000,store:1_110_000});
 assert.deepEqual(await grew(async()=>{assert.equal(await settleWasteRefund(client,await waste(await deliver(95,1_425_000),21)),'315000');}),{cash:1_110_000,total:1_110_000,store:1_110_000},'entering the full amount first ends at the same figures');
 const balance=(await db.query<{v:string}>('select (r.amount_vnd+coalesce((select sum(amount_vnd) from debt_adjustments where receivable_id=r.id),0)-coalesce((select sum(amount_vnd) from receipt_allocations where receivable_id=r.id),0))::text v from receivables r where id=$1',[net!.receivable])).rows[0].v;
 assert.equal(balance,'0','no debt is left to carry to the next order');
});
test('KH-08 only the company kiosk uses the net-cash rule',()=>{
 assert.equal(isKioskStore([{id:'k'}],'k'),true);assert.equal(isKioskStore([{id:'k'}],'s'),false);assert.equal(isKioskStore(undefined,'k'),false);assert.equal(isKioskStore([{id:'k'}],null),false);
 assert.equal(kioskShortage(false,'cash','315000'),'0');assert.equal(kioskShortage(true,'receivable','315000'),'0');assert.equal(kioskShortage(true,'cash','0'),'0');
});
