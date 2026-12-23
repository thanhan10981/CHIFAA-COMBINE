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

test('shared recipe batches run once per date and quantity, with dated material prices',async()=>{
 const db=await database();try{
  await db.exec(`
   insert into material_units(code,name,dimension) values('PERFU','Test unit','count');
   insert into materials(code,name,purchase_unit_id,usage_unit_id) select 'PERFM','Test material',id,id from material_units where code='PERFU';
   insert into material_prices(material_id,basis_unit_id,amount,effective_from,effective_to,verification)
    select id,usage_unit_id,500,'2026-11-17','2026-11-18','verified' from materials where code='PERFM';
   insert into material_prices(material_id,basis_unit_id,amount,effective_from,effective_to,verification) select id,usage_unit_id,750,date '2026-11-19',null,'verified' from materials where code='PERFM';
   insert into products(code,name,sale_unit,published) values('PERFP','Test product','portion',true);
   insert into recipes(code,name,kind) values('PERFP','Test recipe','product');
   insert into recipe_versions(recipe_id,revision,effective_from,output_quantity,output_unit_id)
    select r.id,1,'2026-11-17',1,u.id from recipes r,material_units u where r.code='PERFP' and u.code='PERFU';
   insert into recipe_items(recipe_version_id,material_id,quantity,unit_id)
    select v.id,m.id,1,m.usage_unit_id from recipe_versions v join recipes r on r.id=v.recipe_id,materials m where r.code='PERFP' and m.code='PERFM';
   update recipe_versions set status='published' where recipe_id=(select id from recipes where code='PERFP');
   insert into stores(code,name) select 'PERFS'||i,'Test store '||i from generate_series(1,20) i;
   insert into sales_documents(store_id,sold_on,status) select id,date '2026-11-18'+i,'posted' from stores,generate_series(0,1) i where code like 'PERFS%';
   insert into sales_lines(document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd)
    select d.id,p.id,q,q,0,0,15000,0,15000*q from sales_documents d join stores s on s.id=d.store_id
    cross join products p cross join lateral (select case when s.code='PERFS1' then 3 else 2 end q) t
    where p.code='PERFP' and s.code like 'PERFS%';
   create sequence cost_calls;
   alter function recipe_cost(uuid,numeric,date) rename to real_recipe_cost;
   create function recipe_cost(p_version uuid,p_quantity numeric,p_date date) returns jsonb language plpgsql as $$
    begin perform nextval('public.cost_calls'); return public.real_recipe_cost(p_version,p_quantity,p_date); end $$;
  `);
  const report=await asUser(db,identities.admin,()=>db.query<{cost:string}>("select operations_store_performance('2026-11-19')#>>'{totals,cost_of_goods_sold_vnd}' cost"));
  assert.equal(report.rows[0].cost,'51250');
  assert.equal((await db.query<{n:number}>('select last_value::int n from cost_calls')).rows[0].n,4);
 }finally{await db.close();}
});
