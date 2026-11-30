import Decimal from 'decimal.js';

export function publicCartLineAmounts(price:string|null,quantity:string,rate:string){
 const gross=new Decimal(price??'0').times(quantity).toDecimalPlaces(0);
 const discount=gross.minus(gross.times(new Decimal(1).minus(rate)).toDecimalPlaces(0));
 return {gross:gross.toString(),discount:discount.toString(),total:gross.minus(discount).toString()};
}
