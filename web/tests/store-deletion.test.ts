import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import {database,asUser,identities} from './database-fixture';

test('KH-04/05/09/10: delete a populated store, preserve documents and reports, revoke access, isolate reused codes',async()=>{
 const db=await database('202612130164_destroyed_support_next_order_credit.sql');
 const store=randomUUID(),product=randomUUID(),order=randomUUID(),delivery=randomUUID(),sale=randomUUID(),debt=randomUUID(),account=randomUUID();
 const rpc=async(name:string,args:unknown[],user=identities.admin)=>(await asUser(db,user,()=>db.query<{r:Record<string,unknown>}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args))).rows[0].r;
 try{
  await db.query("insert into stores(id,code,name,address,contact) values($1,'DEL-HISTORY','Tên điểm bán cũ','Old address','0900000000')",[store]);
  await db.query('insert into store_users(store_id,user_id) values($1,$2)',[store,identities.a]);
  await db.query("insert into products(id,code,name,sale_unit,published) values($1,'DEL-P','Synthetic product','phần',true)",[product]);
  await db.query("insert into store_product_prices(store_id,product_id,price_vnd,effective_from) values($1,$2,15000,'2026-01-01')",[store,product]);
  await db.query("insert into store_discounts(store_id,product_id,rate,effective_from) values($1,$2,.15,'2026-01-01')",[store,product]);
  await db.query("insert into customer_orders(id,store_id,customer_id,delivery_date,shift,status) values($1,$2,$3,'2026-11-19','AM','fulfilled')",[order,store,identities.a]);
  await db.query('insert into customer_order_items(order_id,product_id,quantity,price_vnd,discount_rate) values($1,$2,2,15000,0)',[order,product]);
  const pendingOrder=(await db.query<{id:string}>("insert into customer_orders(store_id,customer_id,delivery_date,shift,status) values($1,$2,'2026-12-20','AM','submitted') returning id",[store,identities.a])).rows[0].id;
  await db.query("insert into deliveries(id,order_id,store_id,delivery_date,status) values($1,$2,$3,'2026-11-19','posted')",[delivery,order,store]);
  await db.query('insert into delivery_items(delivery_id,product_id,quantity) values($1,$2,2)',[delivery,product]);
  await db.query("insert into sales_documents(id,store_id,delivery_id,sold_on,status) values($1,$2,$3,'2026-11-19','posted')",[sale,store,delivery]);
  await db.query('insert into sales_lines(document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,2,2,0,0,15000,0,30000)',[sale,product]);
  await db.query("insert into receivables(id,store_id,sales_document_id,incurred_on,amount_vnd) values($1,$2,$3,'2026-11-19',30000)",[debt,store,sale]);
  await db.query("insert into bank_accounts(id,code,name,kind) values($1,'DEL-CASH','Synthetic cash','cash')",[account]);
  await rpc('post_payment',[store,account,'2026-11-19',10000,[{receivable_id:debt,amount_vnd:10000}],'Synthetic collection',randomUUID()]);
  const link=await rpc('create_public_order_link',[store,randomUUID()]);
  const child=await rpc('create_child_store_kiosk',[store,'DEL-CHILD','Synthetic child',null,null,randomUUID()]);
  // Applying the migration to populated tables must not rewrite a single document.
  const tables=['customer_orders','customer_order_items','deliveries','delivery_items','sales_documents','sales_lines','receivables','payment_receipts','receipt_allocations','cash_ledger','store_product_prices','store_discounts'];
  const documents=async()=>{
   const result:Record<string,unknown>={};
   for(const table of tables)result[table]=(await db.query(`select * from public.${table} order by id`)).rows;
   return result;
  };
  const original=await documents();
  const reports=async()=>({
   sales:await rpc('entry_workspace',['sales','2026-11-19']),
   debts:await rpc('entry_workspace',['receivables','2026-11-19']),
   orders:await rpc('order_customer_summary',['2026-11-19']),
   detail:await rpc('order_delivery_detail',[order]),
   strategy:await rpc('strategy_sales_breakdown',['2026-11-01','2026-11-30']),
   performance:await rpc('operations_store_performance',['2026-11-19']),
   dashboard:await rpc('dashboard_summary',['2026-11-19'])
  });
  const before=await reports();
  await db.exec(await fs.readFile('../supabase/migrations/202612160165_delete_store_preserve_history.sql','utf8'));
  assert.deepEqual(await documents(),original);
  const version=String((await db.query<{version:number}>('select version from stores where id=$1',[store])).rows[0].version);
  await assert.rejects(()=>rpc('delete_store',[store,version,randomUUID()],identities.a),/FORBIDDEN/);
  await assert.rejects(()=>rpc('delete_store',[store,Number(version)+1,randomUUID()]),/VERSION_CONFLICT/);
  await assert.rejects(()=>db.query('delete from stores where id=$1',[store]),/HISTORY_IMMUTABLE/);
  await db.exec("create function private.test_delete_failure() returns trigger language plpgsql as $$begin raise exception 'TEST_DELETE_FAILURE';end$$;create trigger test_delete_failure after delete on stores for each row execute function private.test_delete_failure();");
  const failedKey=randomUUID();
  await assert.rejects(()=>rpc('delete_store',[store,version,failedKey]),/TEST_DELETE_FAILURE/);
  assert.equal((await db.query<{active:boolean}>('select active from store_users where store_id=$1',[store])).rows[0].active,true);
  assert.equal((await db.query<{revoked_at:string|null}>('select revoked_at from private.public_order_links where id=$1',[link.link_id])).rows[0].revoked_at,null);
  assert.equal((await db.query<{deleted_at:string|null}>('select deleted_at from private.store_identities where id=$1',[store])).rows[0].deleted_at,null);
  assert.equal((await db.query('select key from idempotency_keys where key=$1',[failedKey])).rows.length,0);
  await db.exec('drop trigger test_delete_failure on stores;drop function private.test_delete_failure();');
  const key=randomUUID(),deleted=await rpc('delete_store',[store,version,key]);
  assert.deepEqual(deleted,{id:store,deleted:true,history_preserved:true});
  assert.deepEqual(await rpc('delete_store',[store,version,key]),deleted);
  assert.equal((await db.query('select id from stores where id=$1',[store])).rows.length,0);
  assert.deepEqual(await documents(),original,'all business values, versions and snapshots remain byte-for-byte equivalent');
  const after=await reports();
  // Cash/debt report options can change; historical rows and amounts cannot.
  assert.deepEqual(after.sales.rows,before.sales.rows);
  assert.deepEqual(after.debts.rows,before.debts.rows);
  assert.deepEqual(after.orders,before.orders);
  assert.deepEqual(after.detail,before.detail);
  assert.deepEqual({...after.strategy,updated_at:null},{...before.strategy,updated_at:null});
  assert.deepEqual(after.performance.rows,before.performance.rows);
  assert.deepEqual(after.performance.totals,before.performance.totals);
  assert.equal(after.dashboard.net_revenue_vnd,before.dashboard.net_revenue_vnd);
  assert.equal(after.dashboard.order_cash_bank_vnd,before.dashboard.order_cash_bank_vnd);
  const catalog=await rpc('commercial_catalog',['stores','2026-11-19','DEL-HISTORY','',0,25]);
  assert.deepEqual(catalog.rows,[]);
  assert.equal((await db.query<{active:boolean}>('select active from store_users where store_id=$1',[store])).rows[0].active,false);
  assert.ok((await db.query<{revoked_at:string}>('select revoked_at from private.public_order_links where id=$1',[link.link_id])).rows[0].revoked_at);
  await assert.rejects(()=>rpc('public_order_catalog_linked',['2026-12-20',0,25,link.token]),/INVALID_LINK/);
  assert.equal((await db.query('select id from stores where id=$1',[child.store_id])).rows.length,1);
  assert.equal((await db.query("select id from audit_logs where table_name='stores' and action='DELETE' and record_id=$1",[store])).rows.length,1);
  assert.equal((await db.query("select id from audit_logs where table_name='public_order_links' and action='REVOKE' and record_id=$1",[link.link_id])).rows.length,1);
  for(const user of [identities.a,identities.accountant]){
   await assert.rejects(()=>asUser(db,user,()=>db.query('select * from private.store_identities')),/permission denied/);
   await assert.rejects(()=>asUser(db,user,()=>db.query('select * from private.stores_with_history')),/permission denied/);
  }
  await assert.rejects(()=>db.query('insert into store_users(store_id,user_id) values($1,$2)',[store,identities.b]),/STORE_DELETED/);
  await assert.rejects(()=>db.query("insert into customer_orders(store_id,customer_id,delivery_date,shift) values($1,$2,'2026-12-20','AM')",[store,identities.a]),/STORE_DELETED/);
  await assert.rejects(()=>db.query("update customer_orders set status='approved' where id=$1",[pendingOrder]),/STORE_DELETED/);
  await assert.rejects(()=>db.query("insert into stores(id,code,name) values($1,'REUSE-ID','Forbidden identity reuse')",[store]),/DELETED_STORE_IDENTITY/);
  const replacement=await rpc('save_commercial_catalog',['stores',null,null,{code:'DEL-HISTORY',name:'New store with reused code',active:true},randomUUID()]);
  assert.notEqual(replacement.id,store);
  assert.equal((await rpc('order_delivery_detail',[order])).store_name,'Tên điểm bán cũ');
  // Remaining historical debt can still be collected against the original UUID.
  await rpc('post_payment',[store,account,'2026-11-20',5000,[{receivable_id:debt,amount_vnd:5000}],'Collect historical debt',randomUUID()]);
  const debtReport=await rpc('entry_workspace',['receivables','2026-11-20']);
  assert.equal((debtReport.rows as {id:string;balance_vnd:string}[]).find(r=>r.id===debt)?.balance_vnd,'15000');
  assert.equal((await db.query<{total:number}>("select count(*)::integer total from pg_constraint where contype='f' and confrelid='public.stores'::regclass")).rows[0].total,0);
 }finally{await db.close();}
});

test('deleted kiosk retains warehouse, stock lots, POS and scoped historical reports',async()=>{
 const db=await database();
 const rpc=async(name:string,args:unknown[])=>(await asUser(db,identities.admin,()=>db.query<{r:Record<string,unknown>}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args))).rows[0].r;
 try{
  const parent=(await db.query<{id:string}>("insert into stores(code,name) values('DEL-KP','Synthetic parent') returning id")).rows[0].id;
  const child=await rpc('create_child_store_kiosk',[parent,'DEL-KC','Synthetic kiosk',null,null,randomUUID()]);
  const store=String(child.store_id),warehouse=String(child.warehouse_id);
  const product=(await db.query<{id:string}>("insert into products(code,name,sale_unit) values('DEL-KP','Synthetic kiosk product','phần') returning id")).rows[0].id;
  const sale=(await db.query<{id:string}>("insert into sales_documents(store_id,sold_on,status) values($1,'2026-11-19','posted') returning id",[parent])).rows[0].id;
  const line=(await db.query<{id:string}>('insert into sales_lines(document_id,product_id,delivered,sold,returned,store_borne,price_vnd,discount_rate,net_revenue_vnd) values($1,$2,10,0,10,0,15000,0,0) returning id',[sale,product])).rows[0].id;
  await db.query("insert into kiosk_return_lots(source_line_id,source_line_version,source_document_version,product_id,store_id,quantity,approved_on,received_on,warehouse_id,status,note) values($1,1,1,$2,$3,10,'2026-11-19','2026-11-19',$4,'received','Synthetic returned stock')",[line,product,parent,warehouse]);
  const pos=(await db.query<{id:string}>("insert into kiosk_sales(warehouse_id,store_id,sold_on,status) values($1,$2,'2026-11-19','posted') returning id",[warehouse,store])).rows[0].id;
  await db.query('insert into kiosk_sale_items(sale_id,product_id,quantity,price_vnd) values($1,$2,2,15000)',[pos,product]);
  const reports=async()=>({
   performance:await rpc('operations_store_performance',['2026-11-19']),
   kiosk:await rpc('kiosk_store_report',[store,'2026-11-19','2026-11-19',0,0]),
   daily:await rpc('kiosk_store_daily_product_summary',[store,'2026-11-19']),
   quantities:(await asUser(db,identities.admin,()=>db.query('select * from public.kiosk_store_return_quantity_totals($1,$2,$3)',[store,'2026-11-19','2026-11-19']))).rows
  });
  const before=await reports();
  const rowsBefore=await db.query('select to_jsonb(r) row from kiosk_return_lots r union all select to_jsonb(k) from kiosk_sales k union all select to_jsonb(w) from warehouses w where id=$1',[warehouse]);
  const version=String((await db.query<{version:number}>('select version from stores where id=$1',[store])).rows[0].version);
  await rpc('delete_store',[store,version,randomUUID()]);
  const after=await reports();
  assert.deepEqual(after.performance.rows,before.performance.rows);
  assert.deepEqual(after.performance.totals,before.performance.totals);
  assert.deepEqual({...after.kiosk,checked_at:null},{...before.kiosk,checked_at:null});
  assert.deepEqual({...after.daily,checked_at:null},{...before.daily,checked_at:null});
  assert.deepEqual(after.quantities,before.quantities);
  assert.deepEqual((await db.query('select to_jsonb(r) row from kiosk_return_lots r union all select to_jsonb(k) from kiosk_sales k union all select to_jsonb(w) from warehouses w where id=$1',[warehouse])).rows,rowsBefore.rows);
  assert.equal((await db.query('select id from stores where id=$1',[store])).rows.length,0);
 }finally{await db.close();}
});

test('unreferenced stores delete and idempotent retries still require live permission',async()=>{
 const db=await database();
 try{
  const row=(await db.query<{id:string;version:number}>("insert into stores(code,name) values('DEL-EMPTY','Synthetic unused store') returning id,version")).rows[0];
  const key=randomUUID();
  const remove=()=>asUser(db,identities.admin,()=>db.query('select public.delete_store($1,$2,$3)',[row.id,row.version,key]));
  await remove();
  assert.equal((await db.query('select id from stores where id=$1',[row.id])).rows.length,0);
  await db.query("insert into user_permissions(user_id,module,action,allowed) values($1,'stores','edit',false)",[identities.admin]);
  await assert.rejects(remove,/FORBIDDEN/);
 }finally{await db.close();}
});
