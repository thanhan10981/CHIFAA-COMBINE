// The mark at the start of a store's name says who runs it. Keep the pattern the
// same as private.marked_store in migration 176: the database enforces the rules.
export type StoreKind='partner'|'NB'|'CTV';
export const storeKindLabels:Record<StoreKind,string>={partner:'Khách / nhượng quyền',NB:'Nội bộ (NB)',CTV:'Cộng tác viên (CTV)'};
const mark=/^\s*(NB|CTV)(?=[\s·.:|–-]|$)[\s·.:|–-]*/i;
export const storeKind=(name:string|null|undefined):StoreKind=>(mark.exec(name??'')?.[1]?.toUpperCase() as StoreKind|undefined)??'partner';
export function withStoreKind(name:string,kind:StoreKind):string{
 const plain=name.replace(mark,'');
 return kind==='partner'?plain:`${kind} · ${plain}`;
}
