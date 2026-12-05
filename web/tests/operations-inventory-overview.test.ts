import test from 'node:test';
import assert from 'node:assert/strict';
import {asUser,database,identities} from './database-fixture';

test('KH-01/KH-10 inventory overview values materials from the latest posted counts and verified prices',async()=>{
 const db=await database();try{
  const units=(await db.query<{id:string;code:string}>("insert into material_units(code,name,dimension) values('INV-OV-KG','kg','mass'),('INV-OV-PC','cái','count') returning id,code")).rows;
  const kg=units.find(row=>row.code==='INV-OV-KG')!.id,piece=units.find(row=>row.code==='INV-OV-PC')!.id;
  const warehouse=(await db.query<{id:string}>("insert into warehouses(code,name,kind) values('INV-OV-WH','Inventory overview fixture','ingredient') returning id")).rows[0].id;
  const materials=(await db.query<{id:string;code:string}>("insert into materials(code,name,category,usage_unit_id,minimum_quantity) values('INV-OV-MAT','Inventory overview material','ingredient',$1,10),('INV-OV-PACK','Inventory overview packaging','packaging',$2,4) returning id,code",[kg,piece])).rows;
  const mat=materials.find(row=>row.code==='INV-OV-MAT')!.id,pack=materials.find(row=>row.code==='INV-OV-PACK')!.id;
  const prices=(await db.query<{id:string;material_id:string}>("insert into material_prices(material_id,basis_unit_id,amount,effective_from,verification) values($1,$3,1000,'2026-01-01','verified'),($2,$4,500,'2026-01-01','verified') returning id,material_id",[mat,pack,kg,piece])).rows;
  const count=(await db.query<{id:string}>("insert into stock_counts(warehouse_id,counted_on,status) values($1,'2026-11-20','posted') returning id",[warehouse])).rows[0].id;
  await db.query('insert into stock_count_lines(count_id,material_id,expected_quantity,counted_quantity) values($1,$2,2,12),($1,$3,0,3)',[count,mat,pack]);
  const laterMovement=(await db.query<{id:string}>("insert into inventory_movements(warehouse_id,moved_on,kind,note) values($1,'2026-11-21','issue','Synthetic movement after count') returning id",[warehouse])).rows[0].id;
  await db.query("insert into inventory_movement_lines(movement_id,material_id,unit_id,quantity) values($1,$2,$3,-2)",[laterMovement,mat,kg]);

  const overview=(await asUser(db,identities.admin,()=>db.query<{result:{groups:{key:string;item_count:number;inventory_value_vnd:string|null;share_percent:string|null;below_minimum_count:number|null;last_count_date:string|null;evidence:{item_id:string;quantity:string|null;unit_cost_vnd:string|null;value_vnd:string|null;source_id:string|null;price_source_id:string|null}[]}[];totals:{item_count:number;inventory_value_vnd:string|null;share_percent:string|null;below_minimum_count:number|null}}}>("select operations_inventory_overview('2026-11-22') result"))).rows[0].result;
  const raw=overview.groups.find(group=>group.key==='materials')!,packaging=overview.groups.find(group=>group.key==='packaging')!;
  assert.equal(raw.item_count,1);assert.equal(raw.inventory_value_vnd,'12000');assert.equal(raw.share_percent,'88.9');assert.equal(raw.below_minimum_count,0);assert.equal(raw.last_count_date,'2026-11-20');
  assert.equal(Number(raw.evidence[0].quantity),12);assert.equal(raw.evidence[0].value_vnd,'12000');assert.equal(raw.evidence[0].source_id,count);assert.equal(raw.evidence[0].price_source_id,prices.find(row=>row.material_id===mat)!.id);
  assert.equal(packaging.item_count,1);assert.equal(packaging.inventory_value_vnd,'1500');assert.equal(packaging.share_percent,'11.1');assert.equal(packaging.below_minimum_count,1);assert.equal(packaging.last_count_date,'2026-11-20');
  assert.equal(overview.totals.item_count,2);assert.equal(overview.totals.inventory_value_vnd,'13500');assert.equal(overview.totals.share_percent,'100.0');assert.equal(overview.totals.below_minimum_count,1);
 }finally{await db.close();}
});

test('KH-01/KH-10 inventory overview does not turn an uncounted item into zero stock or partial value',async()=>{
 const db=await database();try{
  const unit=(await db.query<{id:string}>("insert into material_units(code,name,dimension) values('INV-OV-UNKNOWN','piece','count') returning id")).rows[0].id;
  await db.query("insert into warehouses(code,name,kind) values('INV-OV-UNKNOWN-WH','Inventory overview unknown fixture','ingredient')");
  await db.query("insert into materials(code,name,category,usage_unit_id,minimum_quantity) values('INV-OV-UNKNOWN-MAT','Uncounted inventory item','ingredient',$1,2)",[unit]);
  const overview=(await asUser(db,identities.admin,()=>db.query<{result:{groups:{key:string;item_count:number;inventory_value_vnd:string|null;below_minimum_count:number|null;last_count_date:string|null;unknown_quantity_count:number|null;evidence:{quantity:string|null;value_vnd:string|null;source_id:string|null}[]}[];totals:{inventory_value_vnd:string|null;below_minimum_count:number|null;valuation_complete:boolean}}}>("select operations_inventory_overview('2026-11-22') result"))).rows[0].result;
  const raw=overview.groups.find(group=>group.key==='materials')!;
  assert.equal(raw.item_count,1);assert.equal(raw.inventory_value_vnd,null);assert.equal(raw.below_minimum_count,null);assert.equal(raw.last_count_date,null);assert.equal(raw.unknown_quantity_count,1);
  assert.equal(raw.evidence[0].quantity,null);assert.equal(raw.evidence[0].value_vnd,null);assert.equal(raw.evidence[0].source_id,null);
  assert.equal(overview.totals.inventory_value_vnd,null);assert.equal(overview.totals.below_minimum_count,null);assert.equal(overview.totals.valuation_complete,false);
 }finally{await db.close();}
});
