import test from 'node:test';
import assert from 'node:assert/strict';
import {database,asUser,identities} from './database-fixture';

test('store performance report reads posted sales, keeps missing recipe cost unknown, and ranks active stores',async()=>{
 const db=await database();try{
  const store=String((await db.query<{id:string}>("insert into stores(code,name) values('OPS-PERF','Operations performance fixture') returning id")).rows[0].id);
  const product=String((await db.query<{id:string}>("insert into products(code,name,sale_unit,published) values('OPS-PERF-P','Performance fixture','pháº§n',true) returning id")).rows[0].id);
  const document=String((await db.query<{id:string}>("insert into sales_documents(store_id,sold_on,status) values($1,'2026-11-19','posted') returning id",[store])).rows[0].id);
  await db.query("insert into sales_lines(document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,2,2,0,0,15000,0,30000)",[document,product]);
  const report=(await asUser(db,identities.admin,()=>db.query<{result:{rows:Array<Record<string,unknown>>;totals:Record<string,unknown>}}>("select operations_store_performance('2026-11-19') result"))).rows[0].result;
  const row=report.rows.find(item=>item.store_id===store);
  assert.ok(row);
  assert.equal(row.net_revenue_today_vnd,'30000');
  assert.equal(row.net_revenue_month_vnd,'30000');
  assert.equal(row.sold_quantity_month,'2.000000');
  assert.equal(row.cost_of_goods_sold_vnd,null);
  assert.equal(row.gross_profit_vnd,null);
  assert.equal(row.rank,1);
  assert.equal(report.totals.net_revenue_month_vnd,'30000');
 }finally{await db.close();}
});
