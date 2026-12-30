import test,{before,after} from 'node:test';import assert from 'node:assert/strict';import {createHmac,randomUUID} from 'node:crypto';import type {PGlite} from '@electric-sql/pglite';
import {database,asUser,identities} from './database-fixture';

type Json=Record<string,any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let db:PGlite,bank='',product='',store='',shop='',water='',today='',tomorrow='';
const secret='khoa-bi-mat-thu-nghiem-0001';
const rpc=async(name:string,args:unknown[],user=identities.admin)=>(await asUser(db,user,()=>db.query<{r:Json}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args))).rows[0].r;
const one=async<T=string>(sql:string,args:unknown[]=[])=>(await db.query<{v:T}>(sql,args)).rows[0]?.v;
async function post(body:string,options:{secret?:string;at?:number}={}){
 const at=String(options.at??Math.floor(Date.now()/1000)),sign='sha256='+createHmac('sha256',options.secret??secret).update(at+'.'+body).digest('hex');
 await db.exec('begin;set local role anon;');
 try{const out=(await db.query<{r:Json}>('select public.bank_transfer_receive($1,$2,$3) r',[body,at,sign])).rows[0].r;await db.exec('commit');return out;}catch(error){await db.exec('rollback');throw error;}
}
const stamp=(date=today)=>'10:30:00 '+date.split('-').reverse().join('/');
const notice=(amount:number,description:string,code=randomUUID(),date=today)=>JSON.stringify({amount,description,transfer_date:stamp(date),transaction_code:code,account_number:'000012345678',bank_name:'ACB',type:'income'});
async function pay(amount:number,description:string,code=randomUUID()){await post(notice(amount,description,code));return (await db.query<Json>('select * from bank_transfers where external_id=$1',[code])).rows[0];}
const memo=(order:string)=>'THANH TOAN DON HANG '+order.slice(0,8).toUpperCase();
const order=async(quantity:number,date=today)=>(await rpc('submit_order',[store,date,'AM',[{product_id:product,quantity}],'Đơn thử',randomUUID()],identities.a)).order_id as string;
const approve=(id:string)=>rpc('review_order',[id,1,true,'',randomUUID()]);
const deliver=async(id:string)=>rpc('fulfill_order_delivery_settle',[id,await one('select version v from customer_orders where id=$1',[id]),'receivable',null,0,randomUUID()]);
const balance=async()=>Number(await one("select coalesce(sum(case direction when 'in' then amount_vnd else -amount_vnd end),0)::text v from cash_ledger where effective and account_id=$1",[bank]));
const owed=async()=>Number(await one("select coalesce(sum(r.amount_vnd-coalesce((select sum(a.amount_vnd) from receipt_allocations a where a.receivable_id=r.id),0)),0)::text v from receivables r where store_id=$1 and active",[store]));
const sell=async()=>rpc('kiosk_shop_action',[shop,'sale',today,{lines:[{item_id:water,quantity:'2'}],method:'bank'},randomUUID()]);

before(async()=>{
 db=await database();const unit=randomUUID(),rice=randomUUID(),warehouse=randomUUID();product=randomUUID();store=randomUUID();
 [today,tomorrow]=(await db.query<{a:string;b:string}>("select d::text a,(d+1)::text b from(select (now() at time zone 'Asia/Ho_Chi_Minh')::date d) x")).rows.flatMap(row=>[row.a,row.b]);
 await db.query("insert into material_units(id,code,name,dimension) values($1,'g','g','mass')",[unit]);
 await db.query("insert into materials(id,code,name,usage_unit_id,purchase_unit_id) values($1,'RICE','Rice',$2,$2)",[rice,unit]);
 await db.query("insert into warehouses(id,code,name,kind) values($1,'ING','Ingredients','ingredient')",[warehouse]);
 await db.query("insert into products(id,code,name,sale_unit,published) values($1,'P','Product','portion',true)",[product]);
 await db.query("insert into stores(id,code,name) values($1,'S','Điểm thử')",[store]);await db.query('insert into store_users(store_id,user_id) values($1,$2)',[store,identities.a]);
 await db.query("insert into store_product_prices(store_id,product_id,price_vnd,effective_from) values($1,$2,15000,'2020-01-01')",[store,product]);
 const recipe=await rpc('save_recipe',[{code:'R',name:'Recipe',kind:'product',effective_from:'2020-01-01',output_quantity:1,output_unit_id:unit},[{material_id:rice,quantity:1,unit_id:unit}],randomUUID()]);
 await rpc('publish_recipe',[recipe.version_id,1,product,1,randomUUID()]);
 for(const date of [today,tomorrow]){const batch=await one("insert into production_batches(warehouse_id,produced_on,delivery_date,status) values($1,$2,$3,'posted') returning id v",[warehouse,today,date]);
  await db.query('insert into production_batch_lines(batch_id,product_id,recipe_version_id,main_quantity,extra_quantity,rejected_quantity) values($1,$2,$3,1000,0,0)',[batch,product,recipe.version_id]);}
 bank=await one("insert into bank_accounts(code,name,kind,bank_bin,account_number,account_holder) values('NH','ACB','bank','970416','000012345678','HO KINH DOANH THU') returning id v");
 shop=await one("select id v from stores where code='DB09'");
 await rpc('kiosk_shop_action',[shop,'item_save',today,{kind:'goods',name:'Nước suối',group:'Nước',unit:'Chai',price:'7000',min_stock:'0'},randomUUID()]);
 water=(await rpc('kiosk_shop_day',[shop,today])).items[0].id;
 await rpc('kiosk_shop_action',[shop,'buy',today,{supplier:'Đại lý',fund:'cash',lines:[{item_id:water,quantity:'50',amount:'100000'}]},randomUUID()]);
 await rpc('bank_feed_save',[{provider:'mona',secret,account_id:bank,enabled:true}]);
});
after(()=>db.close());

test('only a fresh, correctly signed notice is read, and the setup never gives the key back',async()=>{
 const body=notice(1000,'x');
 await assert.rejects(post(body,{secret:'sai-khoa-bi-mat-0001'}),/BAD_SIGNATURE/);
 await assert.rejects(post(body,{at:Math.floor(Date.now()/1000)-900}),/BAD_SIGNATURE/);
 assert.equal(await one('select count(*)::int v from bank_transfers'),0);
 for(const length of [16,64,65,140]){const key='k'.repeat(length);assert.equal(await one('select private.bank_hmac($1,$2) v',['đơn hàng.{}',key]),createHmac('sha256',key).update('đơn hàng.{}').digest('hex'));}
 const seen=await rpc('bank_transfer_workspace',[today,today]);assert.equal(seen.has_secret,true);assert.ok(!JSON.stringify(seen).includes(secret));
 await assert.rejects(rpc('bank_feed_save',[{provider:'mona',secret,account_id:bank,enabled:false}],identities.accountant),/FORBIDDEN/);
 await assert.rejects(rpc('bank_transfer_workspace',[today,today],identities.a),/FORBIDDEN/);
 await assert.rejects(asUser(db,identities.admin,()=>db.query('select * from bank_transfers')),/permission denied/);
 await db.exec('begin;set local role anon;');await assert.rejects(db.query('select public.bank_transfer_workspace($1,$1)',[today]),/permission denied/);await db.exec('rollback');
 assert.deepEqual(await post(JSON.stringify({type:'outcome',amount:5})),{success:true});assert.equal(await one('select count(*)::int v from bank_transfers'),0);
});

test('money before delivery approves the order once and leaves goods and revenue alone',async()=>{
 const id=await order(4),before=await balance(),code=randomUUID(),row=await pay(60000,'MBVCB.123.'+memo(id)+'.CT tu 0123',code);
 assert.equal(row.status,'booked');assert.equal(row.automatic,true);assert.match(row.target_label,/Điểm thử/);
 assert.equal(await one('select status v from customer_orders where id=$1',[id]),'scheduled','approval plans the order as a tap would');
 assert.equal(await balance()-before,60000);assert.equal(await one('select count(*)::int v from deliveries where order_id=$1',[id]),0);
 await post(notice(60000,memo(id),code));assert.equal(await balance()-before,60000,'a repeated notice changes nothing');
 const line=await one("select note v from cash_ledger where account_id=$1 order by created_at desc limit 1",[bank]);
 assert.ok(line.includes(`Khách trả dư đơn ${id.slice(0,8).toUpperCase()} · `)&&line.endsWith('KH-'+store.slice(0,8)),'the delivery screen finds this money');
 // Paying the same order again asks for a person.
 assert.equal((await pay(60000,memo(id))).reason,'ORDER_ALREADY_PAID');assert.equal(await balance()-before,60000);
});

test('a delivered order is settled exactly; anything else waits',async()=>{
 const first=await order(2),second=await order(3);await approve(first);await approve(second);await deliver(first);await deliver(second);assert.equal(await owed(),75000);
 const own=await pay(45000,memo(second).replaceAll(' ',''));assert.equal(own.status,'booked');assert.equal(await owed(),30000);
 assert.equal(await one('select sum(a.amount_vnd)::int v from receipt_allocations a join receivables r on r.id=a.receivable_id join sales_documents s on s.id=r.sales_document_id join deliveries d on d.id=s.delivery_id where d.order_id=$1',[second]),45000,'paid to the order named');
 const short=await pay(20000,memo(first));assert.equal(short.status,'review');assert.equal(short.reason,'AMOUNT_DIFFERS');assert.equal(await owed(),30000);
 await assert.rejects(rpc('bank_transfer_book',[short.id,''],identities.a),/FORBIDDEN/);
 await rpc('bank_transfer_book',[short.id,'']);assert.equal(await owed(),10000);
 await assert.rejects(rpc('bank_transfer_book',[short.id,'']),/VERSION_CONFLICT/);
 const over=await pay(99000,memo(first));await assert.rejects(rpc('bank_transfer_book',[over.id,'']),/NOTHING_OWED/);
 await rpc('bank_transfer_dismiss',[over.id,'Hoàn lại khách']);assert.equal(await owed(),10000);
 const unknown=await pay(10000,'chuyen tien com nam');assert.equal(unknown.reason,'NO_MATCH');await assert.rejects(rpc('bank_transfer_book',[unknown.id,'']),/NO_MATCH/);
 await rpc('bank_transfer_book',[unknown.id,first.slice(0,8)]);assert.equal(await owed(),0);
});

test('rejected orders and overdue deliveries wait',async()=>{
 const id=await order(1);await rpc('review_order',[id,1,false,'Hết hàng',randomUUID()]);assert.equal((await pay(15000,memo(id))).reason,'ORDER_CLOSED');
 const late=await order(1);await db.query("update customer_orders set delivery_date=$2::date-3 where id=$1",[late,today]);
 assert.equal((await pay(15000,memo(late))).reason,'DELIVERY_OVERDUE');assert.equal(await one('select status v from customer_orders where id=$1',[late]),'submitted','a refused booking undoes the approval too');
});

test('a kiosk bill is paid by itself; a wrong amount or a cancelled bill waits',async()=>{
 const bill=await sell(),before=await balance(),row=await pay(14000,'KIOT '+bill.no.replace('-',' '));
 assert.equal(row.status,'booked');assert.equal(row.target_label,bill.no);assert.equal(await balance(),before,'kiosk money stays in the kiosk fund');
 const paid=(await rpc('kiosk_shop_day',[shop,today])).sales.find((sale:Json)=>sale.id===bill.id);assert.equal(paid.status,'paid');assert.equal(paid.paid,'14000');
 const other=await sell();assert.equal((await pay(10000,'KIOT '+other.no)).reason,'AMOUNT_DIFFERS');
 await rpc('kiosk_shop_action',[shop,'sale_cancel',today,{id:other.id},randomUUID()]);assert.equal((await pay(14000,'KIOT '+other.no)).reason,'NO_MATCH');
});

test('the kiosk can be paid through its own MoMo code, which is never called automatic',async()=>{
 assert.equal((await rpc('kiosk_shop_day',[shop,today])).bank.auto,true);
 await assert.rejects(rpc('kiosk_receiving_save',[shop,{bin:'971025',number:'PMC1234567890',holder:'COM NAM THU'}],identities.accountant),/FORBIDDEN/);
 await rpc('kiosk_receiving_save',[shop,{bin:'971025',number:'PMC1234567890',holder:'COM NAM THU'}]);
 assert.deepEqual((await rpc('kiosk_shop_day',[shop,today])).bank,{bin:'971025',number:'PMC1234567890',holder:'COM NAM THU',auto:false});
 await rpc('kiosk_receiving_save',[shop,{number:''}]);assert.equal((await rpc('kiosk_shop_day',[shop,today])).bank.number,'000012345678');
});

test('SePay notices are read the same way, and switching off stops everything',async()=>{
 await assert.rejects(rpc('bank_feed_save',[{provider:'sepay',account_id:bank,enabled:true}]),/SECRET_REQUIRED/);
 await rpc('bank_feed_save',[{provider:'sepay',secret,account_id:bank,enabled:true}]);
 const bill=await sell(),body=JSON.stringify({id:92704,gateway:'ACB',transactionDate:today+' 09:00:00',accountNumber:'000012345678',subAccount:null,code:null,transferType:'in',transferAmount:14000,content:'KIOT '+bill.no,referenceCode:'FT1'});
 await post(body);assert.equal(await one('select status v from bank_transfers where external_id=$1',['92704']),'booked');
 await rpc('bank_feed_save',[{provider:'sepay',account_id:bank,enabled:false}]);await assert.rejects(post(body.replace('92704','92705')),/BAD_SIGNATURE/);
});
