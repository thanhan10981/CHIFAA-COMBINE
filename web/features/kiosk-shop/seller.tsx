'use client';
import {useState} from 'react';
import Image from 'next/image';
import {Logout} from '@/components/logout';
import {KioskShop} from './shop';
import type {ShopEntry} from './model';

/** The whole app for a seller: their kiosk and nothing else. */
export function SellerApp({userId,shops,startSelling}:{userId:string;shops:ShopEntry[];startSelling:boolean}){
 const [picked,setPicked]=useState(shops[0].id);
 return <div className="workspace ks-solo"><header><Image src="/logo-chifaa.png" alt="" width={42} height={42} unoptimized/><div><b>CHIFAA COMBINE</b><small>Bán hàng tại ki-ốt</small></div><Logout/></header>
  <main id="main-content">{shops.length>1&&<div className="ks-switch">{shops.map(shop=><button type="button" key={shop.id} aria-pressed={shop.id===picked} onClick={()=>setPicked(shop.id)}>{shop.name}</button>)}</div>}<KioskShop key={picked} userId={userId} storeId={picked} startSelling={startSelling}/></main></div>;
}
