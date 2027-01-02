import test,{before,after} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import type {PGlite} from '@electric-sql/pglite';
import {database,asUser,identities} from './database-fixture';
import {code128,decimalInput,monthShare,payback,recipeCosting,takings,transferQr,wholeInput} from '../features/kiosk-shop/model';

type Json=Record<string,any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let db:PGlite,store='',rice='',today='';
const seller=identities.a,stranger=identities.b;
const call=async(name:string,args:unknown[],user:string)=>(await asUser(db,user,()=>db.query<{r:Json}>(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) r`,args))).rows[0].r;
const act=(action:string,input:Json,user=identities.admin,date=today,key=randomUUID())=>call('kiosk_shop_action',[store,action,date,input,key],user);
const day=(user=identities.admin,date=today)=>call('kiosk_shop_day',[store,date],user);
const result=(from=today,to=today,user=identities.admin)=>call('kiosk_shop_result',[store,from,to],user);
const item=async(name:string)=>(await day()).items.find((row:Json)=>row.name===name);
const sell=(lines:Json[],method='cash',given='1000000',user=seller)=>act('sale',{lines,method,given},user);

before(async()=>{
 db=await database();
 store=(await db.query<{id:string}>("select id from stores where code='DB09'")).rows[0].id;
 today=(await db.query<{d:string}>("select (now() at time zone 'Asia/Ho_Chi_Minh')::date::text d")).rows[0].d;
 rice=(await db.query<{id:string}>("insert into products(code,name,sale_unit,published) values('CN-T','Cơm nắm thử','Phần',true) returning id")).rows[0].id;
 await db.query("insert into product_prices(product_id,price_vnd,effective_from,evidence) values($1,15000,'2020-01-01','Giá thử')",[rice]);
 await db.query("update auth.users set email='ban@example.test',email_confirmed_at=now() where id=$1",[seller]);
 // A seller never gets app permissions: the profile stays off.
 await db.query('update profiles set enabled=false where id=$1',[seller]);
 await db.query("insert into bank_accounts(code,name,kind) values('TM','Tiền mặt','cash') on conflict do nothing");
});
after(()=>db.close());

test('a seller reaches only the shop they are named for, without costs, wages or owner actions',async()=>{
 await assert.rejects(day(seller),/FORBIDDEN/);
 await assert.rejects(act('member_save',{email:'ban@example.test',name:'Người bán'},identities.accountant),/OWNER_ONLY|FORBIDDEN/);
 await act('member_save',{email:'BAN@example.test',name:'Người bán'});
 const seen=await day(seller);
 assert.equal(seen.role,'seller');assert.equal(seen.who,'Người bán');assert.equal(seen.can_profit,false);
 assert.equal(seen.fund,null);assert.equal(seen.members,null);assert.equal(seen.shifts,null);assert.equal(seen.accounts,null);
 await assert.rejects(result(today,today,seller),/FORBIDDEN/);
 await assert.rejects(act('item_save',{kind:'goods',name:'X',group:'Y',unit:'Z',price:'1000',min_stock:'0'},seller),/OWNER_ONLY/);
 await assert.rejects(day(stranger),/FORBIDDEN/);
 await assert.rejects(asUser(db,seller,()=>db.query('select * from kiosk_shop_items')),/permission denied/);
 await assert.rejects(asUser(db,identities.admin,()=>db.query('select * from kiosk_shop_sales')),/permission denied/);
 assert.equal((await call('kiosk_shop_home',[],seller)).length,1);assert.equal((await call('kiosk_shop_home',[],stranger)).length,0);
 for(const row of (await db.query<{n:string}>("select has_function_privilege('anon',p.oid,'execute')::text n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname like 'kiosk\\_shop\\_%'")).rows)assert.equal(row.n,'false');
});

test('buying, selling, transfers, voids and stock agree',async()=>{
 await act('item_save',{kind:'goods',name:'Nước suối',group:'Nước uống',unit:'Chai',price:'7000',min_stock:'5'});
 await assert.rejects(act('item_save',{kind:'goods',name:' nước SUỐI ',group:'Nước uống',unit:'Chai',price:'7000',min_stock:'5'}),/duplicate key/);
 const water=await item('Nước suối');
 await assert.rejects(sell([{item_id:water.id,quantity:'1'}]),/NOT_ENOUGH_STOCK/);
 await act('buy',{supplier:'Đại lý thử',fund:'cash',lines:[{item_id:water.id,quantity:'10',amount:'35000'}]},seller);
 await act('buy',{supplier:'Đại lý thử',fund:'none',lines:[{item_id:water.id,quantity:'10',amount:'45000'}]},seller);
 assert.equal(Number((await item('Nước suối')).cost),4000);
 const key=randomUUID(),input={lines:[{item_id:water.id,quantity:'3'},{product_id:rice,quantity:'2'}],method:'cash',given:'100000'};
 const first=await act('sale',input,seller,today,key),again=await act('sale',input,seller,today,key);
 assert.deepEqual(first,again);assert.equal(first.total_vnd,'51000');
 assert.equal(Number((await item('Nước suối')).stock),17);
 await assert.rejects(sell([{item_id:water.id,quantity:'1'}],'cash','6000'),/CASH_TOO_LOW/);
 assert.equal(Number((await item('Nước suối')).stock),17,'a refused bill leaves no trace');
 const transfer=await sell([{item_id:water.id,quantity:'2'}],'bank');
 assert.equal(Number((await item('Nước suối')).stock),15);
 let pnl=await result();assert.equal(pnl.own,'21000','waiting money is not revenue');assert.equal(pnl.own_cost,'12000','nor a cost');
 await act('sale_confirm',{id:transfer.id,amount:'14000'},seller);
 await assert.rejects(act('sale_confirm',{id:transfer.id,amount:'14000'},seller),/VERSION_CONFLICT/);
 pnl=await result();assert.equal(pnl.own,'35000');assert.equal(pnl.own_cost,'20000');assert.equal(pnl.revenue,'35000','rice bills never add revenue');
 const wrong=await sell([{item_id:water.id,quantity:'5'}]);
 await assert.rejects(act('sale_void',{id:wrong.id,reason:'nhầm'},seller),/OWNER_ONLY/);
 await act('sale_void',{id:wrong.id,reason:'nhầm'});await assert.rejects(act('sale_void',{id:wrong.id,reason:'nhầm'}),/VERSION_CONFLICT/);
 const cancelled=await sell([{item_id:water.id,quantity:'5'}],'bank');await act('sale_cancel',{id:cancelled.id},seller);
 assert.equal(Number((await item('Nước suối')).stock),15);assert.equal((await result()).own,'35000');
 await act('waste',{item_id:water.id,quantity:'1',reason:'vỡ'},seller);assert.equal((await result()).loss_cost,'4000');
 const now=await day();assert.equal(now.rice.find((row:Json)=>row.id===rice).sold,'2');
 // Drawer: 51,000 of cash sales less 35,000 paid for goods. Own fund leaves rice money out.
 assert.equal(now.expected_cash,'16000');assert.deepEqual(now.fund,{cash:'-14000',bank:'14000'});
});

test('a dish made from ingredients',async()=>{
 await act('item_save',{kind:'material',name:'Cà phê',group:'Nguyên liệu',unit:'g',min_stock:'0'});await act('item_save',{kind:'material',name:'Ly',group:'Nguyên liệu',unit:'cái',min_stock:'0'});
 const coffee=await item('Cà phê'),cup=await item('Ly');
 const recipe={out:'10',loss:'5',target:'60',lines:[{item_id:coffee.id,quantity:'200'},{item_id:cup.id,quantity:'10'}]};
 const dish={kind:'dish',name:'Cà phê sữa',group:'Nước uống',unit:'Ly',price:'18000',min_stock:'0',published:true,recipe};
 await assert.rejects(act('item_save',dish),/RECIPE_COST_MISSING/);
 await act('buy',{supplier:'Chợ',fund:'bank',lines:[{item_id:coffee.id,quantity:'500',amount:'125000'},{item_id:cup.id,quantity:'50',amount:'50000'}]});
 await assert.rejects(act('item_save',{...dish,price:'5000'}),/PRICE_BELOW_COST/);
 await act('item_save',dish);let made=await item('Cà phê sữa');
 assert.equal(Number(made.cost),6300); // (200*250+10*1000)*1.05/10
 await assert.rejects(act('make',{item_id:made.id,quantity:'100'},seller),/NOT_ENOUGH_STOCK/);
 await act('make',{item_id:made.id,quantity:'10'},seller);made=await item('Cà phê sữa');
 assert.equal(Number(made.stock),10);assert.equal(Number((await item('Cà phê')).stock),290);
 const before=await result();await sell([{item_id:made.id,quantity:'2'}]);const now=await result();
 assert.equal(Number(now.own)-Number(before.own),36000);assert.equal(Number(now.own_cost)-Number(before.own_cost),12600);
 await assert.rejects(act('item_save',{...dish,id:made.id,version:made.version+1}),/VERSION_CONFLICT/);
 await act('item_save',{...dish,id:made.id,version:made.version,price:'19000'});made=await item('Cà phê sữa');assert.equal(made.price,'19000');assert.equal(made.published,true);
 await act('item_save',{...dish,id:made.id,version:made.version,published:false});assert.equal((await item('Cà phê sữa')).published,false);await act('item_save',{...dish,id:made.id,version:made.version+1});
 await assert.rejects(act('item_archive',{id:coffee.id}),/ITEM_HAS_STOCK/);
 await act('item_save',{kind:'goods',name:'Hàng thử',group:'Khác',unit:'Cái',price:'1000',min_stock:'0'});await act('item_archive',{id:(await item('Hàng thử')).id});assert.equal(await item('Hàng thử'),undefined);
});

test('cash paid and cost of the month stay apart',async()=>{
 const month=today.slice(0,7)+'-01',last=(await db.query<{a:string;b:string}>("select ($1::date-interval '1 month')::date::text a,($1::date+interval '1 month -1 day')::date::text b",[month])).rows[0];
 const start=await day();
 await act('voucher',{category:'electricity',amount:'310000',fund:'cash',month:last.a,note:'Điện tháng trước'},seller);
 let whole=await result(month,last.b);assert.deepEqual(whole.costs,{});
 await act('voucher',{category:'electricity',amount:'400000',fund:'none',month,note:''},seller);
 await act('voucher',{category:'asset',amount:'6000000',fund:'bank',month,spread:'24',note:'Tủ mát'});
 await assert.rejects(act('voucher',{category:'rent',amount:'1',fund:'cash',month,spread:'1',note:''},seller),/OWNER_ONLY/);
 whole=await result(month,last.b);assert.deepEqual(whole.costs,{utilities:'400000',depreciation:'250000'});
 const seen=await day(seller);assert.equal(seen.vouchers.some((row:Json)=>row.category==='asset'),false);
 const due=(await day()).vouchers.find((row:Json)=>row.category==='electricity'&&!row.paid_on);
 await act('voucher_pay',{id:due.id,fund:'cash'},seller);
 const end=await day();assert.equal(Number(end.fund.cash)-Number(start.fund.cash),-710000);assert.equal(Number(end.fund.bank)-Number(start.fund.bank),-6000000);
 await act('voucher_void',{id:due.id,reason:'nhập sai'});assert.deepEqual((await result(month,last.b)).costs,{depreciation:'250000'});
 await assert.rejects(result('2026-01-01','2026-12-31'),/INVALID_DATE/);
});

test('closing the day: counts, differences, lock and reopening',async()=>{
 const water=await item('Nước suối'),made=await item('Cà phê sữa');
 const waiting=await sell([{item_id:water.id,quantity:'1'}],'bank');
 await assert.rejects(act('close',{counts:[],cash:'0',reason:''},seller),/WAITING_TRANSFER/);await act('sale_cancel',{id:waiting.id},seller);
 const old=await day(),counts=[{item_id:water.id,counted:'10',as:'sold'},{item_id:made.id,counted:'7',as:'lost'}],own=(await result()).own;
 const expected=Number(old.expected_cash)+4*7000;
 await assert.rejects(act('close',{counts,cash:'0',reason:''},seller),/CASH_DIFFERENCE/);assert.equal(Number((await item('Nước suối')).stock),14,'a refused close changes nothing');
 const done=await act('close',{counts,cash:String(Math.max(0,expected)+1000),reason:'Chủ bù tiền lẻ'},seller);assert.equal(Number(done.expected_vnd),expected);
 assert.equal(Number((await result()).own)-Number(own),28000);assert.equal(Number((await item('Cà phê sữa')).stock),7);
 await assert.rejects(sell([{product_id:rice,quantity:'1'}]),/DAY_CLOSED/);await assert.rejects(act('reopen',{},seller),/OWNER_ONLY/);
 await act('reopen',{});await sell([{product_id:rice,quantity:'1'}]);
});

test('kiosk wages follow marked shifts, and money sent to the company fund is not revenue',async()=>{
 const employee=(await db.query<{id:string}>("insert into employees(code,name) values('NV-T','Nhân viên thử') returning id")).rows[0].id;
 const shift=(await db.query<{id:string}>("insert into attendance_shifts(employee_id,starts_at,ends_at,break_minutes,department_snapshot,status) values($1,($2||' 06:00+07')::timestamptz,($2||' 11:30+07')::timestamptz,0,'BH','posted') returning id",[employee,today])).rows[0].id;
 await db.query('insert into attendance_pay_snapshots(shift_id,hourly_rate_vnd,default_daily_allowance_vnd) values($1,15000,0)',[shift]);
 assert.equal((await result()).wage,'0');await act('shifts',{shift_id:shift,active:true});assert.equal((await result()).wage,'82500');
 await act('shifts',{shift_id:shift,active:false});assert.equal((await result()).wage,'0');
 const account=(await day()).accounts.find((row:Json)=>row.kind==='cash').id,earlier=await result();
 const book=async()=>Number((await db.query<{v:string}>("select coalesce(sum(case direction when 'in' then amount_vnd else -amount_vnd end),0)::text v from cash_ledger where effective and account_id=$1",[account])).rows[0].v),cash=await book(),fund=(await day()).fund.cash;
 await act('remit',{amount:'50000',fund:'cash',account_id:account});
 assert.equal(await book()-cash,50000);assert.equal(Number((await day()).fund.cash)-Number(fund),-50000);assert.equal((await result()).revenue,earlier.revenue);assert.equal((await result()).net,earlier.net);
});

test('rice revenue is the official sale; bills and shelf waste do not change it',async()=>{
 await db.query('update profiles set enabled=true where id=$1',[seller]);await db.query('insert into store_users(store_id,user_id) values($1,$2) on conflict do nothing',[store,seller]);
 const unit=(await db.query<{id:string}>("insert into material_units(code,name,dimension) values('g-t','g','mass') returning id")).rows[0].id,grain=(await db.query<{id:string}>("insert into materials(code,name,usage_unit_id,purchase_unit_id) values('GAO-T','Gạo thử',$1,$1) returning id",[unit])).rows[0].id,kitchen=(await db.query<{id:string}>("insert into warehouses(code,name,kind) values('BEP-T','Bếp thử','ingredient') returning id")).rows[0].id;
 const recipe=await call('save_recipe',[JSON.stringify({code:'CT-T',name:'Công thức thử',kind:'product',effective_from:'2020-01-01',output_quantity:1,output_unit_id:unit}),JSON.stringify([{material_id:grain,quantity:1,unit_id:unit}]),randomUUID()],identities.admin);
 await call('publish_recipe',[recipe.version_id,1,rice,1,randomUUID()],identities.admin);
 const batch=(await db.query<{id:string}>("insert into production_batches(warehouse_id,produced_on,delivery_date,status) values($1,$2,$2,'posted') returning id",[kitchen,today])).rows[0].id;
 await db.query('insert into production_batch_lines(batch_id,product_id,recipe_version_id,main_quantity,extra_quantity,rejected_quantity) values($1,$2,$3,100,0,0)',[batch,rice,recipe.version_id]);
 const order=(await call('submit_order',[store,today,'AM',JSON.stringify([{product_id:rice,quantity:20}]),'Đơn thử ki-ốt',randomUUID()],seller)).order_id;
 assert.equal(Number((await day()).rice.find((row:Json)=>row.id===rice).arrived),20);
 await call('review_order',[order,1,true,'',randomUUID()],identities.admin);
 const {version}=(await db.query<{version:number}>('select version from customer_orders where id=$1',[order])).rows[0];
 await call('fulfill_order_delivery_settle',[order,version,'receivable',null,0,randomUUID()],identities.admin);
 const now=await result();assert.equal(now.rice_gross,'300000');assert.equal(now.rice_cost,null);assert.equal(now.complete,false);assert.equal(now.net,null,'an unknown cost is never shown as zero');
 await act('rice_move',{product_id:rice,kind:'waste',quantity:'2',reason:'hết hạn'},seller);
 const seen=await day();assert.equal(seen.rice.find((row:Json)=>row.id===rice).waste,'2');assert.equal(seen.orders.length,1);assert.equal((await result()).rice_gross,'300000');
 assert.equal((await result()).company_sales,'300000');
 const week=(await day(seller)).week;assert.equal(week.length,7);assert.equal(week[6].rice,'300000');assert.equal(week[6].own,(await result()).own);
});

test('a manager uses every tool of the kiosk, and nothing of the rest of the company',async()=>{
 await db.query("update auth.users set email='quanly@example.test',email_confirmed_at=now() where id=$1",[stranger]);await db.query('update profiles set enabled=false where id=$1',[stranger]);
 const manager=stranger,add={email:'quanly@example.test',name:'Quản lý thử'};
 await act('member_save',{...add,manager:true});
 const seen=await day(manager),full=await day();
 assert.equal(seen.role,'manager');assert.equal(seen.can_profit,true);assert.equal(seen.can_wage,true);assert.equal(seen.can_remit,false);assert.equal(seen.can_admin,false);assert.equal(seen.accounts,null,'no company cash accounts');
 assert.deepEqual(seen.fund,full.fund);assert.deepEqual(seen.vouchers,full.vouchers);
 // Only shifts already placed at this kiosk; the owner alone places them.
 const shift=full.shifts[0].id,place=(active:boolean,who=identities.admin)=>act('shifts',{shift_id:shift,active},who),before=full.shifts[0].here;
 await place(false);assert.equal((await day()).shifts.some((row:Json)=>row.id===shift),true);assert.equal((await day(manager)).shifts.some((row:Json)=>row.id===shift),false);
 await place(true);const mine=(await day(manager)).shifts;assert.deepEqual(mine,(await day()).shifts.filter((row:Json)=>row.here));assert.equal(mine.some((row:Json)=>row.id===shift),true);assert.equal(JSON.stringify(mine).includes('rate'),false,'no pay rates');
 await assert.rejects(place(false,manager),/OUTSIDE_KIOSK/);await place(before);
 const own=await result(today,today,manager),owners=await result();assert.equal(own.company_sales,null,'company total stays hidden');assert.deepEqual({...own,company_sales:0},{...owners,company_sales:0});
 // Owner tools, one of each.
 await act('item_save',{kind:'goods',name:'Trà đào',group:'Nước uống',unit:'Chai',price:'9000',min_stock:'0'},manager);const tea=await item('Trà đào');
 await act('item_save',{kind:'goods',id:tea.id,version:tea.version,name:'Trà đào',group:'Nước uống',unit:'Chai',price:'10000',min_stock:'0'},manager);assert.equal((await item('Trà đào')).price,'10000');
 await act('buy',{supplier:'Đại lý thử',fund:'cash',lines:[{item_id:tea.id,quantity:'2',amount:'8000'}]},manager);
 const bill=await sell([{item_id:tea.id,quantity:'1'}],'cash','10000',manager);await act('sale_void',{id:bill.id,reason:'nhầm'},manager);
 const old=(await db.query<{d:string}>("select ($1::date-5)::text d",[today])).rows[0].d,rent=await act('voucher',{category:'rent',amount:'100000',fund:'cash',month:today.slice(0,7)+'-01',spread:'1',note:''},manager,old);
 await act('voucher_void',{id:rent.id,reason:'nhập sai'},manager,old);
 await act('close',{counts:[],cash:'0',reason:'thử'},manager);await act('reopen',{},manager);
 // Handing money into the company cash book stays with the owner.
 const account=full.accounts.find((row:Json)=>row.kind==='cash').id,book=async()=>(await db.query('select count(*) n from cash_ledger')).rows[0],entries=await book();
 await assert.rejects(act('remit',{amount:'20000',fund:'cash',account_id:account},manager),/OUTSIDE_KIOSK/);assert.deepEqual(await book(),entries);
 // Accounts: a manager handles sellers, never managers or their own rights.
 await act('member_save',{email:'ban@example.test',name:'Người bán',can_profit:true},manager);assert.equal((await day(seller)).can_profit,true);
 await assert.rejects(act('member_save',{email:'ban@example.test',name:'Người bán',manager:true},manager),/MANAGER_BY_OWNER/);await assert.rejects(act('member_save',{...add,active:true},manager),/MANAGER_BY_OWNER/);
 await assert.rejects(act('member_save',{email:'ban@example.test',name:'Người bán',manager:true},seller),/OWNER_ONLY/);
 // Outside the kiosk nothing opens.
 await assert.rejects(call('submit_entry',['cash',today,{account_id:account,category:'other_in',amount:'1000',note:'thử'},null,randomUUID()],manager),/FORBIDDEN/);
 await assert.rejects(call('executive_finance_summary',[today,today],manager),/FORBIDDEN/);await assert.rejects(call('commercial_catalog',['stores',today,'','',0,25],manager),/FORBIDDEN/);
 for(const table of ['cash_ledger','employees','stores','customer_orders','bank_accounts','materials','attendance_shifts','entry_journal'])assert.equal(await asUser(db,manager,()=>db.query(`select * from ${table}`)).then(found=>found.rows.length,error=>/permission denied/.test(error.message)?0:-1),0,table);
 const other=(await db.query<{id:string}>("insert into stores(code,name) values('KHAC','Điểm khác') returning id")).rows[0].id;await assert.rejects(call('kiosk_shop_day',[other,today],manager),/FORBIDDEN/);
 // The owner takes the role back, or locks the account, at once.
 await act('member_save',{...add,manager:false});await assert.rejects(act('reopen',{},manager),/OWNER_ONLY/);assert.equal((await day(manager)).role,'seller');
 await act('member_save',{...add,active:false});await assert.rejects(day(manager),/FORBIDDEN/);
 await act('member_save',{email:'ban@example.test',name:'Người bán'});
});

test('page helpers: recipe price, month share, typed numbers, barcode and bank code',()=>{
 const costing=recipeCosting({out:'10',loss:'5',target:'60',lines:[{item_id:'a',quantity:'100'},{item_id:'b',quantity:'10'}]},10000,new Map([['a','120'],['b','1000']]));
 assert.equal(costing.cost,2310);assert.equal(costing.rate,0.769);assert.equal(costing.suggest,6000);
 assert.equal(recipeCosting({out:1,loss:0,target:0,lines:[{item_id:'x',quantity:1}]},1,new Map()).cost,null,'no price yet is not zero');
 const rent={category:'rent',direction:'out' as const,status:'posted' as const,month:'2027-01-01',spread:6,amount:'12000000'};
 assert.equal(monthShare(rent,'2026-12-31'),0);assert.equal(monthShare(rent,'2027-06-30'),2000000);assert.equal(monthShare(rent,'2027-07-01'),0);
 assert.equal(decimalInput('1.500'),'1500');assert.equal(decimalInput('0,25'),'0.25');assert.equal(decimalInput('-1'),'');assert.equal(wholeInput('12.000 đ'),'12000');
 const bars=code128('HR012')!;assert.equal(bars.reduce((a,b)=>a+b,0),(5+2)*11+13);assert.equal(code128('Trà'),null);
 assert.equal(transferQr(null,'1000','HD1'),null);assert.match(transferQr({bin:'970416',number:'123456',holder:'A B'},'15000','HD261229-002')!,/amount=15000&addInfo=KIOT\+HD261229\+002/);
});

test('the day shows the cash and transfers customers really paid, without touching any book',async()=>{
 const old=(await db.query<{d:string}>("select ($1::date-1)::text d",[today])).rows[0].d,see=async(date=today)=>takings((await day(seller,date)) as never);
 assert.equal((await see(old)).shown,null,'an empty day is not zero');
 const before=await see(),fund=(await day()).fund,must=(await day()).expected_cash,pnl=await result();
 const tea=await item('Trà đào'),bank=await sell([{item_id:tea.id,quantity:'1'}],'bank');
 assert.deepEqual((await see()).shown,before.shown,'waiting money is not received');await act('sale_cancel',{id:bank.id},seller);
 await assert.rejects(act('takings',{cash:'-1',bank:'0'},seller),/INVALID_MONEY/);await assert.rejects(act('takings',{cash:'1000'},seller),/INVALID_MONEY/);await assert.rejects(act('takings',{cash:'1',bank:'1'},identities.accountant),/FORBIDDEN|OWNER_ONLY/);
 await act('takings',{cash:'800000',bank:'355000'},seller);await act('takings',{cash:'700000',bank:'455000'},seller);
 assert.deepEqual((await see()).shown,{cash:700000,bank:455000});assert.equal((await day()).takings.who,'Người bán');
 assert.deepEqual((await day()).fund,fund);assert.equal((await day()).expected_cash,must);assert.deepEqual(await result(),pnl);
 await act('takings',{clear:true},seller);assert.deepEqual(await see(),before);
 await assert.rejects(asUser(db,identities.admin,()=>db.query('select * from kiosk_shop_takings')),/permission denied/);
 const account=(await db.query<{id:string}>("select id from bank_accounts where kind='cash' limit 1")).rows[0].id;
 await db.query("insert into payment_receipts(store_id,account_id,received_on,amount_vnd,status) values($1,$2,$3,1155000,'posted'),($1,$2,$3,9,'reversed')",[store,account,old]);
 assert.deepEqual((await day(seller,old)).rice_paid,{cash:'1155000',bank:'0'});
});

test('costs paid from the company cash book count for the kiosk, never touch its fund, and are paid back by profit',async()=>{
 const month='2026-01-01',at='2026-01-31',spend=(input:Json,user=identities.admin)=>act('voucher',{month,note:'',spread:'1',...input},user,'2026-01-10');
 const fund=(await day(identities.admin,at)).fund,before=await result(month,at),ledger=(await db.query<{n:number}>('select count(*)::int n from cash_ledger')).rows[0].n;
 const roof=await spend({category:'renovation',amount:'6000000',spread:'12',fund:'common',note:'Mái che thử'});await spend({category:'rent',amount:'12000000',spread:'6',fund:'common'});
 const after=await day(identities.admin,at);
 assert.deepEqual(after.fund,fund);assert.equal((await day(identities.admin,'2026-01-10')).expected_cash,'0');assert.equal((await db.query<{n:number}>('select count(*)::int n from cash_ledger')).rows[0].n,ledger);
 const now=await result(month,at);assert.equal(now.costs.rent,'2000000');assert.equal(now.costs.depreciation,'500000');assert.equal(Number(now.net),Number(before.net)-2500000);
 assert.equal((await result('2026-06-01','2026-06-30')).costs.rent,'2000000');const july=await result('2026-07-01','2026-07-31');assert.equal(july.costs.rent,undefined);assert.equal(july.costs.depreciation,'500000');
 // Still listed after the month it was entered in; never for a seller.
 assert.equal((await day(identities.admin,'2026-03-05')).invested.filter((row:Json)=>row.on==='2026-01-10').length,2);assert.equal((await day(seller)).invested,null);
 await assert.rejects(act('voucher',{category:'electricity',amount:'1000',fund:'common',note:''},seller),/OUTSIDE_KIOSK/);await assert.rejects(spend({category:'other_in',amount:'1000',fund:'common',note:'Thu'}),/INVALID_ENTRY/);
 const bill=await spend({category:'electricity',amount:'1000',fund:'none'});await act('voucher_pay',{id:bill.id,fund:'common'},identities.admin,'2026-01-11');assert.deepEqual((await day(identities.admin,at)).fund,fund);
 await act('voucher_void',{id:roof.id,reason:'Nhập thử'},identities.admin,'2026-01-10');assert.equal((await day(identities.admin,at)).invested.some((row:Json)=>row.id===roof.id),false);
});
test('payback adds each month\'s own share back before repaying, and a month without cost stays unknown',()=>{
 const row=(on:string,amount:string)=>({on,amount,month:on.slice(0,8)+'01'}) as never,month=(m:string,net:string|null)=>({month:m+'-01',to:m+'-28',result:{net,costs:{rent:'2000000',depreciation:'500000'}}});
 const data=payback([row('2027-01-10','18000000'),row('2027-02-20','2000000')],[month('2027-01','7500000'),month('2027-02','-500000')]);
 assert.deepEqual(data.months.map(m=>[m.before,m.after,m.left]),[[10000000,7500000,8000000],[2000000,-500000,8000000]]);assert.equal(data.earned,12000000);assert.equal(data.left,8000000);
 const blank=payback([row('2027-01-10','18000000')],[month('2027-01',null),month('2027-02','1000000')]);assert.equal(blank.left,null);assert.equal(blank.months[1].left,null);
});
