'use client';
import {useQuery} from '@tanstack/react-query';
import Decimal from 'decimal.js';
import {formatNumber,formatVndCurrency} from '@/lib/format';
import {browserSupabase} from '@/lib/supabase/browser';

export type WasteSupportEvidence={
 date:string;month_start:string;available:{production:boolean;returns:boolean};
 production_waste:{product_id:string;product:string;unit:string;quantity:string}[];
 store_destroyed:{store_id:string;store:string;product_id:string;product:string;unit:string;quantity:string;support_vnd:string}[];
};

export function useWasteSupportEvidence(userId:string,date:string){
 return useQuery({queryKey:[userId,'dashboard-waste-support-evidence',date],enabled:!!date,staleTime:30_000,queryFn:async({signal})=>{
  const {data,error}=await browserSupabase().rpc('dashboard_waste_support_evidence',{p_date:date}).abortSignal(signal);
  if(error)throw new Error('Không tải được dẫn chứng hao hụt và hàng hủy.');
  return data as WasteSupportEvidence;
 }});
}

const quantitiesByUnit=(rows:{quantity:string;unit:string}[])=>{
 const totals=new Map<string,Decimal>();
 for(const row of rows)totals.set(row.unit,(totals.get(row.unit)??new Decimal(0)).plus(row.quantity));
 return totals.size?[...totals].sort(([a],[b])=>a.localeCompare(b,'vi')).map(([unit,quantity])=>`${formatNumber(quantity.toString())} ${unit}`).join(', '):'Chưa ghi nhận';
};
const money=(value:string|null|undefined)=>value==null?'Chưa đủ dữ liệu':`${formatVndCurrency(value)} đ`;

export function wasteSupportTotal(evidence:WasteSupportEvidence|undefined,recordedExpense:string|null|undefined){
 if(recordedExpense==null||!evidence?.available.returns)return null;
 const destroyedSupport=evidence.store_destroyed.reduce((total,row)=>total.plus(row.support_vnd),new Decimal(0));
 return new Decimal(recordedExpense).plus(destroyedSupport).toString();
}

export function formatWasteSupportEvidence(evidence:WasteSupportEvidence|undefined,recordedExpense:string|null|undefined){
 const production=evidence?.available.production?quantitiesByUnit(evidence.production_waste):'Chưa đủ dữ liệu';
 const destroyed=evidence?.available.returns?quantitiesByUnit(evidence.store_destroyed):'Chưa đủ dữ liệu';
 const destroyedSupport=evidence?.available.returns?money(evidence.store_destroyed.reduce((total,row)=>total.plus(row.support_vnd),new Decimal(0)).toString()):'Chưa đủ dữ liệu';
 return `Hao hụt SX: ${production} · Hủy tại điểm bán: ${destroyed} · Hỗ trợ trên phiếu hủy: ${destroyedSupport} (đã cộng vào #9) · Chi phí recovery đã ghi Sổ quỹ: ${money(recordedExpense)} · Tổng #9 = Sổ quỹ + hỗ trợ phiếu hủy; chứng từ từ đầu tháng đến ngày chọn. Phiếu hỗ trợ chưa tự xác nhận đã chi nên chưa cộng vào tổng chi phí/lợi nhuận kế toán.`;
}
