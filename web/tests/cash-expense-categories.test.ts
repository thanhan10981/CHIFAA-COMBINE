import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,asUser,identities} from './database-fixture';

test('KH-05 expense categories require manager access and primary groups apply directly to expenses',async()=>{
 const db=await database();
 try{
  const account=(await db.query<{id:string}>("insert into bank_accounts(code,name,kind) values('CUSTOM-CASH','Synthetic cash','cash') returning id")).rows[0].id;
  await asUser(db,identities.admin,()=>db.query('select public.submit_entry($1,$2,$3,$4,$5)',[
   'cash','2026-11-20',{account_id:account,category:'opening',amount:'0',note:'Synthetic opening balance'},null,randomUUID()
  ]));
  const key=randomUUID();
  const created=(await asUser(db,identities.admin,()=>db.query<{r:{code:string;name:string}}>('select public.create_expense_category($1,$2,$3) r',['Vận chuyển','office',key]))).rows[0].r;
  const visible=await asUser(db,identities.admin,()=>db.query<{name:string}>('select name from public.expense_categories where code=$1',[created.code]));
  assert.equal(visible.rows[0].name,'Vận chuyển');
  const expense=(await asUser(db,identities.admin,()=>db.query<{r:{id:string}}>('select public.submit_entry($1,$2,$3,$4,$5) r',[
   'expense','2026-11-20',{account_id:account,category:created.code,amount:'125000',note:'Chi phí giao nguyên liệu'},null,randomUUID()
  ]))).rows[0].r;
  const stored=(await db.query<{category:string;note:string}>('select category,note from public.expenses where id=$1',[expense.id])).rows[0];
  assert.deepEqual(stored,{category:created.code,note:'Chi phí giao nguyên liệu'});
  const summary=(await asUser(db,identities.admin,()=>db.query<{snapshot:Record<string,string>}>('select dashboard_summary($1) snapshot',['2026-11-20']))).rows[0].snapshot;
  assert.equal(summary.office_expense_vnd,'125000');
  const primary=(await asUser(db,identities.admin,()=>db.query<{r:{code:string;name:string;primary:boolean}}>('select public.create_expense_group($1,$2) r',['Operations and premises',randomUUID()]))).rows[0].r;
  assert.equal(primary.primary,true);
  const primaryExpense=(await asUser(db,identities.admin,()=>db.query<{r:{id:string}}>('select public.submit_entry($1,$2,$3,$4,$5) r',[
   'expense','2026-11-20',{account_id:account,category:primary.code,amount:'80000',note:'Daily operations cost'},null,randomUUID()
  ]))).rows[0].r;
  assert.equal((await db.query<{category:string}>('select category from public.expenses where id=$1',[primaryExpense.id])).rows[0].category,primary.code);
  const updated=(await asUser(db,identities.admin,()=>db.query<{snapshot:Record<string,string>}>('select dashboard_summary($1) snapshot',['2026-11-20']))).rows[0].snapshot;
  assert.equal(updated.other_expense_vnd,'80000');
  await assert.rejects(asUser(db,identities.accountant,()=>db.query('select public.create_expense_group($1,$2)',['No permission',randomUUID()])),/FORBIDDEN/);
 }finally{await db.close();}
});
