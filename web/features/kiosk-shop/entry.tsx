'use client';
import {useState,type ReactNode} from 'react';
import {useSearchParams} from 'next/navigation';
import {useQuery} from '@tanstack/react-query';
import {LoadingState} from '@/components/feedback';
import {browserSupabase} from '@/lib/supabase/browser';
import {KioskShop} from './shop';
import type {ShopEntry} from './model';

/** Opens the kiosk shop in the app and keeps the official rice page one press away. */
export function KioskEntry({userId,storeId,children}:{userId:string;storeId?:string;children:ReactNode}){
 // A link that names a date comes from an order or a report and means the official page.
 const dated=!!useSearchParams().get('date'),[view,setView]=useState<'shop'|'official'>(dated?'official':'shop'),[picked,setPicked]=useState('');
 // Until its tables are installed the RPC is missing and the page stays exactly as before.
 const home=useQuery({queryKey:[userId,'kiosk-shop-home'],staleTime:300_000,queryFn:async()=>{const {data,error}=await browserSupabase().rpc('kiosk_shop_home');return error?[]:(data??[]) as ShopEntry[];}});
 const shops=(home.data??[]).filter(shop=>!storeId||shop.id===storeId),shop=shops.find(row=>row.id===picked)??shops[0];
 if(home.isPending)return <LoadingState/>;
 if(!shop)return children;
 return <>{shops.length>1&&view==='shop'&&<div className="ks-switch">{shops.map(row=><button type="button" key={row.id} aria-pressed={row.id===shop.id} onClick={()=>setPicked(row.id)}>{row.name}</button>)}</div>}
  <div className="ks-switch" role="group" aria-label="Phần xem"><button type="button" aria-pressed={view==='shop'} onClick={()=>setView('shop')}>Cửa hàng ki-ốt</button><button type="button" aria-pressed={view==='official'} onClick={()=>setView('official')}>Giao, trả, hủy cơm (trang cũ)</button></div>
  {view==='shop'?<KioskShop key={shop.id} userId={userId} storeId={shop.id}/>:children}</>;
}
