import {redirect} from 'next/navigation';
import {serverSupabase} from '@/lib/supabase/server';
import {ConnectionRequired} from '@/components/connection-required';
import {SellerApp} from '@/features/kiosk-shop/seller';
import type {ShopEntry} from '@/features/kiosk-shop/model';

export const dynamic='force-dynamic';
// Sellers have no app permissions; the database lists the kiosks they are named for.
export default async function SellerPage({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const client=await serverSupabase();if(!client)return <ConnectionRequired/>;
 const {data:{user},error}=await client.auth.getUser();if(error||!user)redirect('/login?next=/ban-hang');
 const {data}=await client.rpc('kiosk_shop_home'),shops=(Array.isArray(data)?data:[]) as ShopEntry[];
 if(!shops.length)redirect('/login?reason=access&next=/ban-hang');
 return <SellerApp userId={user.id} shops={shops} startSelling={(await searchParams).pos==='1'}/>;
}
