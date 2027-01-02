// Drives "Nộp tiền mặt vào ngân hàng" in Chromium against the real migrations (PGlite) with synthetic data.
// Run after `npm run build`: npx tsx scripts/cash-deposit-check.ts
import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import fs from 'node:fs/promises';import http from 'node:http';import path from 'node:path';
import {build} from 'esbuild';import {chromium} from '@playwright/test';
import {asUser,database,identities} from '../tests/database-fixture';
type Json=Record<string,any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const out=path.resolve('../output/cash-deposit-design');await fs.mkdir(out,{recursive:true});
await build({entryPoints:['tests/ui/cash-deposit-fixture.tsx'],outfile:path.join(out,'fixture.js'),bundle:true,format:'iife',platform:'browser',jsx:'automatic',alias:{'next/navigation':path.resolve('tests/ui/router-shim.tsx'),'next/link':path.resolve('tests/ui/router-shim.tsx'),'next/image':path.resolve('tests/ui/image-shim.tsx')},define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_SUPABASE_URL':'"https://visual-fixture.supabase.co"','process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY':'"sb_publishable_visual_fixture_no_real_auth"'}});
async function cssFiles(folder:string):Promise<string[]>{return (await Promise.all((await fs.readdir(folder,{withFileTypes:true})).map(async entry=>entry.isDirectory()?cssFiles(path.join(folder,entry.name)):entry.name.endsWith('.css')?[path.join(folder,entry.name)]:[]))).flat();}
// The global sheet is the largest and loads first, as in the real page.
const css=(await Promise.all((await cssFiles('.next/static')).map(file=>fs.readFile(file,'utf8')))).sort((a,b)=>b.length-a.length).join('\n').replaceAll(/url\([^)]*media\//g,'url(/media/'),script=await fs.readFile(path.join(out,'fixture.js'));
const db=await database(),user=identities.admin,one=async(sql:string,args:unknown[]=[])=>(await db.query<Json>(sql,args)).rows[0];
const {today,before}=await one("select d::text today,(d-1)::text before from (select (now() at time zone 'Asia/Ho_Chi_Minh')::date d) x");
const enter=(day:string,input:Json)=>asUser(db,user,()=>db.query('select public.submit_entry($1,$2,$3,null,$4)',['cash',day,input,randomUUID()]));
for(const [code,name,kind,amount] of [['TM','Tiền mặt','cash','4200000'],['NH','Ngân hàng','bank','10500000']]){const id=(await one('insert into bank_accounts(code,name,kind) values($1,$2,$3) returning id',[code,name,kind])).id;await enter(before,{account_id:id,category:'opening',amount,note:'Số dư thử'});if(kind==='cash')await enter(today,{account_id:id,category:'other_in',amount:'850000',note:'Khoản thu thử'});}
const server=http.createServer(async(request,response)=>{const url=new URL(request.url!,'http://localhost');
 if(url.pathname==='/')return response.setHeader('content-type','text/html; charset=utf-8').end(`<!doctype html><html lang="vi"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><body><div id="root"></div><script>window.fixture=${JSON.stringify({user})}</script><script src="/fixture.js"></script></body></html>`);
 if(url.pathname==='/fixture.js')return response.end(script);
 if(url.pathname==='/logo-chifaa.png')return response.end(await fs.readFile('public/logo-chifaa.png'));
 if(url.pathname.startsWith('/media/'))return response.end(await fs.readFile(path.join('.next/static/media',path.basename(url.pathname))).catch(()=>''));
 response.statusCode=404;response.end();}).listen(0);
const problems:string[]=[],browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
const balances=async()=>Object.fromEntries((await db.query<Json>("select a.kind,sum(case direction when 'in' then amount_vnd else -amount_vnd end)::text b from cash_ledger l join bank_accounts a on a.id=l.account_id where effective group by 1")).rows.map(row=>[row.kind,row.b]));
try{for(const [width,height] of [[1366,900],[390,844]]){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2});page.setDefaultTimeout(6000);page.on('pageerror',error=>problems.push(error.message));
 let queue=Promise.resolve();
 await page.route('https://visual-fixture.supabase.co/**',async route=>{const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},request=route.request();if(request.method()==='OPTIONS')return route.fulfill({headers});
  const url=new URL(request.url()),name=url.pathname.match(/\/rpc\/(\w+)$/)?.[1];
  queue=queue.then(async()=>{try{
   if(!name){const table=url.pathname.split('/').pop(),sql=table==='cash_ledger'?`select * from cash_ledger where effective and reverses_id is null${url.searchParams.get('note')?" and note like 'opening:%'":''} order by occurred_on`:table==='expense_categories'?'select code,name,report_bucket from expense_categories where active':'';await route.fulfill({json:sql?JSON.parse(JSON.stringify((await db.query(sql)).rows.map((row:any)=>row.occurred_on?{...row,occurred_on:row.occurred_on.toISOString().slice(0,10),amount_vnd:String(row.amount_vnd)}:row))):[],headers});return;} // eslint-disable-line @typescript-eslint/no-explicit-any
   const input=JSON.parse(request.postData()||'{}') as Json,keys=Object.keys(input),{rows}=await asUser(db,user,()=>db.query<Json>(`select public.${name}(${keys.map((key,i)=>`${key}=>$${i+1}`).join(',')}) r`,keys.map(key=>input[key])));await route.fulfill({json:rows[0].r,headers});
  }catch(error){const e=error as {code?:string;message:string};await route.fulfill({status:400,json:{code:e.code??'X',message:e.message},headers});}});await queue;});
 await page.goto(`http://localhost:${(server.address() as {port:number}).port}/`);
 const start=await balances(),shot=(name:string)=>page.screenshot({path:path.join(out,`${name}-${width}.png`)});
 await page.getByRole('button',{name:'Nộp tiền vào ngân hàng'}).click();const dialog=page.getByRole('dialog');
 await dialog.getByLabel('Số tiền').fill('99000000');await dialog.getByRole('button',{name:'Lưu',exact:true}).click();await page.getByText('Số tiền nộp lớn hơn tiền mặt').first().waitFor();await shot('qua-so-du');assert.deepEqual(await balances(),start);
 await dialog.getByLabel('Số tiền').fill('3000000');await dialog.getByText('Sau khi nộp').waitFor();await page.locator('[class*=toast] button').first().click();await page.waitForTimeout(600);await shot('phieu');console.log(width,await dialog.evaluate(e=>{const b=(e.closest('dialog')??e).getBoundingClientRect();return [b.left,b.right];}));
 await dialog.getByRole('button',{name:'Lưu',exact:true}).click();await dialog.waitFor({state:'detached'});
 const after=await balances();assert.equal(BigInt(start.cash)-BigInt(after.cash),3000000n);assert.equal(BigInt(after.bank)-BigInt(start.bank),3000000n);
 await page.getByText('Nộp ngân hàng 3.000.000 đ').waitFor();await page.waitForTimeout(6000);await shot('so-quy');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflows');
 const rows=page.locator('tr',{hasText:'Nộp tiền mặt vào ngân hàng:'});assert.equal(await rows.count(),2);
 // Either line opens the same voucher; removing one removes both.
 await rows.last().getByRole('button',{name:'Sửa dòng'}).click();assert.equal(await dialog.getByLabel('Số tiền').inputValue(),'3000000');await dialog.getByRole('button',{name:'Hủy',exact:true}).click();
 await rows.first().getByRole('button',{name:'Xóa dòng'}).click();await dialog.getByRole('button',{name:'Xóa',exact:true}).click();await dialog.waitFor({state:'detached'});assert.deepEqual(await balances(),start);
 await page.close();
}console.log('Lỗi:',JSON.stringify(problems));assert.equal(problems.length,0);}finally{await browser.close();server.close();await db.close();}
