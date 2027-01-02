// Drives the kiosk shop in Chromium against the real migrations (PGlite) with synthetic data.
// Run after `npm run build`: npx tsx scripts/kiosk-shop-check.ts
import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';
import {build} from 'esbuild';import {chromium,type Page} from '@playwright/test';
import {asUser,database,identities} from '../tests/database-fixture';

type Json=Record<string,any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const out=path.resolve('../output/kiosk-shop-design');await fs.mkdir(out,{recursive:true});
await build({entryPoints:['tests/ui/kiosk-shop-fixture.tsx'],outfile:path.join(out,'fixture.js'),bundle:true,format:'iife',platform:'browser',jsx:'automatic',alias:{'next/navigation':path.resolve('tests/ui/router-shim.tsx'),'next/link':path.resolve('tests/ui/router-shim.tsx'),'next/image':path.resolve('tests/ui/image-shim.tsx')},define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_SUPABASE_URL':'"https://visual-fixture.supabase.co"','process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY':'"sb_publishable_visual_fixture_no_real_auth"'}});
async function cssFiles(folder:string):Promise<string[]>{return (await Promise.all((await fs.readdir(folder,{withFileTypes:true})).map(async entry=>entry.isDirectory()?cssFiles(path.join(folder,entry.name)):entry.name.endsWith('.css')?[path.join(folder,entry.name)]:[]))).flat();}
const css=(await Promise.all((await cssFiles('.next/static')).map(file=>fs.readFile(file,'utf8')))).join('\n').replaceAll(/url\([^)]*media\//g,'url(/media/'),script=await fs.readFile(path.join(out,'fixture.js'));

const db=await database(),one=async(sql:string,args:unknown[]=[])=>(await db.query<Json>(sql,args)).rows[0];
const call=async(name:string,args:unknown[],user:string)=>(await asUser(db,user,()=>db.query<Json>(`select public.${name}(${args.map((_,index)=>'$'+(index+1)).join(',')}) r`,args))).rows[0].r;
const store=(await one("select id from stores where code='DB09'")).id,today=(await one("select (now() at time zone 'Asia/Ho_Chi_Minh')::date::text d")).d;
await db.query("update stores set name='KI ỐT' where id=$1",[store]);
await db.query("update auth.users set email='nguoiban@example.test',email_confirmed_at=now() where id=$1",[identities.b]);
await db.query("insert into bank_accounts(code,name,kind) values('TM','Tiền mặt','cash') on conflict do nothing");
await db.query("insert into bank_accounts(code,name,kind,bank_bin,account_number,account_holder) values('NH','Ngân hàng thử','bank','970416','000000001','TAI KHOAN THU')");
// Rice: ten products, recipes, kitchen stock, one order delivered and one on its way.
const unit=(await one("insert into material_units(code,name,dimension) values('g-t','g','mass') returning id")).id,grain=(await one("insert into materials(code,name,usage_unit_id,purchase_unit_id) values('GAO-T','Gạo thử',$1,$1) returning id",[unit])).id,kitchen=(await one("insert into warehouses(code,name,kind) values('BEP-T','Bếp thử','ingredient') returning id")).id;
await db.query("insert into material_prices(material_id,basis_unit_id,amount,effective_from,verification) values($1,$2,5000,'2020-01-01','verified')",[grain,unit]);
await db.query('insert into store_users(store_id,user_id) values($1,$2)',[store,identities.a]);
const rice:string[]=[];for(const [index,name] of ['Cơm cuộn','Cơm cuộn chiên','Cơm nắm gà teriyaki','Cơm nắm cá ngừ mayo','Cơm nắm gà phô mai','Cơm nắm bò viên sốt bơ tỏi'].entries()){
 const id=(await one("insert into products(code,name,sale_unit,published) values($1,$2,$3,true) returning id",['CN-0'+(index+1),name,index<2?'Hộp':'Phần'])).id;rice.push(id);
 await db.query("insert into product_prices(product_id,price_vnd,effective_from,evidence) values($1,15000,'2020-01-01','Giá thử')",[id]);
 const recipe=await call('save_recipe',[{code:'CT-'+index,name:'Công thức '+index,kind:'product',effective_from:'2020-01-01',output_quantity:1,output_unit_id:unit},JSON.stringify([{material_id:grain,quantity:1,unit_id:unit}]),randomUUID()],identities.admin);await call('publish_recipe',[recipe.version_id,1,id,1,randomUUID()],identities.admin);
 const batch=(await one("insert into production_batches(warehouse_id,produced_on,delivery_date,status) values($1,$2,$2,'posted') returning id",[kitchen,today])).id;await db.query('insert into production_batch_lines(batch_id,product_id,recipe_version_id,main_quantity,extra_quantity,rejected_quantity) values($1,$2,$3,200,0,0)',[batch,id,recipe.version_id]);}
const order=(await call('submit_order',[store,today,'AM',JSON.stringify(rice.map((product_id,index)=>({product_id,quantity:12+index}))),'',randomUUID()],identities.a)).order_id;await call('review_order',[order,1,true,'',randomUUID()],identities.admin);
await call('fulfill_order_delivery_settle',[order,(await one('select version from customer_orders where id=$1',[order])).version,'receivable',null,0,randomUUID()],identities.admin);
await call('submit_order',[store,today,'PM',JSON.stringify([{product_id:rice[1],quantity:10}]),'',randomUUID()],identities.a);

await db.query("insert into payment_receipts(store_id,account_id,received_on,amount_vnd,status) select $1,id,$2::date-1,1155000,'posted' from bank_accounts where kind='cash' limit 1",[store,today]);
let user=identities.admin,offline=false;
const server=http.createServer(async(request,response)=>{
 const url=new URL(request.url!,'http://localhost');
 if(url.pathname==='/')return response.setHeader('content-type','text/html; charset=utf-8').end(`<!doctype html><html lang="vi"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><body><div id="root"></div><script>window.fixture=${JSON.stringify({user,store,seller:user!==identities.admin})}</script><script src="/fixture.js"></script></body></html>`);
 if(url.pathname==='/fixture.js')return response.end(script);
 if(url.pathname==='/logo-chifaa.png')return response.end(await fs.readFile('public/logo-chifaa.png'));
 if(url.pathname.startsWith('/media/')){const file=path.join('.next/static/media',path.basename(url.pathname));return response.end(await fs.readFile(file).catch(()=>''));}
 response.statusCode=404;response.end();
}).listen(0);
const address=`http://localhost:${(server.address() as {port:number}).port}/`,problems:string[]=[];
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
async function open(width:number,height:number){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:width<600?2:1});
 page.setDefaultTimeout(6000);page.on('pageerror',error=>problems.push(error.message));page.on('console',message=>{if(message.type()==='error'&&!/404|Failed to load/.test(message.text()))problems.push(message.text());});
 await page.addInitScript(()=>{window.print=()=>{(window as unknown as {printed:string[]}).printed=[...((window as unknown as {printed:string[]}).printed??[]),document.querySelector('.ks-sheet')?.textContent??''];if(!(window as unknown as {hold?:boolean}).hold)setTimeout(()=>window.dispatchEvent(new Event('afterprint')),50);};});
 await page.route('https://img.vietqr.io/**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="540" height="640"><rect width="540" height="640" fill="#eef2f6"/><text x="270" y="330" text-anchor="middle" font-size="40">VietQR</text></svg>'}));
 let queue=Promise.resolve();
 await page.route('https://visual-fixture.supabase.co/**',async route=>{
  const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},request=route.request();if(request.method()==='OPTIONS')return route.fulfill({headers:cors});
  const name=new URL(request.url()).pathname.match(/\/rpc\/(\w+)$/)?.[1];if(!name?.startsWith('kiosk_shop'))return route.fulfill({json:[],headers:cors});
  const input=JSON.parse(request.postData()||'{}') as Json;
  queue=queue.then(async()=>{try{const keys=Object.keys(input),{rows}=await asUser(db,user,()=>db.query<Json>(`select public.${name}(${keys.map((key,index)=>`${key}=>$${index+1}`).join(',')}) r`,keys.map(key=>input[key])));
   // The answer is lost on the way back: saved, but the screen cannot know.
   if(offline&&name==='kiosk_shop_action'){offline=false;await route.abort();return;}
   await route.fulfill({json:rows[0].r,headers:cors});
  }catch(error){const e=error as {code?:string;message:string};await route.fulfill({status:400,json:{code:e.code,message:e.message},headers:cors});}});await queue;
 });
 await page.goto(address);await page.locator('.ks-page').waitFor();return page;
}
const shot=async(page:Page,name:string,full=true)=>{await page.waitForTimeout(250);await page.screenshot({path:path.join(out,name+'.png'),fullPage:full});},button=(page:Page,name:string|RegExp)=>page.getByRole('button',{name,exact:typeof name==='string'}).last();
const field=(page:Page,label:string)=>page.getByRole('dialog').last().locator('label',{hasText:label}).first(),fill=(page:Page,label:string,value:string)=>field(page,label).locator('input').fill(value),pick=(page:Page,label:string,value:string)=>field(page,label).locator('select').selectOption({label:value});
const save=async(page:Page,name:string)=>{await page.getByRole('dialog').last().getByRole('button',{name,exact:true}).click();await page.getByRole('dialog').first().waitFor({state:'detached',timeout:5000}).catch(async error=>{throw new Error(`${name}: ${await page.locator('.ks-err').last().textContent()} ${error}`);});};
const tab=(page:Page,name:string)=>page.getByRole('tab',{name,exact:true}).click(),fits=async(page:Page,where:string)=>{const wide=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);if(wide>1)problems.push(`${where}: tràn ngang ${wide}px`);};
try{
 const page=await open(1366,768);
 await tab(page,'Công thức món');await button(page,'Thêm nguyên liệu').click();await fill(page,'Tên nguyên liệu','Trà đen');await save(page,'Thêm nguyên liệu');
 await button(page,'Thêm nguyên liệu').click();await fill(page,'Tên nguyên liệu','Ly nhựa');await pick(page,'Đơn vị trong công thức','cái');await save(page,'Thêm nguyên liệu');
 for(const [name,quantity,amount] of [['Trà đen (g)','500','60000'],['Ly nhựa (cái)','50','50000']]){await button(page,'Nhập nguyên liệu').click();await fill(page,'Nhà cung cấp','Chợ thử');await pick(page,'Mặt hàng',name);await fill(page,'Số lượng nhập',quantity);await fill(page,'Tổng tiền hàng',amount);await save(page,'Lưu phiếu nhập');}
 await button(page,'Tạo món mới').click();const recipe=page.getByRole('dialog');await recipe.getByLabel('Tên món').fill('Trà tắc');await recipe.getByLabel('Định lượng Trà đen').fill('100');await recipe.getByRole('button',{name:'Thêm nguyên liệu vào công thức'}).click();await recipe.getByLabel('Định lượng Ly nhựa').fill('10');await recipe.getByLabel('Giá công bố bán').fill('10000');
 await recipe.getByText('78%').waitFor();await shot(page,'cong-thuc',false);await save(page,'Công bố bán');await button(page,'Làm món').click();await fill(page,'Số phần làm ra','20');await save(page,'Ghi đã làm');await shot(page,'cong-thuc-mon');
 await tab(page,'Hàng riêng & kho');for(const [name,price] of [['Nước suối 500 ml','7000'],['Xúc xích nướng','15000']]){await button(page,'Thêm món mua sẵn').click();await fill(page,'Tên món',name);await fill(page,'Giá bán',price);await save(page,'Thêm món');}
 for(const [name,quantity,amount,fund] of [['Nước suối 500 ml (Cái)','24','84000','Tiền mặt'],['Xúc xích nướng (Cái)','10','90000','Chưa trả, ghi nợ']]){await button(page,'Nhập hàng').click();await fill(page,'Nhà cung cấp','Đại lý thử');await pick(page,'Mặt hàng',name);await fill(page,'Số lượng nhập',quantity);await fill(page,'Tổng tiền hàng',amount);await pick(page,'Thanh toán',fund);await save(page,'Lưu phiếu nhập');}
 await shot(page,'kho');
 await button(page,'Bán hàng POS').click();await page.locator('#p-tiles button').first().waitFor();const tile=(name:string)=>page.locator('#p-tiles button',{hasText:name});
 await tile('Nước suối').click();await tile('Nước suối').click();await tile('Cơm nắm gà teriyaki').click();await shot(page,'pos',false);await fits(page,'pos');
 offline=true;await button(page,'Tiền mặt').click();await button(page,'50.000').click();await shot(page,'thu-tien',false);await button(page,'Hoàn tất').click();await page.getByText('chưa chắc đã lưu').first().waitFor();await button(page,'Hoàn tất').click();await page.getByRole('dialog',{name:'Thối lại 21.000 đ'}).waitFor();
 assert.equal((await one("select count(*)::int n from kiosk_shop_sales")).n,1,'a lost answer is sent again without a second bill');await shot(page,'hoa-don',false);
 await button(page,'In hóa đơn').click();await page.waitForFunction(()=>((window as unknown as {printed?:string[]}).printed??[]).length===1);await button(page,'In 3 tem').click();await page.waitForFunction(()=>((window as unknown as {printed?:string[]}).printed??[]).length===2);
 const printed=await page.evaluate(()=>(window as unknown as {printed:string[]}).printed);assert.match(printed[0],/PHIẾU TÍNH TIỀN[\s\S]*29\.000/);assert.match(printed[1],/3\/3/);
 // The paper itself: one receipt page, one page a label, at the printer's own size.
 await page.evaluate(()=>{(window as unknown as {hold:boolean}).hold=true;});for(const [name,file,size] of [['In hóa đơn','in-phieu',/MediaBox \[0 0 22[67]/g],['In 3 tem','in-tem',/MediaBox \[0 0 14[12]\S* 8[45]/g]] as const){await button(page,name).click();await page.waitForTimeout(450);const pdf=await page.pdf({preferCSSPageSize:true,path:path.join(out,file+'.pdf')});assert.equal((pdf.toString('latin1').match(size)??[]).length,file==='in-tem'?3:1,file+': '+pdf.toString('latin1').match(/MediaBox[^\]]*/g));await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));}await button(page,'Xong').click();
 await tile('Xúc xích').click();await button(page,'Chuyển khoản').click();await page.getByRole('dialog',{name:'Khách quét mã để trả'}).waitFor();await page.waitForTimeout(400);await shot(page,'chuyen-khoan',false);
 assert.match(await page.locator('.ks-qrimg').getAttribute('src')??'',/970416-000000001-compact2\.png\?amount=15000&addInfo=KIOT\+HD\d{6}\+002/);
 await button(page,'Tiền đã vào').click();await button(page,'Xác nhận tiền đã vào').click();await page.getByRole('dialog',{name:'Đã thanh toán 15.000 đ'}).waitFor();await button(page,'Xong').click();
 await button(page,/^Hóa đơn/).click();await shot(page,'danh-sach-hoa-don',false);await button(page,'Đóng hộp thoại').click();await button(page,'Quản lý ki-ốt').click();
 await tab(page,'Nhận chuyển khoản');await shot(page,'nhan-chuyen-khoan');
 await tab(page,'Thu chi');for(const [kind,amount,fund] of [['Tiền điện','410000','Chưa trả, mới có hóa đơn'],['Dụng cụ, văn phòng','90000','Tiền mặt']]){await button(page,'Ghi chi').click();await pick(page,'Khoản chi',kind);await fill(page,'Số tiền',amount);await pick(page,'Thanh toán',fund);await save(page,'Lưu phiếu chi');}
 await button(page,'Thêm tài sản').click();await fill(page,'Số tiền','6000000');await pick(page,'Thanh toán','Chuyển khoản');await fill(page,'Nội dung','Tủ mát');await save(page,'Lưu phiếu chi');
 const funds=await page.locator('.ks-page').getByText('Quỹ chuyển khoản ki-ốt').locator('..').textContent();await button(page,'Ghi chi').click();await pick(page,'Khoản chi','Thuê mặt bằng');await fill(page,'Số tiền','12000000');await pick(page,'Thanh toán','Đã chi từ Sổ quỹ chung');await shot(page,'chi-tu-quy-chung',false);await save(page,'Lưu phiếu chi');await button(page,'Ghi chi').click();await pick(page,'Khoản chi','Sửa sang, cải tạo lớn');await fill(page,'Số tiền','1200000');await pick(page,'Thanh toán','Chưa trả, mới có hóa đơn');await fill(page,'Nội dung','Mái che thử');await save(page,'Lưu phiếu chi');await page.getByText('Sổ quỹ chung',{exact:true}).first().waitFor();assert.equal(await page.locator('.ks-page').getByText('Quỹ chuyển khoản ki-ốt').locator('..').textContent(),funds,'the kiosk fund does not move');await shot(page,'thu-chi');
 await tab(page,'Cơm nắm');await button(page,'Ghi hàng hủy').click();await save(page,'Ghi hủy');await shot(page,'com-nam');
 await tab(page,'Chấm công');await button(page,'Thêm người bán').click();await fill(page,'Email Google','NguoiBan@example.test');await fill(page,'Tên hiện trên hóa đơn','Người bán thử');await save(page,'Lưu người bán');await shot(page,'cham-cong');
 await tab(page,'Máy in');await shot(page,'may-in');await tab(page,'Lãi lỗ');await page.locator('.ks-pl').waitFor();await page.getByText('Còn phải thu hồi').first().waitFor();await page.getByText('Trong đó 1.200.000 đ chưa trả').waitFor();await shot(page,'lai-lo');await fits(page,'lãi lỗ');
 await tab(page,'Chốt ngày');await page.getByLabel('Đếm được Nước suối 500 ml').fill('21');await page.getByLabel('Tiền mặt đếm được').fill('1000');await shot(page,'chot-ngay');await button(page,/^Chốt ngày \d/).click();await page.getByText('Tiền mặt dư').first().waitFor();
 await page.getByLabel('Lý do nếu lệch tiền').fill('Chủ ứng tiền nhập hàng');await button(page,/^Chốt ngày \d/).click();await button(page,'Mở lại ngày').waitFor();await button(page,'Mở lại ngày').click();await page.getByLabel('Tiền mặt đếm được').waitFor();
 await tab(page,'Tổng quan');await page.getByText('Tự cộng từ hóa đơn POS đã thu.').waitFor();await shot(page,'thuc-nhan-hoa-don');await button(page,'Nhập số thực nhận').click();await fill(page,'Tiền mặt thực nhận','700000');await fill(page,'Tiền chuyển khoản','455000');await save(page,'Lưu số thực nhận');await page.getByText('1.155.000 đ').first().waitFor();await button(page,'Sửa số đã nhập').waitFor();
 await tab(page,'Tổng quan');await page.waitForTimeout(400);await shot(page,'tong-quan');await page.setViewportSize({width:1366,height:900});const before=await page.evaluate(date=>{const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);},today);await page.getByLabel('Ngày đang xem').fill(before);await page.getByText('Chưa có hóa đơn POS.').waitFor();await page.waitForTimeout(6000);await shot(page,'thuc-nhan-chua-nhap',false);await fits(page,'tổng quan');await page.close();
 user=identities.b;
 const phone=await open(390,844);await shot(phone,'dt-tong-quan');await fits(phone,'dt tổng quan');assert.equal(await phone.getByText('Lãi ki-ốt').count(),0,'a seller sees no profit');assert.equal(await phone.getByText('Tổng doanh thu CHIFAA').count(),0);
 const bar=(name:string)=>phone.locator('#ks-bar button',{hasText:name}).click();await bar('Đơn cơm');await shot(phone,'dt-com');await fits(phone,'dt cơm');await bar('Tồn kho');await shot(phone,'dt-kho');await fits(phone,'dt kho');
 await bar('Thêm');await shot(phone,'dt-them',false);await button(phone,'Chốt ngày').click();await shot(phone,'dt-chot');await fits(phone,'dt chốt');await bar('Thêm');await button(phone,'Thu chi').click();await shot(phone,'dt-thu-chi');await fits(phone,'dt thu chi');
 await bar('Bán hàng');await phone.locator('#p-tiles button',{hasText:'Trà tắc'}).click();await shot(phone,'dt-pos',false);await fits(phone,'dt pos');await phone.locator('#p-mini').click();await shot(phone,'dt-gio',false);await button(phone,'Tiền mặt').click();await shot(phone,'dt-thu-tien',false);await button(phone,'Hoàn tất').click();await phone.getByRole('dialog',{name:'Đã thanh toán 10.000 đ'}).waitFor();await shot(phone,'dt-hoa-don',false);
 assert.equal((await one("select cashier from kiosk_shop_sales order by created_at desc limit 1")).cashier,'Người bán thử');
 // The owner makes the same person manager of the kiosk; their phone then has every tool.
 await phone.close();user=identities.admin;const owner=await open(1366,768);await tab(owner,'Chấm công');await button(owner,'Sửa quyền').click();assert.equal(await field(owner,'Xem tiền công').count(),1);await pick(owner,'Vai trò','Quản lý ki-ốt, dùng mọi tính năng của ki-ốt');assert.equal(await field(owner,'Xem tiền công').count(),0);await shot(owner,'quan-ly-chon',false);await save(owner,'Lưu người bán');await owner.getByRole('cell',{name:'Quản lý ki-ốt'}).waitFor();await shot(owner,'quan-ly-danh-sach');await owner.close();
 user=identities.b;const manager=await open(390,844),go=async(name:string)=>{await manager.locator('#ks-bar button',{hasText:'Thêm'}).click();await button(manager,name).click();};
 await shot(manager,'ql-tong-quan');await manager.getByText('Tiền thực nhận hôm nay').evaluate(node=>window.scrollTo(0,node.getBoundingClientRect().top+window.scrollY-90));await shot(manager,'ql-thuc-nhan',false);await fits(manager,'ql tổng quan');assert.equal(await manager.getByText('Tổng doanh thu CHIFAA').count(),0);
 await manager.locator('#ks-bar button',{hasText:'Tồn kho'}).click();await manager.locator('tr',{hasText:'Nước suối 500 ml'}).getByRole('button',{name:'Sửa',exact:true}).click();await fill(manager,'Giá bán','8000');await save(manager,'Lưu');await manager.getByText('8.000').first().waitFor();
 await go('Thu chi');await button(manager,'Ghi thu').waitFor();assert.equal(await button(manager,'Nộp về quỹ chung').count(),0,'the company cash book stays closed');await shot(manager,'ql-thu-chi');await fits(manager,'ql thu chi');
 await go('Chấm công');await button(manager,'Thêm người bán').waitFor();assert.equal(await button(manager,'Sửa quyền').count(),0,'a manager cannot change a manager');await shot(manager,'ql-cham-cong');await fits(manager,'ql chấm công');await go('Lãi lỗ');await manager.locator('.ks-pl').waitFor();await manager.getByText('Còn phải thu hồi').first().waitFor();await shot(manager,'ql-lai-lo');await fits(manager,'ql lãi lỗ');
}finally{await browser.close();server.close();await db.close();}
console.log('Lỗi:',problems);assert.deepEqual(problems,[]);console.log('Đạt. Ảnh ở',out);
