import {storeKind} from '@/lib/store-kind';

// A kiosk belongs to the business itself: the cash it hands over at the end of
// the day is already net of waste. The gap to the order value is waste to take
// off revenue, never a debt or a credit for the next order.
export const isKioskStore=(kiosks:readonly {id:string}[]|undefined,storeId:string|null|undefined):boolean=>!!storeId&&!!kiosks?.some(row=>row.id===storeId);
export const kioskShortage=(kiosk:boolean,method:string,outstandingVnd:string):string=>kiosk&&method!=='receivable'&&BigInt(outstandingVnd)>0n?outstandingVnd:'0';
// Stores run by our own staff (NB) or a collaborator (CTV) settle the same way.
export const isOwnStore=(kiosks:readonly {id:string}[]|undefined,storeId:string|null|undefined,storeName:string|null|undefined):boolean=>!!storeId&&(isKioskStore(kiosks,storeId)||storeKind(storeName)!=='partner');
