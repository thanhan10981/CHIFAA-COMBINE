import {useCallback,useSyncExternalStore} from 'react';
import type {WasteRefundRequest} from './waste-refund';
import type {PrepaidEntry} from './customer-prepaid';

export type PendingCash={kind:'waste';request:WasteRefundRequest}|{kind:'prepaid';entry:PrepaidEntry};
const eventName='chifaa-pending-cash';
const subscribe=(notify:()=>void)=>{window.addEventListener(eventName,notify);window.addEventListener('storage',notify);return()=>{window.removeEventListener(eventName,notify);window.removeEventListener('storage',notify);};};
// A cash line still to be written must survive a page reload, or the cash book
// would silently differ from the money received.
export function usePendingCash(userId:string):[PendingCash|null,(value:PendingCash|null)=>void]{
 const key=`${eventName}:${userId}`;
 const raw=useSyncExternalStore(subscribe,()=>window.localStorage.getItem(key),()=>null);
 const save=useCallback((value:PendingCash|null)=>{if(value)window.localStorage.setItem(key,JSON.stringify(value));else window.localStorage.removeItem(key);window.dispatchEvent(new Event(eventName));},[key]);
 return [raw?JSON.parse(raw) as PendingCash:null,save];
}
