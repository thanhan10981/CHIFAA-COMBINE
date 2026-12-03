import {notFound} from 'next/navigation';
import {currentAccess,allowed} from '@/lib/auth/access';
import {Kiosk} from '@/features/operations/kiosk';

export default async function StoreKioskPage({params}:{params:Promise<{storeId:string}>}){
 const {storeId}=await params;
 if(!/^[0-9a-f-]{36}$/i.test(storeId))notFound();
 const context=await currentAccess();
 if(!context||!allowed(context.access,'kiosk')||!allowed(context.access,'stores'))notFound();
 return <Kiosk userId={context.user.id} storeId={storeId} canApprove={allowed(context.access,'kiosk','approve')} canSell={allowed(context.access,'kiosk','approve')&&allowed(context.access,'kiosk','create')&&allowed(context.access,'sales','create')&&allowed(context.access,'receivables','create')} canUndo={allowed(context.access,'kiosk','approve')&&allowed(context.access,'admin','manage')} canOrder={allowed(context.access,'kiosk','approve')&&allowed(context.access,'orders','create')&&allowed(context.access,'orders','view')&&allowed(context.access,'stores','view')&&allowed(context.access,'products','view')}/>;
}
