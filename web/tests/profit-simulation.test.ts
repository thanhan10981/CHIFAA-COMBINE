import test from 'node:test';
import assert from 'node:assert/strict';
import Decimal from 'decimal.js';
import {calculateManagementTaxes} from '../features/dashboard/management-tax';
import {simulateMonth,scenarioProfit,costStatus} from '../features/dashboard/profit-simulation';

const month={month:'2026-11-01',whole:true,revenue:'100000000'};
const D=(n:string|number)=>new Decimal(n);
test('KH-08 revenue taxes round per month with annual exemption, partial periods and no negative tax',()=>{
 const tax=(overrides:Partial<typeof month>&{annual?:string;vat_cut?:string;pit_cut?:string}={})=>calculateManagementTaxes('-1000000',overrides.revenue??month.revenue,[{...month,...overrides}]);
 assert.deepEqual(tax(),{vat:'3000000',personalIncomeTax:'250000',afterVat:'-4000000',pat:'-4250000'});
 assert.equal(tax({whole:false}).pat,null);
 assert.equal(tax({annual:'1000000000'}).vat,'0');
 assert.equal(tax({annual:'1000000000'}).personalIncomeTax,'0');
 assert.equal(tax({annual:'2000000000',vat_cut:'20',pit_cut:'30'}).personalIncomeTax,'525000');
 assert.equal(tax({annual:'2000000000',vat_cut:'20'}).vat,'2400000');
 assert.equal(tax({annual:'3000000001'}).personalIncomeTax,null);
 assert.equal(tax({revenue:'-1000'}).vat,'0');
 assert.equal(calculateManagementTaxes('1000','110000000',[month,{...month,month:'2026-12-01',revenue:'10000000'}]).personalIncomeTax,'250000');
 assert.equal(calculateManagementTaxes('1000','110000000',[month]).pat,null);
});
test('KH-06/08 monthly forecast separates one-off charges, daily costs, tax bands and capacity steps',()=>{
 const make=(name:string,amount:number,daily:boolean,fixed:number,once=0)=>({name,amount:D(amount),once:D(once),daily,fixed:D(fixed),goal:D('.1'),cap:D('.2')});
 const items=[make('Rent',45000000,false,1),make('Equipment',1500000,false,1,1500000),make('Food',30000000,true,0),{...make('Production',10000000,true,0.5),productionLabor:true}];
 const model=simulateMonth({sales:month.revenue,days:30,elapsed:15,tax:month,target:'10',items})!;
 assert.ok(model.productionFixed.fixed.gt(model.recurring.fixed));assert.ok(model.productionVariable.fixed.lt(model.recurring.fixed));
 assert.equal(model.projected.toString(),'200000000');assert.equal(model.recurring.fixed.toString(),'55000000');
 assert.equal(model.full.fixed.minus(model.recurring.fixed).toString(),'1500000');
 for(const scenario of [model.recurring,model.full,model.actual,model.goal,model.cap,model.productionFixed,model.productionVariable]){
  assert.ok(scenarioProfit(scenario,scenario.breakEven!)!.abs().lt('0.01'));
  assert.ok(scenarioProfit(scenario,scenario.goal!)!.div(scenario.goal!).minus('0.1').abs().lt('0.000001'));
 }
 assert.equal(scenarioProfit(model.recurring,D(0))!.toString(),'-55000000');
 const at=(v:number)=>scenarioProfit(model.recurring,D(v))!.minus(scenarioProfit(model.recurring,D(v),D(100000000),D(2000))!).toNumber();
 assert.equal(at(100000000),0);assert.equal(at(100000001),2000);assert.equal(at(200000001),4000);
 assert.equal(costStatus(D(102),D(1000),D('0.10')),'Cần theo dõi');
 assert.equal(costStatus(D(120),D(1000),D('0.10')),'Vượt ngưỡng');
 assert.equal(costStatus(D(140),D(1000),D('0.10')),'Vượt nghiêm trọng');
 assert.equal(costStatus(D(0),D(1000),D('0.10')),'Chưa phát sinh');
});
