import test,{before,after} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import type {PGlite} from '@electric-sql/pglite';
import {database,asUser,identities} from './database-fixture';
import {planWasteRefund} from '../features/orders/waste-refund';
import {isOwnStore} from '../features/orders/kiosk-settlement';
import {dayAfter} from '../features/orders/next-order-credit';
import {storeKind,withStoreKind} from '../lib/store-kind';

type Result=Record<string,any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let db:PGlite,cash='',product='',today='',kiosk='';
const one=async(sql:string,args:unknown[]=[])=>(await db.query<Result>(sql,args)).rows[0];
const rpc=async(name:string,args:unknown[],user=identities.admin)=>(await asUser(db,user,()=>db.query<{result:Result}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args))).rows[0].result;
async function newStore(name:string,rate='0.15'){
 const id=randomUUID();await db.query('insert into stores(id,code,name) values($1,$2,$3)',[id,'S'+id.slice(0,6),name]);await db.query('insert into store_users(store_id,user_id) values($1,$2)',[id,identities.a]);
 await db.query("insert into store_product_prices(store_id,product_id,price_vnd,effective_from) values($1,$2,15000,'2020-01-01')",[id,product]);
 const policy=randomUUID();await db.query("insert into store_discount_policies(id,store_id,effective_from,common_rate,enabled,note,evidence) values($1,$2,'2020-01-01',$3,true,'','Synthetic')",[policy,id,rate]);
 await db.query('insert into store_discount_policy_items(policy_id,product_id,eligible) values($1,$2,true)',[policy,product]);return id;
}
async function deliver(store:string,quantity:number,paid:number,date=today){
 const order=(await rpc('submit_order',[store,date,'AM',[{product_id:product,quantity}],'Synthetic own store',randomUUID()],identities.a)).order_id;
 await rpc('review_order',[order,1,true,'',randomUUID()]);
 const version=(await one('select version from customer_orders where id=$1',[order])).version;
 const done=await rpc('fulfill_order_delivery_settle',[order,version,paid?'cash':'receivable',paid?cash:null,paid,randomUUID()]);
 return {order,done,line:(await one('select id from delivery_items where delivery_id=$1',[done.delivery_id])).id as string};
}
const event=(item:Awaited<ReturnType<typeof deliver>>,disposition:string,quantity:string,price='1',key=randomUUID())=>rpc('record_order_return_event_for_store',[item.done.delivery_id,today,disposition,disposition==='returned'?kiosk:null,[{delivery_item_id:item.line,quantity,pricing_mode:'unit_price',unit_price_vnd:price}],'Synthetic goods back',key]);
const owed=async(item:Awaited<ReturnType<typeof deliver>>)=>(await one('select (r.amount_vnd+coalesce((select sum(amount_vnd) from debt_adjustments where receivable_id=r.id),0)-coalesce((select sum(amount_vnd) from receipt_allocations where receivable_id=r.id),0))::text v from receivables r where id=$1',[item.done.receivable_id])).v;
const report=async()=>Number((await rpc('executive_finance_summary',[today,today])).sales_revenue_vnd);
before(async()=>{
 db=await database();const unit=randomUUID(),rice=randomUUID(),warehouse=randomUUID();product=randomUUID();
 today=(await one("select (now() at time zone 'Asia/Ho_Chi_Minh')::date::text d")).d;kiosk=(await one("select id from stores where code='DB09'")).id;
 await db.query("insert into material_units(id,code,name,dimension) values($1,'g','g','mass')",[unit]);
 await db.query("insert into materials(id,code,name,usage_unit_id,purchase_unit_id) values($1,'RICE','Rice',$2,$2)",[rice,unit]);
 await db.query("insert into warehouses(id,code,name,kind) values($1,'ING','Ingredients','ingredient')",[warehouse]);
 await db.query("insert into products(id,code,name,sale_unit,published) values($1,'P','Product','portion',true)",[product]);
 const recipe=await rpc('save_recipe',[{code:'R',name:'Recipe',kind:'product',effective_from:'2020-01-01',output_quantity:1,output_unit_id:unit},[{material_id:rice,quantity:1,unit_id:unit}],randomUUID()]);
 await rpc('publish_recipe',[recipe.version_id,1,product,1,randomUUID()]);
 for(const date of [today,dayAfter(today)]){const batch=(await one("insert into production_batches(warehouse_id,produced_on,delivery_date,status) values($1,$2,$3,'posted') returning id",[warehouse,today,date])).id;
 await db.query('insert into production_batch_lines(batch_id,product_id,recipe_version_id,main_quantity,extra_quantity,rejected_quantity) values($1,$2,$3,1000,0,0)',[batch,product,recipe.version_id]);}
 cash=(await one("insert into bank_accounts(code,name,kind) values('CASH','Synthetic cash','cash') returning id")).id;
});after(async()=>{await db?.close();});

const names:[string,string][]=[['NB · Điểm A','NB'],['nb- Điểm A','NB'],['CTV: Điểm A','CTV'],['  CTV Điểm A','CTV'],['NB','NB'],['Điểm A NB','partner'],['NBA Điểm A','partner'],['CTVX','partner'],['Điểm nội bộ','partner'],['','partner']];
test('KH-04 the mark at the start of the name is read the same way by the app and the database',async()=>{
 for(const [name,kind] of names){assert.equal(storeKind(name),kind,name);
  if(name){const id=(await one('insert into stores(code,name) values($1,$2) returning id',['N'+randomUUID().slice(0,8),name])).id;assert.equal((await one('select private.marked_store($1) v',[id])).v,kind!=='partner',name);}}
 assert.equal(withStoreKind('Điểm A','NB'),'NB · Điểm A');assert.equal(withStoreKind('nb- Điểm A','CTV'),'CTV · Điểm A');assert.equal(withStoreKind('CTV · Điểm A','partner'),'Điểm A');
 assert.equal(isOwnStore([{id:'k'}],'k','Điểm A'),true);assert.equal(isOwnStore([],'s','NB · Điểm A'),true);assert.equal(isOwnStore([],'s','Điểm A'),false);assert.equal(isOwnStore([],null,'NB · A'),false);
});
test('KH-04 a marked store gets no discount even when a policy is switched on',async()=>{
 for(const [name,revenue] of [['Khách A','1020000'],['NB · A','1200000'],['CTV · A','1200000']] as const){
  const item=await deliver(await newStore(name),80,0);
  assert.equal(item.done.revenue_vnd,revenue,name);
 }
});
test('KH-04 KH-05 goods back from an internal or collaborator store leave their own bill, never the next one',async()=>{
 for(const name of ['NB · B','CTV · B'])for(const disposition of ['returned','destroyed']){
  const store=await newStore(name),from=await report(),item=await deliver(store,10,150_000);
  assert.equal(await report(),from+150_000);
  const key=randomUUID(),saved=await event(item,disposition,'3','1',key);
  assert.equal(saved.total_support_vnd,'45000','the billed price counts, not a typed one');assert.equal(saved.credit_next_order,false);
  assert.deepEqual(await event(item,disposition,'3','1',key),saved,'sending again records nothing new');
  assert.equal(await report(),from+105_000,'only goods sold stay as revenue');assert.equal(await owed(item),'-45000');
  assert.deepEqual(planWasteRefund('45000','150000',[{amount_vnd:'-45000'}],[{amount_vnd:'150000',receipt:{account_id:cash,received_on:today,status:'posted'}}]),{accountId:cash,amountVnd:'45000'});
  const row=(await rpc('order_customer_summary',[today])).orders.find((order:Result)=>order.id===item.order);
  assert.equal(row.old_deduction_vnd,'0');assert.equal(row.order_total_vnd,'105000');assert.equal(row.own_return_vnd,disposition==='returned'?'45000':'0');
  const next=await deliver(store,10,0,dayAfter(today));
  assert.equal(next.done.old_deduction_vnd,'0');assert.equal(await owed(next),'150000','the next order is billed in full');
 }
});
test('KH-04 cash that is already net leaves no debt after goods come back',async()=>{
 const item=await deliver(await newStore('NB · C'),10,105_000);await event(item,'returned','3');assert.equal(await owed(item),'0');
});
test('KH-04 the next-order credit is refused for own stores and kept for partner stores',async()=>{
 const own=await deliver(await newStore('NB · D'),10,0);await assert.rejects(event(own,'destroyed_credit','1'),/OWN_STORE_NO_NEXT_ORDER_CREDIT/);
 for(const disposition of ['returned','destroyed_credit']){
  const store=await newStore('Khách D','0'),item=await deliver(store,10,150_000),saved=await event(item,disposition,'3','15000');
  assert.equal(saved.credit_next_order,true);assert.equal(await owed(item),'0');
  const next=await deliver(store,10,0,dayAfter(today));assert.equal(next.done.old_deduction_vnd,'45000');
 }
});
