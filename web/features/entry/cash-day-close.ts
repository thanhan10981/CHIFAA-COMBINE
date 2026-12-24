import type {browserSupabase} from '@/lib/supabase/browser';

type Money=string|number;
export type CloseAccount={id:string;kind:string;balance_vnd:string|null};
export type CloseMovement={account_id:string;occurred_on:string;direction:string;amount_vnd:Money};
export type DayClose={day:string;kind:string;opening:string;incoming:string;outgoing:string;closing:string};
const addDays=(date:string,days:number)=>new Date(Date.parse(`${date}T00:00:00Z`)+days*86_400_000).toISOString().slice(0,10);
export const previousDay=(date:string)=>addDays(date,-1);
export const shortDay=(date:string)=>`${date.slice(8,10)}/${date.slice(5,7)}`;
export const monthBounds=(date:string)=>{const start=`${date.slice(0,7)}-01`;return {start,end:addDays(`${addDays(start,32).slice(0,7)}-01`,-1)};};

// Start from the balance the cash book itself reports on `anchor` and walk the
// ledger to each finished day, so these lines can never use another formula.
// An account has no known balance before its declared opening day.
export function dayCloses(accounts:readonly CloseAccount[],movements:readonly CloseMovement[],openingDays:ReadonlyMap<string,string>,anchor:string,today:string):DayClose[]{
 const {start,end}=monthBounds(anchor),rows:DayClose[]=[];
 const signed=(row:CloseMovement)=>row.direction==='in'?BigInt(row.amount_vnd):-BigInt(row.amount_vnd);
 for(let day=end<today?end:addDays(today,-1);day>=start;day=addDays(day,-1))for(const kind of ['cash','bank']){
  const known=accounts.filter(account=>account.kind===kind&&(openingDays.get(account.id)??start)<=day&&(account.balance_vnd!==null||openingDays.get(account.id)!>anchor));
  if(!known.length)continue;
  let closing=0n,incoming=0n,outgoing=0n;
  for(const account of known){
   // Opened later than the anchor: the opening entry itself is the starting point.
   const opened=account.balance_vnd===null?openingDays.get(account.id)!:null;
   closing+=BigInt(account.balance_vnd??0);
   for(const row of movements){
    if(row.account_id!==account.id)continue;
    if(opened!==null){if(row.occurred_on>=opened&&row.occurred_on<=day)closing+=signed(row);}
    else if(row.occurred_on>day&&row.occurred_on<=anchor)closing-=signed(row);
    else if(row.occurred_on>anchor&&row.occurred_on<=day)closing+=signed(row);
    if(row.occurred_on===day){if(row.direction==='in')incoming+=BigInt(row.amount_vnd);else outgoing+=BigInt(row.amount_vnd);}
   }
  }
  rows.push({day,kind,opening:(closing-incoming+outgoing).toString(),incoming:incoming.toString(),outgoing:outgoing.toString(),closing:closing.toString()});
 }
 return rows;
}
export async function loadCloseLedger(client:ReturnType<typeof browserSupabase>,date:string):Promise<{movements:CloseMovement[];openingDays:Map<string,string>}>{
 const {start,end}=monthBounds(date),failed=()=>new Error('Chưa tải được dòng chốt sổ cuối ngày. Tải lại trang để thử lại.');
 const openings=await client.from('cash_ledger').select('account_id,occurred_on').eq('effective',true).is('reverses_id',null).ilike('note','opening:%').order('occurred_on');
 if(openings.error)throw failed();
 const movements:CloseMovement[]=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await client.from('cash_ledger').select('account_id,occurred_on,direction,amount_vnd').eq('effective',true).is('reverses_id',null).gte('occurred_on',start).lte('occurred_on',end).order('occurred_on').order('id').range(offset,offset+499);
  if(error)throw failed();
  const page=data as CloseMovement[];movements.push(...page);if(page.length<500)break;
 }
 return {movements,openingDays:new Map((openings.data as {account_id:string;occurred_on:string}[]).map(row=>[row.account_id,row.occurred_on]))};
}
