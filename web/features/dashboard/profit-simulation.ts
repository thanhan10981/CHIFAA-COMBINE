import Decimal from 'decimal.js';
import {modelRates,type TaxMonth} from './management-tax';

type D=Decimal;
type Rates=ReturnType<typeof modelRates>;
export type Scenario={fixed:D;variable:D;rates:Rates};
type Base={sales:string;days:number;elapsed:number;tax:TaxMonth;target:string;items:CostDriver[]};
export type CostDriver={productionLabor?:boolean;name:string;amount:Decimal;once:Decimal;daily:boolean;fixed:Decimal;goal:Decimal;cap:Decimal};
const zero=new Decimal(0);
export function requiredRevenue(s:Scenario,margin:D){
 const {fixed,variable,rates:{vat,pit,exempt}}=s;
 if(pit==null||fixed.lt(0))return null;
 const before=new Decimal(1).minus(variable).minus(vat).minus(margin);
 if(before.lte(0))return null;
 const low=fixed.div(before);
 if(low.lte(exempt))return low;
 const after=before.minus(pit);
 return after.lte(0)?null:fixed.minus(pit.mul(exempt)).div(after);
}
export function scenarioProfit(s:Scenario,sales:D,capacity?:D,extra?:D){
 if(!s.rates.pit)return null;
 const expansion=capacity?.gt(0)&&extra?Decimal.max(0,sales.div(capacity).ceil().minus(1)).mul(extra):zero;
 return sales.minus(s.fixed).minus(s.variable.mul(sales)).minus(s.rates.vat.mul(sales))
  .minus(Decimal.max(0,sales.minus(s.rates.exempt)).mul(s.rates.pit)).minus(expansion);
}
export function simulateMonth({sales,days,elapsed,tax,target,items}:Base){
 const revenue=new Decimal(sales),margin=new Decimal(target).div(100);
 if(!revenue.gt(0)||elapsed<1||elapsed>days||items.some(x=>x.once.gt(x.amount)||x.once.lt(0)||x.fixed.lt(0)||x.fixed.gt(1)))return null;
 const scale=new Decimal(days).div(elapsed),projected=revenue.mul(scale),rates=modelRates(tax);
 function build(source:'actual'|'monthly'|'goal'|'cap',withPurchases=false,productionShare?:number){
  let fixed=zero,variable=zero;
  for(const row of items){
   const fraction=productionShare!==undefined&&row.productionLabor?new Decimal(productionShare):row.fixed;
   const base=source==='actual'?row.amount:source==='monthly'?row.amount.minus(row.once).mul(row.daily?scale:1):row[source].mul(projected);
   fixed=fixed.plus(base.mul(fraction)).plus(withPurchases?row.once:0);
   variable=variable.plus(base.mul(new Decimal(1).minus(fraction)).div(source==='actual'?revenue:projected));
  }
  const s={fixed,variable,rates};
  return {...s,breakEven:requiredRevenue(s,zero),goal:requiredRevenue(s,margin),projectedProfit:scenarioProfit(s,projected)};
 }
 return {projected,actual:build('actual'),recurring:build('monthly'),full:build('monthly',true),goal:build('goal'),cap:build('cap'),
  productionVariable:build('monthly',false,0),productionFixed:build('monthly',false,1)};
}
export function costStatus(amount:D,revenue:D,cap:D){
 if(!revenue.gt(0))return 'Thiếu doanh thu';
 if(cap.isZero())return 'Chưa đặt trần';
 if(amount.isZero())return 'Chưa phát sinh';
 const delta=amount.div(revenue).minus(cap).toDecimalPlaces(3);
 return delta.lte(0)?'Trong trần':delta.lt('0.02')?'Cần theo dõi':delta.lt('0.04')?'Vượt ngưỡng':'Vượt nghiêm trọng';
}
