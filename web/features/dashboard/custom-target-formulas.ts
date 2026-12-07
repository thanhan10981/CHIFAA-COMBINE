import Decimal from 'decimal.js';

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
