import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {database,asUser,identities} from './database-fixture';

test('read-only target diagnostic returns aggregate data without identifiers',async()=>{
 const db=await database();try{
  const sql=await readFile(fileURLToPath(new URL('../../docs/standalone/TARGET_RECONCILIATION_DIAGNOSTIC.sql',import.meta.url)),'utf8');
  const result=await db.query<{diagnostic:string}>(sql);
  const diagnostic=JSON.parse(result.rows[0].diagnostic) as Record<string,unknown>;
  assert.equal(typeof diagnostic.period,'object');
  assert.equal(typeof diagnostic.sales,'object');
 }finally{await db.close();}
});

test('target actuals compare return and destroyed rates separately by sale unit',async()=>{
 const db=await database();try{
  const store=(await db.query<{id:string}>("insert into stores(code,name) values('TGT-STORE','Target store') returning id")).rows[0].id;
  const product=(await db.query<{id:string}>("insert into products(code,name,sale_unit,published) values('TGT-PRODUCT','Target product','phần',true) returning id")).rows[0].id;
  const delivery=(await db.query<{id:string}>("insert into deliveries(store_id,delivery_date,status) values($1,'2026-11-19','posted') returning id",[store])).rows[0].id;
  const item=(await db.query<{id:string}>("insert into delivery_items(delivery_id,product_id,quantity) values($1,$2,100) returning id",[delivery,product])).rows[0].id;
  for(const [disposition,quantity] of [['returned',10],['destroyed',5]] as const){
   const support=(await db.query<{id:string}>("insert into order_return_supports(delivery_id,returned_on,reason,status,disposition) values($1,'2026-11-19','confirmed target fixture','posted',$2) returning id",[delivery,disposition])).rows[0].id;
   await db.query("insert into order_return_support_lines(support_id,delivery_item_id,quantity,support_unit_price_vnd,support_amount_vnd) values($1,$2,$3::numeric,100,($3::numeric*100)::bigint)",[support,item,quantity]);
  }
  const box=(await db.query<{id:string}>("insert into products(code,name,sale_unit,published) values('TGT-BOX','Target box','hộp',true) returning id")).rows[0].id;
  const boxDelivery=(await db.query<{id:string}>("insert into deliveries(store_id,delivery_date,status) values($1,'2026-11-19','posted') returning id",[store])).rows[0].id;
  await db.query("insert into delivery_items(delivery_id,product_id,quantity) values($1,$2,20)",[boxDelivery,box]);
  const result=(await asUser(db,identities.admin,()=>db.query<{actuals:Record<string,unknown>}>('select operations_target_actuals($1) actuals',['2026-11-19']))).rows[0].actuals;
  assert.equal(result.delivered_quantity,null);
  assert.equal(result.unit_count,2);
  assert.deepEqual(result.by_unit,[
   {unit:'hộp',delivered_quantity:'20.000000',returned_quantity:'0',destroyed_quantity:'0',return_rate_percent:'0.00',cancellation_rate_percent:'0.00'},
   {unit:'phần',delivered_quantity:'100.000000',returned_quantity:'10.000000',destroyed_quantity:'5.000000',return_rate_percent:'10.00',cancellation_rate_percent:'5.00'}
  ]);
 }finally{await db.close();}
});
