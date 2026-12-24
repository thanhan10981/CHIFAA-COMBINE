import type {PGlite} from '@electric-sql/pglite';
import type {BoardReader} from '../features/dashboard/board-source';
import {asUser} from './database-fixture';

/** Bảng cha: khóa nằm ở dòng hiện tại. Bảng con: khóa nằm ở bảng con. */
const parents=['order_return_supports.deliveries','targets.target_periods'];

/** Trả dữ liệu như PostgREST (lồng bảng con, theo RLS của người dùng) trên cơ sở dữ liệu kiểm thử. */
export function testReader(db:PGlite,user:string):BoardReader{
 const run=(sql:string,args:unknown[])=>asUser(db,user,async()=>(await db.query<{r:unknown}>(sql,args)).rows.map(row=>row.r));
 let queue:Promise<unknown>=Promise.resolve();
 // PGlite chỉ có một kết nối nên các lần đọc song song phải xếp hàng.
 const next=<T,>(task:()=>Promise<T>)=>{const result=queue.then(task);queue=result.catch(()=>undefined);return result;};
 return {
  rpc:(name,args={})=>next(async()=>(await run('select public.'+name+'('+Object.keys(args).map((key,index)=>key+'=>$'+(index+1)).join(',')+') r',Object.values(args)))[0]),
  first:(table,column)=>next(async()=>(await run('select min('+column+')::text r from public.'+table+" where status='posted'",[]))[0]),
  rows:(table,columns,{range,posted,equals,notNull}={})=>next(()=>{
   const fields=columns.split(/,(?![^(]*\))/).map(field=>{
    const match=/^(\w+)!(\w+)\((.+)\)$/.exec(field);
    if(!match)return "'"+field+"',t."+field;
    const [,name,key,inner]=match,object='jsonb_build_object('+inner.split(',').map(column=>"'"+column+"',c."+column).join(',')+')';
    if(parents.includes(table+'.'+name))return "'"+name+"',(select "+object+' from public.'+name+' c where c.id=t.'+key+')';
    return "'"+name+"',(select coalesce(jsonb_agg("+object+"),'[]') from public."+name+' c where c.'+key+'=t.id)';
   });
   const args:unknown[]=[],where=['true'],bind=(value:unknown)=>'$'+args.push(value);
   if(range)where.push('t.'+range.column+'>='+bind(range.from),'t.'+range.column+'<'+bind(range.to));
   if(posted)where.push("t.status='posted'");
   if(notNull)where.push('t.'+notNull+' is not null');
   for(const [column,value] of Object.entries(equals??{}))where.push('t.'+column+'='+bind(value));
   return run('select jsonb_build_object('+fields.join(',')+') r from public.'+table+' t where '+where.join(' and ')+' order by t.id',args);
  }),
 };
}
