import Decimal from 'decimal.js';
import {formatVndCurrency} from '@/lib/format';

export type TargetFormulaConfig={version:1;source_a:string;operator:'none'|'add'|'subtract';source_b:string|null;denominator:string;multiplier:string};
export const targetFormulaSources=[
 {key:'sales_revenue_vnd',label:'Doanh thu thuần'},
 {key:'food_vnd',label:'Giá vốn / nguyên liệu'},
 {key:'staff_vnd',label:'Chi phí nhân sự'},
 {key:'interest_paid_vnd',label:'Lãi vay đã trả'},
 {key:'office_vnd',label:'Chi phí văn phòng, quản lý'},
 {key:'fixed_vnd',label:'Chi phí cố định'},
 {key:'marketing_vnd',label:'Chi phí marketing'},
 {key:'delivery_vnd',label:'Chi phí vận chuyển, giao hàng'},
 {key:'recovery_vnd',label:'Hỗ trợ thu hồi'},
 {key:'maintenance_vnd',label:'Sửa chữa, bảo trì'},
 {key:'financial_vnd',label:'Chi phí tài chính'},
 {key:'other_vnd',label:'Chi phí khác'},
 {key:'depreciation_vnd',label:'Khấu hao'},
] as const;
export type TargetFormulaSource=typeof targetFormulaSources[number]['key'];
export const isTargetFormulaSource=(value:string):value is TargetFormulaSource=>targetFormulaSources.some(source=>source.key===value);
export function evaluateTargetFormula(formula:TargetFormulaConfig,sources:Record<string,string|null|undefined>):{value:string|null;formulaText:string}{
 const a=sources[formula.source_a],b=formula.operator==='none'?null:(formula.source_b?sources[formula.source_b]:null),denominator=sources[formula.denominator];
 const labels=new Map<string,string>(targetFormulaSources.map(source=>[source.key,source.label]));
 const expression=formula.operator==='none'?`${labels.get(formula.source_a)??formula.source_a}`:`${labels.get(formula.source_a)??formula.source_a} ${formula.operator==='add'?'+':'−'} ${labels.get(formula.source_b??'')??formula.source_b??''}`;
 if(a==null||denominator==null||(formula.operator!=='none'&&b==null))return {value:null,formulaText:`(${expression}) ÷ ${labels.get(formula.denominator)??formula.denominator} × ${formula.multiplier}%; thiếu nguồn hoặc mẫu số`};
 if(!/^\d{1,9}(\.\d{1,6})?$/.test(formula.multiplier)||new Decimal(formula.multiplier).lte(0))return {value:null,formulaText:'Hệ số nhân không hợp lệ'};
 if(new Decimal(denominator).lte(0))return {value:null,formulaText:`(${expression}) ÷ ${labels.get(formula.denominator)??formula.denominator} × ${formula.multiplier}%; mẫu số phải lớn hơn 0`};
 const result=(formula.operator==='add'?new Decimal(a).plus(b!):formula.operator==='subtract'?new Decimal(a).minus(b!):new Decimal(a)).div(denominator);
 const actualA=formatVndCurrency(new Decimal(a).toFixed(0)),actualB=b==null?'':` ${formula.operator==='add'?'+':'−'} ${formatVndCurrency(new Decimal(b).toFixed(0))}`;
 return {value:result.mul(formula.multiplier).toString(),formulaText:`(${actualA}${actualB}) ÷ ${formatVndCurrency(new Decimal(denominator).toFixed(0))} × ${formula.multiplier}%`};
}

const normalizeTargetName=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function suggestTargetFormula(label:string):TargetFormulaConfig|null{
 const normalized=normalizeTargetName(label);
 if(['bao tri tan trang bo sung trang thiet bi','bao tri tan trang thiet bi','sua chua bao tri khau hao'].includes(normalized))return {version:1,source_a:'maintenance_vnd',operator:'add',source_b:'depreciation_vnd',denominator:'sales_revenue_vnd',multiplier:'100'};
 if(['vay no lai vay','lai vay va tai chinh','chi phi lai vay tai chinh'].includes(normalized))return {version:1,source_a:'interest_paid_vnd',operator:'add',source_b:'financial_vnd',denominator:'sales_revenue_vnd',multiplier:'100'};
 return null;
}

export type CustomTargetFormula='maintenanceAndDepreciationRate'|'loanInterestRate';

const normalize=(value:string)=>value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim();

const formulas:{key:CustomTargetFormula;aliases:string[]}[]=[
 {key:'maintenanceAndDepreciationRate',aliases:['bao tri tan trang bo sung trang thiet bi','bao tri tan trang thiet bi','sua chua bao tri khau hao']},
 {key:'loanInterestRate',aliases:['vay no lai vay','lai vay va tai chinh','chi phi lai vay tai chinh']},
];

/** Add a formula here with its exact target names; Dashboard supplies the period source values. */
export function resolveCustomTargetFormula(metric:string,label:string):CustomTargetFormula|null{
 if(!metric.startsWith('custom:'))return null;
 const name=normalize(label||metric.slice('custom:'.length));
 return formulas.find(formula=>formula.aliases.some(alias=>name===alias||name.includes(alias)))?.key??null;
}

export function calculateTargetRate(numerators:(string|null|undefined)[],denominator:string|null|undefined):string|null{
 if(!numerators.length||denominator==null||numerators.some(value=>value==null)||new Decimal(denominator).lte(0))return null;
 const total=numerators.reduce((sum,value)=>sum.plus(value!),new Decimal(0));
 return total.div(denominator).mul(100).toString();
}
