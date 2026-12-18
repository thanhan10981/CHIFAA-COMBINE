import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {PGlite} from '@electric-sql/pglite';
import {database,asUser,identities} from './database-fixture';
import {kioskSubmitError} from '../features/operations/kiosk-submit-error';
let db:PGlite;
const ids={store:randomUUID(),destination:randomUUID(),product:randomUUID(),warehouse:randomUUID(),cash:randomUUID(),bank:randomUUID()};
type Item={id:string;version:number;document_version:number;lot_id:string;lot_version:number;status:string;balance:string;issued?:string;origin_kind?:string};
type Report={sources:Item[];inventory:Item[];sales:Item[];issues?:{status:string}[];delivery_sources?:unknown[];valuation:null};
const rpc=async(name:string,args:unknown[],user=identities.admin)=>(await asUser(db,user,()=>db.query<{result:Record<string,unknown>}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args))).rows[0].result;
const action=(kind:string,id:string,version:number|null,input:Record<string,unknown>={},key=randomUUID(),user=identities.admin,date='2026-11-18')=>rpc('kiosk_action',[kind,id,version,date,{note:'Physical check confirmed',...input},key],user);
const issueAction=(kind:string,id:string,version:number,input:Record<string,unknown>,key=randomUUID(),date='2026-11-18')=>rpc('kiosk_stock_issue',[kind,id,version,date,input,key]);
const receiveDelivery=(delivery:string,warehouse:string,lines:unknown[],key=randomUUID(),date='2026-11-18')=>rpc('receive_kiosk_order_delivery',[delivery,date,warehouse,lines,'Đã đếm thực tế tại kho ki-ốt',key]);
const report=async()=>(await rpc('kiosk_report',['2026-11-01','2026-11-30',0,0])) as unknown as Report;
async function source(){const document=randomUUID(),line=randomUUID();await db.query<Record<string,unknown>>("insert into sales_documents(id,store_id,sold_on,status) values($1,$2,'2026-11-17','posted')",[document,ids.store]);await db.query<Record<string,unknown>>('insert into sales_lines(id,document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,$3,100,80,10,10,30,0.1,2430)',[line,document,ids.product]);return {document,line};}
async function approved(){const src=await source();const value=await action('approve',src.line,1,{document_version:1});return {src,lot:String(value.lot_id)};}
before(async()=>{db=await database();for(const [id,code] of [[ids.store,'SOURCE'],[ids.destination,'KIOSK']])await db.query<Record<string,unknown>>('insert into stores(id,code,name) values($1,$2,$2)',[id,code]);await db.query('update stores set kiosk_stock_destination=true where id=$1',[ids.store]);await db.query<Record<string,unknown>>("insert into products(id,code,name,sale_unit) values($1,'K-MEAL','Meal','portion')",[ids.product]);await db.query<Record<string,unknown>>("insert into product_prices(product_id,price_vnd,effective_from,evidence) values($1,25,'2026-11-01','Verified kiosk test price')",[ids.product]);await db.query<Record<string,unknown>>("insert into warehouses(id,code,name,kind) values($1,'KIOSK','Kiosk warehouse','kiosk')",[ids.warehouse]);await db.query('update stores set kiosk_stock_warehouse_id=$2 where id=$1',[ids.store,ids.warehouse]);for(const [id,code,kind] of [[ids.cash,'CASH','cash'],[ids.bank,'BANK','bank']])await db.query<Record<string,unknown>>('insert into bank_accounts(id,code,name,kind) values($1,$2,$2,$3)',[id,code,kind]);});
after(async()=>{await db?.close();});

test('internal kiosk POS catalog and paged history RPCs return scoped data',async()=>{
 const catalog=await rpc('kiosk_internal_order_catalog',[ids.destination,'2026-11-18',0,100]) as {store:{id:string};rows:unknown[];total:string};
 assert.equal(catalog.store.id,ids.destination);assert.ok(Array.isArray(catalog.rows));
 const history=await rpc('kiosk_internal_order_history',[50,0]) as {orders:unknown[];total:string;offset:number;limit:number};
 assert.deepEqual(history.orders,[]);assert.equal(history.total,'0');assert.equal(history.offset,0);assert.equal(history.limit,50);
 await assert.rejects(()=>rpc('kiosk_internal_order_history',[50,-1]),/INVALID_FILTER/);
});

test('daily kiosk ledger treats the first received delivery as opening stock and splits later orders by saved shift',async()=>{
 const summaryDb=await database();
 try{
 const store=(await summaryDb.query<{id:string}>("select id from stores where code='DB09'")).rows[0].id;
 const warehouse=(await summaryDb.query<{id:string}>("select id from warehouses where kind='kiosk' and active order by created_at limit 1")).rows[0].id;
 const product=randomUUID(),boxProduct=randomUUID();await summaryDb.query("insert into products(id,code,name,sale_unit,published) values($1,'DAILY-LEDGER','Daily ledger item','portion',true),($2,'DAILY-BOX','Daily box item','box',true)",[product,boxProduct]);
 const receiptLots:string[]=[],deliveryItems:string[]=[];const deliveries=[
  {shift:'Ca chiều',quantity:'10',created:'2026-11-18T08:00:00Z'},
  {shift:'Ca sáng',quantity:'3',created:'2026-11-18T09:00:00Z'},
  {shift:'Giao bổ sung',quantity:'2',created:'2026-11-18T10:00:00Z'}
 ];
 for(const item of deliveries){
  const order=randomUUID(),delivery=randomUUID(),deliveryItem=randomUUID(),document=randomUUID(),line=randomUUID(),lot=randomUUID();receiptLots.push(lot);deliveryItems.push(deliveryItem);
  await summaryDb.query("insert into customer_orders(id,store_id,customer_id,delivery_date,shift,status) values($1,$2,$3,'2026-11-18',$4,'fulfilled')",[order,store,identities.a,item.shift]);
  await summaryDb.query("insert into deliveries(id,order_id,store_id,delivery_date,status) values($1,$2,$3,'2026-11-18','posted')",[delivery,order,store]);
  await summaryDb.query('insert into delivery_items(id,delivery_id,product_id,quantity) values($1,$2,$3,$4)',[deliveryItem,delivery,product,item.quantity]);
  await summaryDb.query("insert into sales_documents(id,store_id,sold_on,delivery_id,status) values($1,$2,'2026-11-18',$3,'posted')",[document,store,delivery]);
  await summaryDb.query('insert into sales_lines(id,document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,$3,$4,0,0,0,30,0,0)',[line,document,product,item.quantity]);
  await summaryDb.query("insert into kiosk_return_lots(id,source_line_id,source_line_version,source_document_version,product_id,store_id,quantity,approved_on,received_on,warehouse_id,status,note,origin_kind,delivery_item_id,created_at) values($1,$2,1,1,$3,$4,$5,'2026-11-18','2026-11-18',$6,'received','test receipt','delivery',$7,$8)",[lot,line,product,store,item.quantity,warehouse,deliveryItem,item.created]);
 }
 await summaryDb.query("insert into kiosk_stock_issues(lot_id,issue_on,quantity,note) values($1,'2026-11-18',1,'Moved from kiosk')",[receiptLots[0]]);
 const returnedDocument=randomUUID(),returnedLine=randomUUID();await summaryDb.query("insert into sales_documents(id,store_id,sold_on,status) values($1,$2,'2026-11-18','posted')",[returnedDocument,store]);await summaryDb.query("insert into sales_lines(id,document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,$3,5,0,5,0,30,0,0)",[returnedLine,returnedDocument,product]);await summaryDb.query("insert into kiosk_return_lots(source_line_id,source_line_version,source_document_version,product_id,store_id,quantity,approved_on,received_on,warehouse_id,status,note,origin_kind) values($1,1,1,$2,$3,5,'2026-11-18','2026-11-18',$4,'received','Synthetic return','return')",[returnedLine,product,store,warehouse]);
 const destroyedSupport=randomUUID();await summaryDb.query("insert into order_return_supports(id,delivery_id,returned_on,reason,status,disposition) select $1,delivery_id,'2026-11-18','Destroyed at kiosk','posted','destroyed' from delivery_items where id=$2",[destroyedSupport,deliveryItems[0]]);await summaryDb.query('insert into order_return_support_lines(support_id,delivery_item_id,quantity,support_unit_price_vnd,support_amount_vnd) values($1,$2,2,0,0)',[destroyedSupport,deliveryItems[0]]);
 const saleDocument=randomUUID(),saleLine=randomUUID();await summaryDb.query("insert into sales_documents(id,store_id,sold_on,status) values($1,$2,'2026-11-18','posted')",[saleDocument,store]);await summaryDb.query("insert into sales_lines(id,document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,$3,4,4,0,0,30,0.1,108)",[saleLine,saleDocument,product]);
 const summary=await asUser(summaryDb,identities.admin,async()=>(await summaryDb.query<{result:Record<string,unknown>}>('select public.kiosk_daily_product_summary($1::date) result',['2026-11-18'])).rows[0].result) as unknown as {rows:{product_id:string;received:string;received_morning:string;received_afternoon:string;received_unspecified_shift:string;sold:string;recorded_sold:string;revenue_vnd:string;unit_price_vnd:string}[];totals:{revenue_vnd:string;received:string|null;received_morning:string|null;received_unspecified_shift:string|null;by_unit:Record<string,{received:string;received_morning:string;received_unspecified_shift:string;returned:string;issued:string;destroyed:string;sold:string;recorded_sold:string}>}};
 const row=summary.rows.find(item=>item.product_id===product);assert.ok(row);
 assert.equal(row.received,'10.000000');assert.equal(row.received_morning,'3.000000');assert.equal(Number(row.received_afternoon),0);assert.equal(row.received_unspecified_shift,'2.000000');
 assert.equal(row.sold,'17.000000','reconciled quantity is 10 received + 3 morning + 2 unspecified + 5 returned - 1 issued - 2 destroyed');assert.equal(row.recorded_sold,'4.000000','POS quantity remains separately visible');assert.equal(row.unit_price_vnd,'30');assert.equal(row.revenue_vnd,'510','line revenue equals reconciled sold quantity multiplied by dish unit price');
 assert.equal(summary.totals.revenue_vnd,'510');assert.equal(summary.totals.received,null,'mixed sale units must not be summed into a misleading number');assert.equal(summary.totals.by_unit.portion.received,'10.000000');assert.equal(summary.totals.by_unit.portion.received_morning,'3.000000');assert.equal(summary.totals.by_unit.portion.received_unspecified_shift,'2.000000');assert.equal(summary.totals.by_unit.portion.returned,'5.000000');assert.equal(summary.totals.by_unit.portion.issued,'1.000000');assert.equal(summary.totals.by_unit.portion.destroyed,'2.000000');assert.equal(summary.totals.by_unit.portion.sold,'17.000000');assert.equal(summary.totals.by_unit.portion.recorded_sold,'4.000000');assert.equal(Number(summary.totals.by_unit.box.received),0);
 await summaryDb.query("insert into product_prices(product_id,price_vnd,effective_from,evidence) values($1,15000,'2026-11-01','Synthetic catalog price'),($2,25000,'2026-11-01','Synthetic catalog price')",[product,boxProduct]);
 const retDoc2=randomUUID(),retLine2=randomUUID(),retDoc3=randomUUID(),retLine3=randomUUID();
 await summaryDb.query("insert into sales_documents(id,store_id,sold_on,status) values($1,$2,'2026-11-18','posted'),($3,$2,'2026-11-18','posted')",[retDoc2,store,retDoc3]);
 await summaryDb.query("insert into sales_lines(id,document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,$3,3,0,3,0,15000,0,0),($4,$5,$6,2,0,2,0,25000,0,0)",[retLine2,retDoc2,product,retLine3,retDoc3,boxProduct]);
 const saleDoc19=randomUUID(),saleLine19=randomUUID();
 await summaryDb.query("insert into sales_documents(id,store_id,sold_on,status) values($1,$2,'2026-11-19','posted')",[saleDoc19,store]);
 await summaryDb.query("insert into sales_lines(id,document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,$3,1,1,0,0,15000,0,15000)",[saleLine19,saleDoc19,product]);
 await summaryDb.query("insert into kiosk_return_lots(source_line_id,source_line_version,source_document_version,product_id,store_id,quantity,approved_on,received_on,warehouse_id,status,note,origin_kind) values($1,1,1,$2,$3,2,'2026-11-18','2026-11-19',$4,'received','Return A','return'),($5,1,1,$6,$3,2,'2026-11-18','2026-11-19',$4,'received','Return B','return')",[retLine2,product,store,warehouse,retLine3,boxProduct]);
 const multiPriceSummary=await asUser(summaryDb,identities.admin,async()=>(await summaryDb.query<{result:Record<string,unknown>}>('select public.kiosk_daily_product_summary($1::date) result',['2026-11-19'])).rows[0].result) as unknown as {rows:{product_id:string;sold:string;unit_price_vnd:string|null;revenue_vnd:string|null}[];totals:{revenue_vnd:string}};
 assert.equal(multiPriceSummary.rows.find(r=>r.product_id===product)?.unit_price_vnd,'15000');
 assert.equal(multiPriceSummary.rows.find(r=>r.product_id===product)?.revenue_vnd,'30000');
 assert.equal(multiPriceSummary.rows.find(r=>r.product_id===boxProduct)?.unit_price_vnd,'25000');
 assert.equal(multiPriceSummary.rows.find(r=>r.product_id===boxProduct)?.revenue_vnd,'50000');
 assert.equal(multiPriceSummary.totals.revenue_vnd,'80000');
 }finally{await summaryDb.close();}
});

test('legacy 100/80/10/10: approval has no stock/revenue, receipt adds 10, sale consumes once and posts exact finance',async()=>{
 const {src,lot}=await approved();assert.equal((await report()).inventory.length,0);assert.equal((await db.query<Record<string,unknown>>('select id from kiosk_sales')).rows.length,0);
 const totals=(await asUser(db,identities.admin,()=>db.query('select * from public.kiosk_return_quantity_totals($1,$2)',['2026-11-17','2026-11-17']))).rows[0];assert.deepEqual(totals,{unit:'portion',quantity:'10.000000'},'sum listed return quantity before the kiosk receives the goods');
 const key=randomUUID();assert.deepEqual(await action('receive',lot,1,{warehouse_id:ids.warehouse},key),await action('receive',lot,1,{warehouse_id:ids.warehouse},key));
 await assert.rejects(()=>action('receive',lot,2,{warehouse_id:ids.warehouse}),/KIOSK_INVALID_STATUS/);
 assert.equal((await report()).inventory.find(row=>row.id===lot)?.balance,'10.000000');
 const saleInput={quantity:'4',price_vnd:'25',cash_vnd:'60',bank_vnd:'40',cash_account_id:ids.cash,bank_account_id:ids.bank,store_id:ids.destination};
 await assert.rejects(()=>action('sell',lot,2,{...saleInput,quantity:'11'}),/KIOSK_INSUFFICIENT_STOCK/);
 const saleKey=randomUUID(),sale=await action('sell',lot,2,saleInput,saleKey);assert.deepEqual(sale,await action('sell',lot,2,saleInput,saleKey));
 assert.equal(sale.revenue_vnd,'100');assert.equal(sale.unpaid_vnd,'0');assert.equal(sale.valuation,null);assert.equal((await report()).inventory.find(row=>row.id===lot)?.balance,'6.000000');
 assert.equal((await db.query<Record<string,unknown>>('select sum(net_revenue_vnd)::text amount from sales_lines l join sales_documents d on d.id=l.document_id where d.status=\'posted\'')).rows[0].amount,'2530');
 assert.equal((await db.query<Record<string,unknown>>('select sum(amount_vnd)::text amount from cash_ledger')).rows[0].amount,'100');
 assert.equal((await db.query<Record<string,unknown>>('select net_revenue_vnd from sales_lines where id=$1',[src.line])).rows[0].net_revenue_vnd,2430);
 await assert.rejects(()=>action('undo_receive',lot,3),/KIOSK_LINKED_SALE/);
 await action('undo_sale',String(sale.sale_id),1);
 assert.equal((await report()).inventory.find(row=>row.id===lot)?.balance,'10.000000');
 assert.equal((await db.query<Record<string,unknown>>("select sum(case when direction='in' then amount_vnd else -amount_vnd end)::text amount from cash_ledger")).rows[0].amount,'0');
 assert.equal((await db.query<Record<string,unknown>>('select amount_vnd+(select coalesce(sum(amount_vnd),0) from debt_adjustments where receivable_id=r.id) adjusted from receivables r')).rows[0].adjusted,'0');
 await action('undo_receive',lot,4);await action('undo_approval',lot,5);assert.ok(!(await report()).inventory.some(row=>row.id===lot));
});

test('kiosk non-sale issues reduce stock with a reason, block overselling, and can be reversed with audit history',async()=>{
 const {lot}=await approved();await action('receive',lot,1,{warehouse_id:ids.warehouse});
 const salesBefore=(await report()).sales.length;
 const issued=await issueAction('issue',lot,2,{quantity:'3',note:'Chuyển hàng dùng nội bộ'});
 assert.equal((await report()).inventory.find(row=>row.id===lot)?.balance,'7.000000');
 assert.equal((await report()).inventory.find(row=>row.id===lot)?.issued,'3.000000');
 assert.equal((await report()).sales.length,salesBefore);
 await assert.rejects(()=>issueAction('issue',lot,2,{quantity:'8',note:'Xuất vượt tồn kho'}),/KIOSK_INSUFFICIENT_STOCK/);
 const saleInput={quantity:'8',price_vnd:'25',cash_vnd:'0',bank_vnd:'0',store_id:ids.destination};
 await assert.rejects(()=>action('sell',lot,2,saleInput),/KIOSK_INSUFFICIENT_STOCK/);
 await assert.rejects(()=>action('undo_receive',lot,2),/KIOSK_LINKED_ISSUE/);
 await issueAction('reverse',String(issued.issue_id),1,{note:'Điều chỉnh phiếu xuất sai'},randomUUID(),'2026-11-19');
 assert.equal((await rpc('kiosk_report',['2026-11-01','2026-11-18',0,0]) as unknown as Report).inventory.find(row=>row.id===lot)?.balance,'7.000000');
 assert.equal((await report()).inventory.find(row=>row.id===lot)?.balance,'10.000000');
 assert.equal((await report()).issues?.[0]?.status,'reversed');
});

test('a completed order delivery to the configured kiosk is automatically counted as stock and can be sold',async()=>{
 const order=randomUUID(),delivery=randomUUID(),deliveryItem=randomUUID(),document=randomUUID(),line=randomUUID();
 await db.query("insert into customer_orders(id,store_id,customer_id,delivery_date,shift,status,order_source) values($1,$2,$3,'2026-11-17','morning','fulfilled','portal')",[order,ids.store,identities.admin]);
 await db.query("insert into deliveries(id,order_id,store_id,delivery_date,status) values($1,$2,$3,'2026-11-17','posted')",[delivery,order,ids.store]);
 await db.query('insert into delivery_items(id,delivery_id,product_id,quantity) values($1,$2,$3,94)',[deliveryItem,delivery,ids.product]);
 await db.query("insert into sales_documents(id,store_id,sold_on,delivery_id,status) values($1,$2,'2026-11-17',$3,'posted')",[document,ids.store,delivery]);
 await db.query('insert into sales_lines(id,document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,$3,94,94,0,0,30,0,2820)',[line,document,ids.product]);
 const pendingReport=await rpc('kiosk_report',['2026-11-17','2026-11-18',0,0]) as unknown as {delivery_sources:{delivery_id:string;items:{delivered:string}[]}[]};
 assert.equal(pendingReport.delivery_sources.length,1);assert.equal(pendingReport.delivery_sources[0].items[0].delivered,'94.000000');
 await db.query("update customer_orders set status='cancelled' where id=$1",[order]);
 const cancelledReport=await rpc('kiosk_report',['2026-11-17','2026-11-18',0,0]) as unknown as {delivery_sources:unknown[]};
 assert.equal(cancelledReport.delivery_sources.length,0);await assert.rejects(()=>receiveDelivery(delivery,ids.warehouse,[{delivery_item_id:deliveryItem,quantity:'7'}]),/ORDER_DELIVERY_REQUIRED/);
 await db.query("update customer_orders set status='fulfilled' where id=$1",[order]);
 const reportAfter=await rpc('kiosk_report',['2026-11-17','2026-11-18',0,0]) as unknown as Report;
 const lot=String(reportAfter.inventory.find(row=>row.origin_kind==='delivery')?.id??'');assert.ok(lot);
 assert.equal(reportAfter.inventory.find(row=>row.id===lot)?.balance,'94.000000');
 assert.equal(reportAfter.delivery_sources?.length,0);
 await assert.rejects(()=>receiveDelivery(delivery,ids.warehouse,[{delivery_item_id:deliveryItem,quantity:'7'}]),/KIOSK_DELIVERY_ALREADY_RECEIVED/);
 await db.query('update sales_lines set price_vnd=31 where id=$1',[line]);
 assert.equal((await report()).inventory.find(row=>row.id===lot)?.balance,'94.000000');
 const issue=await issueAction('issue',lot,1,{quantity:'1',note:'Điều chuyển thử nghiệm'});
 assert.equal((await report()).inventory.find(row=>row.id===lot)?.issued,'1.000000');
 await issueAction('reverse',String(issue.issue_id),1,{note:'Hoàn tác điều chuyển thử nghiệm'},randomUUID(),'2026-11-19');
 const policy=randomUUID();await db.query("insert into store_discount_policies(id,store_id,effective_from,common_rate,enabled,note,evidence) values($1,$2,'2026-11-19',0.15,true,'Kiosk test discount','Verified kiosk test discount')",[policy,ids.destination]);await db.query('insert into store_discount_policy_items(policy_id,product_id,eligible) values($1,$2,true)',[policy,ids.product]);
 const sold=await action('sell',lot,1,{quantity:'2',cash_vnd:'0',bank_vnd:'0',store_id:ids.destination},randomUUID(),identities.admin,'2026-11-19');
 assert.equal(sold.revenue_vnd,'43');assert.equal(sold.discount_rate,'0.150000');
 assert.equal((await report()).inventory.find(row=>row.id===lot)?.balance,'92.000000');
 await assert.rejects(()=>action('undo_receive',lot,2),/KIOSK_LINKED_SALE/);
 await action('undo_sale',String(sold.sale_id),1,{},randomUUID(),identities.admin,'2026-11-19');
 await action('undo_receive',lot,3,{},randomUUID(),identities.admin,'2026-11-19');
 assert.equal((await report()).inventory.some(row=>row.id===lot),false);
});

test('kiosk rejects stale/null versions, other-source destination, invalid money and over-collection atomically',async()=>{
 const {lot}=await approved();await action('receive',lot,1,{warehouse_id:ids.warehouse});
 const input={quantity:'2',price_vnd:'25',cash_vnd:'0',bank_vnd:'0',store_id:ids.destination};
 await assert.rejects(()=>action('sell',lot,null,input),/INVALID_KIOSK_REQUEST/);
 await assert.rejects(()=>action('sell',lot,1,input),/VERSION_CONFLICT/);
 await assert.rejects(()=>action('sell',lot,2,{...input,store_id:ids.store}),/KIOSK_DESTINATION_REQUIRED/);
 await assert.rejects(()=>action('sell',lot,2,{...input,quantity:'invalid'}),/INVALID_KIOSK_SALE/);
 await assert.rejects(()=>action('sell',lot,2,{...input,cash_vnd:'51'}),/KIOSK_OVERPAYMENT/);
 const result=await action('sell',lot,2,input);assert.equal(result.unpaid_vnd,'50');
 const receiptKey=randomUUID(),debt=(await db.query<{id:string}>('select id from receivables where sales_document_id=(select sales_document_id from kiosk_sales where id=$1)',[result.sale_id])).rows[0].id;
 await rpc('post_payment',[ids.destination,ids.cash,'2026-11-18',10,[{receivable_id:debt,amount_vnd:10}],'Later debt payment',receiptKey]);
 await assert.rejects(()=>action('undo_sale',String(result.sale_id),1),/KIOSK_LINKED_PAYMENT/);
});

test('a failure while posting kiosk cash rolls back the sale, debt, stock use and idempotency entry',async()=>{
 const {lot}=await approved();await action('receive',lot,1,{warehouse_id:ids.warehouse});
 const before=(await db.query<{count:number}>('select count(*)::int count from kiosk_sales')).rows[0].count;
 await db.exec("create function private.test_reject_cash() returns trigger language plpgsql as $$begin raise exception 'FIXTURE_CASH_FAILURE';end $$; create trigger test_reject_cash before insert on cash_ledger for each row execute function private.test_reject_cash()");
 const key=randomUUID(),input={quantity:'1',price_vnd:'25',cash_vnd:'25',bank_vnd:'0',cash_account_id:ids.cash,store_id:ids.destination};
 await assert.rejects(()=>action('sell',lot,2,input,key),/FIXTURE_CASH_FAILURE/);
 assert.equal((await db.query<{count:number}>('select count(*)::int count from kiosk_sales')).rows[0].count,before);
 assert.equal((await db.query<{count:number}>('select count(*)::int count from idempotency_keys where key=$1',[key])).rows[0].count,0);
 assert.equal((await report()).inventory.find(row=>row.id===lot)?.balance,'10.000000');
 await db.exec('drop trigger test_reject_cash on cash_ledger;drop function private.test_reject_cash()');
 await action('sell',lot,2,input,key);assert.equal((await report()).inventory.find(row=>row.id===lot)?.balance,'9.000000');
});

test('kiosk read/write scope, closed periods and source changes remain enforced by PostgreSQL',async()=>{
 const {src,lot}=await approved();for(const permissionModule of ['kiosk','stores','products'])await db.query<Record<string,unknown>>("insert into user_permissions values($1,$2,'view',true)",[identities.accountant,permissionModule]);
 assert.ok((await rpc('kiosk_report',['2026-11-01','2026-11-30',0,0],identities.accountant)).sources);
 await assert.rejects(()=>action('receive',lot,1,{warehouse_id:ids.warehouse},randomUUID(),identities.accountant),/FORBIDDEN/);
 await rpc('set_accounting_period',['2026-11-01','2026-11-30',true,'Owner closed period',randomUUID()]);
 await assert.rejects(()=>action('receive',lot,1,{warehouse_id:ids.warehouse}),/PERIOD_CLOSED/);
 await rpc('set_accounting_period',['2026-11-01','2026-11-30',false,'Owner reopens period',randomUUID()]);
 await db.query<Record<string,unknown>>('update sales_lines set returned=9 where id=$1',[src.line]);
 await assert.rejects(()=>action('receive',lot,1,{warehouse_id:ids.warehouse}),/KIOSK_SOURCE_CHANGED/);
 await assert.rejects(()=>report(),/KIOSK_SOURCE_CHANGED/);
});

test('kiosk POS approval issues only source lots once, rolls back shortages, restores cancellation and bypasses production at delivery',async()=>{
 const wh=randomUUID();
 await db.query("insert into warehouses(id,code,name,kind) values($1,'POS-SOURCE','POS source','kiosk')",[wh]);
 await db.query("update stores set address='Test address',contact='0900000000' where id=$1",[ids.destination]);
 await db.query("update products set published=true where id=$1",[ids.product]);
 const day=(await db.query<{day:string}>("select (now() at time zone 'Asia/Ho_Chi_Minh')::date::text as day")).rows[0].day;
 for(let i=0;i<2;i++){const {lot}=await approved();await action('receive',lot,1,{warehouse_id:wh});}
 const submit=async(q:number)=>String((await rpc('kiosk_submit_internal_order',[ids.destination,day,'AM',[{product_id:ids.product,quantity:String(q),price_vnd:'25',toppings:[]}],'',randomUUID(),wh])).order_id);
 const state=async(id:string)=>(await db.query<{version:number;status:string;plan_id:string|null}>('select version,status,plan_id from customer_orders where id=$1',[id])).rows[0];
 const issued=async()=>(await db.query<{q:number}>("select coalesce(sum(i.quantity),0)::int q from kiosk_stock_issues i join kiosk_return_lots l on l.id=i.lot_id where l.warehouse_id=$1 and i.status='posted'",[wh])).rows[0].q;
 const review=async(id:string,approve=true)=>[id,(await state(id)).version,ids.destination,approve,true,'Test review',randomUUID()];
 const short=await submit(21);
 await assert.rejects(rpc('review_order_with_credit',await review(short)),/KIOSK_INSUFFICIENT_STOCK/);
 assert.equal((await state(short)).status,'submitted');assert.equal(await issued(),0);
 await rpc('review_order_with_credit',await review(short,false));assert.equal(await issued(),0);
 const first=await submit(12),args=await review(first);
 await assert.rejects(rpc('review_order_with_credit',args,identities.a),/FORBIDDEN/);
 assert.equal((await rpc('review_order_with_credit',args)).kiosk_issued,true);
 await rpc('review_order_with_credit',args);
 assert.equal(await issued(),12);assert.equal((await state(first)).plan_id,null);
 assert.equal((await state(first)).status,'approved');
 const issue=(await db.query<{id:string;version:number}>('select id,version from kiosk_stock_issues where customer_order_id=$1',[first])).rows[0];
 await assert.rejects(issueAction('reverse',issue.id,issue.version,{note:'Manual reversal'},randomUUID(),day),/KIOSK_CANCEL_ORDER_REQUIRED/);
 await rpc('cancel_approved_order',[first,(await state(first)).version,'Cancelled order',randomUUID()]);
 assert.equal(await issued(),0);
 await db.query('update stores set kiosk_stock_destination=true,kiosk_stock_warehouse_id=$2 where id=$1',[ids.destination,wh]);
 const next=await submit(14);await rpc('review_order_with_credit',await review(next));
 const detail=await rpc('order_delivery_detail',[next]);assert.equal(detail.kiosk_order,true);assert.equal(detail.kiosk_source_name,'POS source');
 assert.equal(Number((detail.items as {available_quantity:string}[])[0].available_quantity),14);
 const balance=async()=>Number((await db.query<{q:string}>('select private.finished_goods_balance($1,$2) q',[ids.product,day])).rows[0].q);
 const beforeDelivery=await balance();
 const summary=await rpc('order_customer_summary',[day]);
 assert.ok((summary.orders as {id:string;kiosk_issued:boolean}[]).some(o=>o.id===next&&o.kiosk_issued));
 assert.equal((await db.query('select id from private.production_orders where id=$1',[next])).rows.length,0);
 await rpc('fulfill_order_delivery_settle',[next,(await state(next)).version,'receivable',null,0,randomUUID()]);
 assert.equal((await state(next)).status,'fulfilled');assert.equal(await issued(),14);assert.equal(await balance(),beforeDelivery);
 assert.equal((await db.query('select id from kiosk_return_lots where warehouse_id=$1',[wh])).rows.length,2,'delivery must not replenish the source');
});

test('legacy kiosk tabs can submit only with an unambiguous warehouse and safely retry',async()=>{
 const day=(await db.query<{d:string}>("select (now() at time zone 'Asia/Ho_Chi_Minh')::date::text as d")).rows[0].d;
 await db.query("update stores set address='Test address',contact='0900000000' where id=$1",[ids.destination]);
 await db.query("update products set published=true where id=$1",[ids.product]);
 const args=[ids.destination,day,'AM',[{product_id:ids.product,quantity:'1',price_vnd:'25',toppings:[]}],'',randomUUID()];
 const submit=(params:unknown[])=>rpc('kiosk_submit_internal_order',params);
 await assert.rejects(rpc('kiosk_submit_internal_order',args,identities.a),/FORBIDDEN/);
 await assert.rejects(submit(args),/KIOSK_SOURCE_REQUIRED/);
 await assert.rejects(submit([...args,randomUUID()]),/KIOSK_SOURCE_REQUIRED/);
 const disabled=await db.query<{id:string}>("update warehouses set active=false where kind='kiosk' and active and id<>$1 returning id",[ids.warehouse]);
 try{
  const result=await submit(args);
  assert.equal(result.status,'submitted');
  const row=await db.query('select order_source,kiosk_source_warehouse_id,plan_id from customer_orders where id=$1',[result.order_id]);
  assert.deepEqual(row.rows,[{order_source:'kiosk_internal',kiosk_source_warehouse_id:ids.warehouse,plan_id:null}]);
  assert.equal((await db.query('select id from kiosk_stock_issues where customer_order_id=$1',[result.order_id])).rows.length,0);
  await db.query('update warehouses set active=true where id=$1',[disabled.rows[0].id]);
  assert.deepEqual(await submit(args),result);
  await assert.rejects(submit([...args,ids.warehouse]),/IDEMPOTENCY_CONFLICT/);
 }finally{
  for(const row of disabled.rows)await db.query('update warehouses set active=true where id=$1',[row.id]);
 }
});

test('rejected orders unlock the cart while uncertain network retries keep the original request',()=>{
 assert.match(kioskSubmitError({code:'PGRST202'}).message,/PGRST202/);
 assert.equal(kioskSubmitError({code:'P0001',message:'RATE_LIMIT'}).retrySame,false);
 assert.match(kioskSubmitError({code:'P0001',message:'INVALID_ORDER_ITEMS'}).message,/giỏ hàng/);
 assert.equal(kioskSubmitError({code:'',message:'Failed to fetch'}).retrySame,true);
 assert.doesNotMatch(kioskSubmitError({code:'23505',message:'private data'}).message,/private data/);
});
