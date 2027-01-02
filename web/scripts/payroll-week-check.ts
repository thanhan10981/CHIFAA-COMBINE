// Drives "Trả lương tuần" in Chromium against the real migrations (PGlite) with synthetic data.
// Run after `npm run build`: npx tsx scripts/payroll-week-check.ts
import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';
import {build} from 'esbuild';import {chromium} from '@playwright/test';
import {asUser,database,identities} from '../tests/database-fixture';
type Json=Record<string,any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const out=path.resolve('../output/payroll-week-design');await fs.mkdir(out,{recursive:true});
await build({entryPoints:['tests/ui/cash-deposit-fixture.tsx'],outfile:path.join(out,'fixture.js'),bundle:true,format:'iife',platform:'browser',jsx:'automatic',alias:{'next/navigation':path.resolve('tests/ui/router-shim.tsx'),'next/link':path.resolve('tests/ui/router-shim.tsx'),'next/image':path.resolve('tests/ui/image-shim.tsx')},define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_SUPABASE_URL':'"https://visual-fixture.supabase.co"','process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY':'"sb_publishable_visual_fixture_no_real_auth"'}});
async function cssFiles(folder:string):Promise<string[]>{return (await Promise.all((await fs.readdir(folder,{withFileTypes:true})).map(async entry=>entry.isDirectory()?cssFiles(path.join(folder,entry.name)):entry.name.endsWith('.css')?[path.join(folder,entry.name)]:[]))).flat();}
// The global sheet is the largest and loads first, as in the real page.
const css=(await Promise.all((await cssFiles('.next/static')).map(file=>fs.readFile(file,'utf8')))).sort((a,b)=>b.length-a.length).join('\n').replaceAll(/url\([^)]*media\//g,'url(/media/'),script=await fs.readFile(path.join(out,'fixture.js'));
const db=await database(),user=identities.admin,one=async(sql:string,args:unknown[]=[])=>(await db.query<Json>(sql,args)).rows[0];
const submit=async(action:string,day:string,input:Json)=>(await asUser(db,user,()=>db.query<Json>('select public.submit_entry($1,$2,$3,null,$4) r',[action,day,{note:'Phiếu thử',...input},randomUUID()]))).rows[0].r;
const department=(await one("insert into departments(code,name,hourly_rate_vnd) values('SX','Sản xuất',25000) on conflict(code) do update set hourly_rate_vnd=25000 returning id")).id,fund=(await one("insert into bank_accounts(code,name,kind) values('TM','Tiền mặt','cash') returning id")).id;
// The week around New Year is paid after the month ends; earlier weeks were typed as ordinary advances.
for(const [code,name,days] of [['NVA','Nhân viên A',[1,2,3,4,7,8,9,10,11,15,16,17,18,21,22,23,24,25,29,30,31]],['NVB','Nhân viên B',[1,2,3]]] as [string,string,number[]][]){
 const id=(await one('insert into employees(code,name,department_id) values($1,$2,$3) returning id',[code,name,department])).id;
 for(const day of days){const date=`2026-12-${String(day).padStart(2,'0')}`;await submit('attendance',date,{employee_id:id,starts_at:`${date}T07:00:00+07:00`,ends_at:`${date}T14:00:00+07:00`,break_minutes:'0',daily:'0',support:'0',advance:'0',deduction:'0'});}
 if(code==='NVA')for(const [day,amount] of [['05','700000'],['11','875000'],['18','700000'],['25','875000']])await submit('payroll_advance',`2026-12-${day}`,{employee_id:id,account_id:fund,amount,payroll_month:'2026-12-01',note:'Ứng lương thử'});
}
const server=http.createServer(async(request,response)=>{const url=new URL(request.url!,'http://localhost');
 if(url.pathname==='/')return response.setHeader('content-type','text/html; charset=utf-8').end(`<!doctype html><html lang="vi"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><body><div id="root"></div><script>window.fixture=${JSON.stringify({user,module:'payroll'})}</script><script src="/fixture.js"></script></body></html>`);
 if(url.pathname==='/fixture.js')return response.end(script);
 if(url.pathname==='/logo-chifaa.png')return response.end(await fs.readFile('public/logo-chifaa.png'));
 if(url.pathname.startsWith('/media/'))return response.end(await fs.readFile(path.join('.next/static/media',path.basename(url.pathname))).catch(()=>''));
 response.statusCode=404;response.end();}).listen(0);
const problems:string[]=[],browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try{for(const [width,height] of [[1366,900],[390,844]]){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2});page.setDefaultTimeout(6000);page.on('pageerror',error=>problems.push(error.message));
 let queue=Promise.resolve();
 await page.route('https://visual-fixture.supabase.co/**',async route=>{const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},request=route.request();if(request.method()==='OPTIONS')return route.fulfill({headers});
  const url=new URL(request.url()),name=url.pathname.match(/\/rpc\/(\w+)$/)?.[1];
  queue=queue.then(async()=>{try{
   if(!name){const table=url.pathname.split('/').pop(),sql=table==='cash_ledger'?`select * from cash_ledger where effective and reverses_id is null${url.searchParams.get('note')?" and note like 'opening:%'":''} order by occurred_on`:table==='expense_categories'?'select code,name,report_bucket from expense_categories where active':'';await route.fulfill({json:sql?JSON.parse(JSON.stringify((await db.query(sql)).rows.map((row:any)=>row.occurred_on?{...row,occurred_on:row.occurred_on.toISOString().slice(0,10),amount_vnd:String(row.amount_vnd)}:row))):[],headers});return;} // eslint-disable-line @typescript-eslint/no-explicit-any
   const input=JSON.parse(request.postData()||'{}') as Json,keys=Object.keys(input),{rows}=await asUser(db,user,()=>db.query<Json>(`select public.${name}(${keys.map((key,i)=>`${key}=>$${i+1}`).join(',')}) r`,keys.map(key=>input[key])));await route.fulfill({json:rows[0].r,headers});
  }catch(error){const e=error as {code?:string;message:string};await route.fulfill({status:400,json:{code:e.code??'X',message:e.message},headers});}});await queue;});
 await page.goto(`http://localhost:${(server.address() as {port:number}).port}/?date=2026-12-01`);
 const shot=(name:string)=>page.screenshot({path:path.join(out,`${name}-${width}.png`)}),dialog=page.getByRole('dialog'),report=page.locator('.payroll-report');
 const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflows');
 const pay=async(name:string,amount:string,picture:string)=>{await page.getByRole('button',{name:'Trả lương tuần'}).click();await dialog.getByLabel('Nhân viên nhận lương tuần').selectOption({label:name});await dialog.getByText(amount+' đ').first().waitFor();await shot(picture);const box=await dialog.evaluate(e=>[e.getBoundingClientRect().left,e.getBoundingClientRect().right]);assert.ok(box[0]>=0&&box[1]<=width,String(box));await dialog.getByRole('button',{name:'Trả '+amount}).click();await dialog.waitFor({state:'detached'});await report.locator('tr',{hasText:name.split(' · ')[0]}).locator('td').last().getByText('0 đ',{exact:true}).waitFor();};
 const line=report.locator('tr',{hasText:'Nhân viên A'});await line.getByText('525.000 đ').waitFor();await shot('truoc');await fits();
 await pay('Nhân viên A · NVA','525.000','phieu-tuan');await page.waitForTimeout(700);await report.scrollIntoViewIfNeeded();await shot('sau');await fits();
 const voucher=page.locator('.payroll-advances-section tr',{hasText:'Lương tuần 28/12'});assert.equal(await voucher.getByRole('button',{name:'Sửa dòng'}).count(),0);
 await page.getByRole('button',{name:'Trả lương tuần'}).click();await dialog.getByLabel('Nhân viên nhận lương tuần').selectOption({label:'Nhân viên A · NVA'});await dialog.getByText('Đã trả đủ, không còn').waitFor();await shot('da-tra-du');await dialog.getByRole('button',{name:'Đóng',exact:true}).last().click();
 // A posted month settles the whole line instead.
 const posted=await submit('payroll','2026-12-31',{expected:(await one('select private.entry_payroll_version($1) v',['2026-12-01'])).v});await page.reload();await line.waitFor();
 await pay('Nhân viên B · NVB','525.000','thang-da-chot');
 const wage=(await one("select id from entry_journal where action='wage_payment' order by created_at desc limit 1")).id;
 for(const id of [wage,posted.journal_id])await asUser(db,user,()=>db.query('select public.delete_entry($1,$2)',[id,randomUUID()]));
 await page.reload();await voucher.getByRole('button',{name:'Xóa dòng'}).click();await dialog.getByRole('button',{name:'Xóa',exact:true}).click();await dialog.waitFor({state:'detached'});await line.getByText('525.000 đ').waitFor();
 await page.close();
}console.log('Lỗi:',JSON.stringify(problems));assert.equal(problems.length,0);}finally{await browser.close();server.close();await db.close();}
