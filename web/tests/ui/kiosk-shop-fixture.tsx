import {createRoot} from 'react-dom/client';
import {Providers} from '@/components/providers';
import {AppShell} from '@/components/app-shell';
import {KioskEntry} from '@/features/kiosk-shop/entry';
import {SellerApp} from '@/features/kiosk-shop/seller';

// Synthetic page around the real screens; /rest/v1 is answered by real migrations in PGlite.
const settings=(window as unknown as {fixture:{user:string;store:string;seller:boolean}}).fixture;
const grants=['dashboard','kiosk','stores','orders','cash','admin','payroll','attendance'].map(module=>({module,action:'view'}));
createRoot(document.getElementById('root')!).render(<Providers>{settings.seller?<SellerApp userId={settings.user} startSelling={false} shops={[{id:settings.store,code:'DB09',name:'KI ỐT',role:'seller'}]}/>:<AppShell access={{user_id:settings.user,enabled:true,permissions:grants}} userLabel="quanly@example.test"><KioskEntry userId={settings.user}><p className="official-page">Trang cũ</p></KioskEntry></AppShell>}</Providers>);
