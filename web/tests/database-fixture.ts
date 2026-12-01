import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs/promises';import path from 'node:path';
export const identities={admin:'10000000-0000-4000-8000-000000000001',accountant:'10000000-0000-4000-8000-000000000002',a:'10000000-0000-4000-8000-000000000003',b:'10000000-0000-4000-8000-000000000004'};
export async function database(through?:string,skipMigrations:string[]=[]){
 const db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;
  create schema storage;create table storage.buckets(id text primary key,name text not null,public boolean not null default false,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text not null references storage.buckets(id),name text not null,metadata jsonb default '{}',unique(bucket_id,name));create function storage.foldername(name text) returns text[] language sql immutable as $$select array[split_part(name,'/',1)]$$;alter table storage.objects enable row level security;grant usage on schema storage to authenticated,anon;grant execute on function storage.foldername(text) to authenticated,anon;grant select,insert,update,delete on storage.objects to authenticated,anon;`);
 const folder=path.resolve('../supabase/migrations');for(const name of (await fs.readdir(folder)).filter(n=>n.endsWith('.sql')&&(!through||n<=through)&&!skipMigrations.includes(n)).sort()){
  await db.exec(await fs.readFile(path.join(folder,name),'utf8'));
  if(name==='202612010115_kiosk_store_delivery_scope.sql')await db.exec(`insert into public.stores(code,name) values('DB09','Synthetic kiosk destination');insert into public.warehouses(code,name,kind) values('TEST-KIOSK','Synthetic kiosk warehouse','kiosk');update public.stores set kiosk_stock_destination=true where code='DB09';`);
 }
 for(const [role,id] of Object.entries(identities)){await db.query('insert into auth.users(id) values($1)',[id]);await db.query('insert into public.profiles(id,enabled) values($1,true) on conflict(id) do update set enabled=true',[id]);await db.query('insert into public.user_roles values($1,$2)',[id,role==='a'||role==='b'?'customer':role]);}
 return db;
}
export async function asUser<T>(db:PGlite,id:string,run:()=>Promise<T>){await db.exec('begin;set local role authenticated;');await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);try{const result=await run();await db.exec('commit');return result;}catch(error){await db.exec('rollback');throw error;}}
