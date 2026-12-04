import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {PGlite} from '@electric-sql/pglite';
import {database,asUser,identities} from './database-fixture';

let db:PGlite;const kg=randomUUID(),warehouse=randomUUID(),first=randomUUID(),second=randomUUID(),cash=randomUUID(),bank=randomUUID();
const rpc=async(name:string,args:unknown[],user=identities.admin)=>(await asUser(db,user,()=>db.query<{r:Record<string,unknown>}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args))).rows[0].r;
before(async()=>{db=await database();await db.query("insert into material_units(id,code,name,dimension) values($1,'PUR-KG','kg','mass')",[kg]);await db.query("insert into warehouses(id,code,name,kind) values($1,'PUR-W','Synthetic purchase warehouse','ingredient')",[warehouse]);await db.query("insert into materials(id,code,name,usage_unit_id) values($1,'PUR-A','Synthetic purchase A',$3),($2,'PUR-B','Synthetic purchase B',$3)",[first,second,kg]);await db.query("insert into bank_accounts(id,code,name,kind) values($1,'PUR-CASH','Synthetic cash','cash'),($2,'PUR-BANK','Synthetic bank','bank')",[cash,bank]);});
after(async()=>{await db?.close();});

test('multi-item bank purchase atomically records receipt, expense and one cash outflow; retries replay once',async()=>{
 const key=randomUUID(),lines=[{material_id:first,unit_id:kg,quantity:'2',unit_cost:'500'},{material_id:second,unit_id:kg,quantity:'1',unit_cost:'300'}],args=[warehouse,'2026-11-18',lines,'bank',bank,'',null, 'Nhập nguyên liệu theo đơn NCC',key];
 const result=await rpc('post_inventory_purchase',args);assert.equal(result.amount_vnd,'1300');assert.deepEqual(await rpc('post_inventory_purchase',args),result);
 const stocks=(await db.query<{n:number}>('select count(*)::int n from inventory_movements where kind=\'receipt\' and note like \'Nhập hàng ·%\'')).rows[0].n;assert.equal(stocks,1);
 const expenses=await db.query<{amount_vnd:string;category:string;note:string}>('select amount_vnd::text,category,note from expenses where category=\'purchase\'');assert.deepEqual(expenses.rows,[{amount_vnd:'1300',category:'purchase',note:'Nhập hàng kho nguyên liệu · Nhập nguyên liệu theo đơn NCC'}]);
 const ledger=await db.query<{amount_vnd:string;direction:string;account_id:string}>('select amount_vnd::text,direction,account_id from cash_ledger where expense_id is not null');assert.deepEqual(ledger.rows,[{amount_vnd:'1300',direction:'out',account_id:bank}]);
});

test('credit purchase records one payable with supplier and does not create a cash expense',async()=>{
 const args=[warehouse,'2026-11-19',[{material_id:first,unit_id:kg,quantity:'3',unit_cost:'700'}],'credit',null,'Synthetic supplier','2026-11-30','Nhập hàng nguyên liệu đợt tháng 11',randomUUID()];
 const result=await rpc('post_inventory_purchase',args);assert.equal(result.amount_vnd,'2100');
 const payable=(await db.query<{code:string;partner:string;amount_vnd:string;note:string}>('select code,partner,amount_vnd::text,note from entry_payables where partner=\'Synthetic supplier\'')).rows[0];assert.match(payable.code,/^NH-20261119-[0-9A-F]{6}$/);assert.equal(payable.amount_vnd,'2100');assert.match(payable.note,/NCC: Synthetic supplier/);
 assert.equal((await db.query('select id from expenses where spent_on=\'2026-11-19\'')).rows.length,0);assert.equal((await db.query('select id from cash_ledger where occurred_on=\'2026-11-19\'')).rows.length,0);
});
