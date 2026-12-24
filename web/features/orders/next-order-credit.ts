import Decimal from 'decimal.js';

type CreditLine={delivery_item_id:string|null;price_vnd:string;discount_rate:string};
// Same rounding as the database: the discounted unit price first, then the line.
export function netUnitPrice(line:Pick<CreditLine,'price_vnd'|'discount_rate'>):string{
 return new Decimal(line.price_vnd).mul(new Decimal(1).minus(line.discount_rate)).toDecimalPlaces(0,Decimal.ROUND_HALF_UP).toFixed(0);
}
export function nextOrderCredit(lines:readonly CreditLine[],quantities:Record<string,string>,prices:Record<string,string>,pricing:Record<string,'unit_price'|'discount'>,discounts:Record<string,string>):string{
 return lines.reduce((sum,line)=>{
  const id=line.delivery_item_id,quantity=id?Number(quantities[id]):0;
  if(!id||!Number.isFinite(quantity)||quantity<=0)return sum;
  const percent=Number(discounts[id]||'NaN'),price=(pricing[id]??'unit_price')==='unit_price'?prices[id]??netUnitPrice(line):percent>=0&&percent<=100?new Decimal(line.price_vnd).mul(new Decimal(1).minus(line.discount_rate)).mul(new Decimal(100).minus(percent)).div(100).toDecimalPlaces(0,Decimal.ROUND_HALF_UP).toFixed(0):'';
  return /^\d+$/.test(price)?sum.plus(new Decimal(quantity).mul(price).toDecimalPlaces(0,Decimal.ROUND_HALF_UP)):sum;
 },new Decimal(0)).toFixed(0);
}
export function dayAfter(date:string):string{
 const time=Date.parse(`${date}T00:00:00Z`);
 return Number.isFinite(time)?new Date(time+86_400_000).toISOString().slice(0,10):'';
}
