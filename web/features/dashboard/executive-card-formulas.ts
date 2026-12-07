import Decimal from 'decimal.js';
import {formatNumber,formatVndCurrency} from '@/lib/format';

export type ExecutiveFormulaKey='3'|'11'|'14'|'15'|'16'|'17'|'18';
export type ExecutiveFormulaLine={label:string;value:string|null;kind?:'money'|'percent'};
export type ExecutiveFormula={title:string;equation:string;example:string|null;result:string|null;resultKind:'money'|'percent';lines:ExecutiveFormulaLine[]};
export type ExecutiveFinanceInput={
 revenue:string|null;
 totalCosts:string|null;
 costsComplete:boolean;
 costs:Record<string,string|null>|undefined;
};

const add=(a:string|null|undefined,b:string|null|undefined)=>a==null||b==null?null:new Decimal(a).plus(b).toString();
const subtract=(a:string|null|undefined,b:string|null|undefined)=>a==null||b==null?null:new Decimal(a).minus(b).toString();
const multiply=(a:string|null|undefined,b:string)=>a==null?null:new Decimal(a).mul(b).toDecimalPlaces(0).toString();
const dividePercent=(a:string|null|undefined,b:string|null|undefined)=>a==null||b==null||new Decimal(b).lte(0)?null:new Decimal(a).div(b).mul(100).toDecimalPlaces(1).toString();
const actual=(value:string)=>formatVndCurrency(value);

export function calculateExecutiveFinanceValues(input:ExecutiveFinanceInput){
 const revenue=input.revenue, costs=input.costs;
 const pbt=input.costsComplete?subtract(revenue,input.totalCosts):null;
 const grossProfit=subtract(revenue,costs?.food_vnd);
 const financial=costs&&'financial_vnd' in costs?add(costs.interest_paid_vnd,costs.financial_vnd):costs?.interest_paid_vnd??null;
 const operatingProfit=add(add(pbt,financial),costs?.other_vnd);
 const vat=multiply(pbt,'0.03');
 const afterVat=subtract(pbt,vat);
 const personalIncomeTax=multiply(afterVat,'0.015');
 const pat=subtract(afterVat,personalIncomeTax);
 const netMargin=dividePercent(pat,revenue);
 return {grossProfit,pbt,financial,operatingProfit,vat,afterVat,personalIncomeTax,pat,netMargin};
}

export function buildExecutiveFormula(key:ExecutiveFormulaKey,input:ExecutiveFinanceInput):ExecutiveFormula{
 const values=calculateExecutiveFinanceValues(input),costs=input.costs;
 const money=(label:string,value:string|null|undefined):ExecutiveFormulaLine=>({label,value:value??null,kind:'money'});
 const percent=(label:string,value:string):ExecutiveFormulaLine=>({label,value,kind:'percent'});
 const pbt=values.pbt,vat=values.vat,pit=values.personalIncomeTax,pat=values.pat;
 switch(key){
  case '3':return {title:'3. Lợi nhuận gộp',equation:'Doanh thu thuần − Giá vốn hàng bán',example:input.revenue==null||costs?.food_vnd==null||values.grossProfit==null?null:`${actual(input.revenue)} − ${actual(costs.food_vnd)} = ${actual(values.grossProfit)} đ`,result:values.grossProfit,resultKind:'money',lines:[money('Doanh thu thuần · phiếu bán đã chốt',input.revenue),money('Giá vốn · phiếu xuất sản xuất đã chốt',costs?.food_vnd)]};
  case '11':{const addedBack=values.financial;const lines=[money('Lợi nhuận trước thuế (PBT)',pbt),money('Lãi vay đã trả',costs?.interest_paid_vnd)];if(costs&&'financial_vnd' in costs)lines.push(money('Chi phí tài chính',costs.financial_vnd));lines.push(money('Thu nhập/chi phí khác ghi nhận',costs?.other_vnd));return {title:'11. Lợi nhuận hoạt động',equation:'PBT + Chi phí lãi vay/tài chính + Chi phí khác',example:pbt==null||addedBack==null||costs?.other_vnd==null||values.operatingProfit==null?null:`${actual(pbt)} + ${actual(addedBack)} + ${actual(costs.other_vnd)} = ${actual(values.operatingProfit)} đ`,result:values.operatingProfit,resultKind:'money',lines};}
  case '14':return {title:'14. Lợi nhuận trước thuế (PBT)',equation:'Doanh thu thuần − Tổng chi phí đã ghi nhận',example:input.revenue==null||input.totalCosts==null||pbt==null?null:`${actual(input.revenue)} − ${actual(input.totalCosts)} = ${actual(pbt)} đ`,result:pbt,resultKind:'money',lines:[money('Doanh thu thuần',input.revenue),money('Giá vốn hàng bán',costs?.food_vnd),money('Chi phí nhân sự (đã gồm ứng)',costs?.staff_vnd),money('Lãi vay đã trả',costs?.interest_paid_vnd),money('Chi phí tài chính',costs?.financial_vnd),money('Chi phí văn phòng, quản lý',costs?.office_vnd),money('Chi phí cố định',costs?.fixed_vnd),money('Chi phí marketing',costs?.marketing_vnd),money('Chi phí vận chuyển, giao hàng',costs?.delivery_vnd),money('Hao hụt / hỗ trợ thu hồi ghi nhận',costs?.recovery_vnd),money('Thu nhập/chi phí khác',costs?.other_vnd),money('Sửa chữa, bảo trì',costs?.maintenance_vnd),money('Khấu hao',costs?.depreciation_vnd),money('Tổng chi phí đã ghi nhận',input.totalCosts)]};
  case '15':return {title:'15. Thuế giá trị gia tăng · GTGT',equation:'PBT × 3%',example:pbt==null||vat==null?null:`${actual(pbt)} × 3% = ${actual(vat)} đ`,result:vat,resultKind:'money',lines:[money('PBT thực tế',pbt),percent('Tỷ lệ đang cấu hình trên thẻ','3'),money('GTGT tính ra',vat)]};
  case '16':return {title:'16. Thuế thu nhập cá nhân · TNCN',equation:'(PBT − GTGT) × 1,5%',example:values.afterVat==null||pit==null?null:`(${actual(pbt!)} − ${actual(vat!)}) × 1,5% = ${actual(pit)} đ`,result:pit,resultKind:'money',lines:[money('PBT thực tế',pbt),money('GTGT thực tế',vat),money('Cơ sở tính · PBT − GTGT',values.afterVat),percent('Tỷ lệ đang cấu hình trên thẻ','1.5'),money('TNCN tính ra',pit)]};
  case '17':return {title:'17. Lợi nhuận sau thuế · PAT',equation:'PBT − GTGT − TNCN',example:pbt==null||vat==null||pit==null||pat==null?null:`${actual(pbt)} − ${actual(vat)} − ${actual(pit)} = ${actual(pat)} đ`,result:pat,resultKind:'money',lines:[money('PBT thực tế',pbt),money('GTGT thực tế',vat),money('TNCN thực tế',pit)]};
  case '18':return {title:'18. Tỷ suất lợi nhuận sau thuế',equation:'PAT ÷ Doanh thu thuần × 100%',example:pat==null||input.revenue==null||values.netMargin==null?null:`${actual(pat)} ÷ ${actual(input.revenue)} × 100% = ${formatNumber(values.netMargin)}%`,result:values.netMargin,resultKind:'percent',lines:[money('Lợi nhuận sau thuế (PAT)',pat),money('Doanh thu thuần',input.revenue),percent('Tỷ suất tính ra',values.netMargin??'')]};
 }
}
