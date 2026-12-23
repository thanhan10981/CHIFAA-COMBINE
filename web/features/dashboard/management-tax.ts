import Decimal from 'decimal.js';

// Parameters from the client's simulation. These are management estimates.
export type TaxMonth={month:string;revenue:string;whole:boolean;annual?:string|null;vat_cut?:string|null;pit_cut?:string|null};
export const threshold=new Decimal(1_000_000_000);
const rate=(base:string,cut?:string|null)=>new Decimal(base).mul(new Decimal(100).minus(cut??0)).div(100);
export function modelRates(month:Partial<TaxMonth>){
 const annual=month.annual!=null?new Decimal(month.annual):null;
 const vat=annual&&annual.gt(0)&&annual.lte(threshold)?new Decimal(0):rate('0.03',month.vat_cut);
 const exempt=annual?new Decimal(0):threshold.div(12);
 const pit=annual&&(!annual.gt(0)||annual.gt(3_000_000_000))?null:
   rate('0.015',month.pit_cut).mul(annual?Decimal.max(0,annual.minus(threshold)).div(annual):1);
 return {vat,pit,exempt};
}

export function calculateManagementTaxes(pbt:string|null,revenue:string|null,months?:TaxMonth[]|null){
 const unavailable={vat:null,personalIncomeTax:null,afterVat:null,pat:null};
 if(revenue==null||!months?.length)return unavailable;
 let vat=new Decimal(0),pit=new Decimal(0),sum=new Decimal(0),known=true;
 for(const month of months){
  const sales=new Decimal(month.revenue),rates=modelRates(month);
  sum=sum.plus(sales);
  vat=vat.plus(Decimal.max(0,sales).mul(rates.vat).toDecimalPlaces(0,Decimal.ROUND_HALF_UP));
  if(!rates.pit||(!month.whole&&!month.annual))known=false;
  else pit=pit.plus(Decimal.max(0,sales.minus(rates.exempt)).mul(rates.pit).toDecimalPlaces(0,Decimal.ROUND_HALF_UP));
 }
 if(!sum.eq(revenue))return unavailable;
 const afterVat=pbt==null?null:new Decimal(pbt).minus(vat);
 return {vat:vat.toString(),personalIncomeTax:known?pit.toString():null,afterVat:afterVat?.toString()??null,
  pat:known&&afterVat?afterVat.minus(pit).toString():null};
}
export const taxNote='Thuế tạm tính theo mô hình quản trị. GTGT tính trên doanh thu. TNCN tính trên phần vượt ngưỡng 1 tỷ đồng/năm. Khi chưa có doanh thu năm, mỗi tháng dùng 1/12 ngưỡng. Kỳ lẻ thiếu căn cứ sẽ để trống TNCN. Cần kế toán xác nhận.';
