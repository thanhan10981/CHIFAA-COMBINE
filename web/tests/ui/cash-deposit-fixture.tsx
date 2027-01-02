import {createRoot} from 'react-dom/client';
import {Providers} from '@/components/providers';
import {AppShell} from '@/components/app-shell';
import {EntryWorkspace} from '@/features/entry/entry-workspace';

// Synthetic page around the real cash book or another entry page; /rest/v1 is answered by real migrations in PGlite.
const settings=(window as unknown as {fixture:{user:string;module?:string}}).fixture;
const permissions=Object.fromEntries(['dashboard','kiosk','stores','orders','cash','payroll','attendance','employees','expenses','payments','admin'].map(name=>[name,['view','create','edit','approve']]));
createRoot(document.getElementById('root')!).render(<Providers><AppShell access={{user_id:settings.user,enabled:true,permissions:Object.entries(permissions).flatMap(([module,actions])=>actions.map(action=>({module,action})))}} userLabel="chu@example.test"><EntryWorkspace module={settings.module??'cash'} userId={settings.user} permissions={permissions}/></AppShell></Providers>);
