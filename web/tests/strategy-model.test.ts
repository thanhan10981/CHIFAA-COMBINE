import test from 'node:test';
import assert from 'node:assert/strict';
import Decimal from 'decimal.js';
import type {Board} from '../features/dashboard/board-model';
import {growthLadder,growthMonths,growthQuarters} from '../features/dashboard/growth';
import type {ModelDetail} from '../features/dashboard/finance-model-inputs';
import type {FoodCostReport} from '../features/dashboard/food-cost-report';
import type {PeriodFigures} from '../features/dashboard/period-comparison';
import {simulateMonth,type CostDriver} from '../features/dashboard/profit-simulation';
import {baseScenario,buildPlan,expansionGates,menuMatrix,monthRevenue,newPointResult,priorityGains,runScenario,storePortfolio} from '../features/dashboard/strategy-model';

const zero={recovery_vnd:'0',depreciation_vnd:'0',marketing_vnd:'0',financial_vnd:'0',other_vnd:'0'};
const finance={sales_revenue_vnd:'60000000',cost_total_vnd:'45000000',revenue_after_costs_vnd:'15000000',tax_months:[{month:'2026-12-01',revenue:'60000000',whole:true}],
 costs:{food_vnd:'24000000',staff_vnd:'12000000',fixed_vnd:'5000000',office_vnd:'2000000',delivery_vnd:'500000',maintenance_vnd:'500000',interest_paid_vnd:'1000000',...zero}} as PeriodFigures;
const detail={staff:{SX:{hours:'1',earned:'9000000'},BH:{hours:'1',earned:'3000000'}},components:{rent_kitchen:{amount:'4000000',once:'0'},power_kitchen:{amount:'1000000',once:'0'},office:{amount:'2000000',once:'1500000'}}} as unknown as ModelDetail;
const plan=buildPlan(finance,detail,'2026-12-20',1_200_000)!;

test('KH-07 strategy plan reconciles with the month report and uses the same break-even as the executive report',()=>{
 assert.equal(plan.costs.filter(cost=>['food','production','sales'].includes(cost.key)).reduce((sum,cost)=>sum+cost.month,0),36_000_000*31/20);
 assert.equal(plan.once,1_500_000);assert.equal(monthRevenue(plan),93_000_000);
 const D=(value:number)=>new Decimal(value),item=(amount:number,fixed:number,daily=false,once=0):CostDriver=>({name:'x',amount:D(amount),fixed:D(fixed),daily,once:D(once),goal:D(0),cap:D(0)});
 const model=simulateMonth({sales:'60000000',days:31,elapsed:20,target:'10',tax:finance.tax_months![0],items:[item(24e6,0,true),item(9e6,.5,true),item(3e6,1,true),item(4e6,1),item(1e6,.5),item(2e6,1,false,1.5e6),item(5e5,0,true),item(5e5,1),item(1e6,1)]})!.recurring;
 const base=runScenario(plan,baseScenario);
 for(const [mine,theirs] of [[base.profit,model.projectedProfit],[base.breakEven,model.breakEven],[base.target,model.goal]] as const)assert.ok(Math.abs(mine!-theirs!.toNumber())<1,`${mine} ${theirs}`);
 assert.ok(Math.abs(base.costs.reduce((sum,cost)=>sum+cost.amount,0)+base.profit!-base.revenue)<1);
 assert.ok(runScenario(plan,{...baseScenario,ingredient:10}).profit!<base.profit!);assert.ok(runScenario(plan,{...baseScenario,wasteCut:50}).profit!>base.profit!);
 assert.equal(Math.round(base.profit!-runScenario(plan,{...baseScenario,extra:2e6}).profit!),2e6);
});

test('KH-07 strategy keeps missing sources undetermined',()=>{
 assert.equal(buildPlan({...finance,cost_total_vnd:null},detail,'2026-12-20',0),null);
 assert.equal(buildPlan(finance,{...detail,components:null},'2026-12-20',0),null);
 assert.equal(buildPlan(finance,{...detail,staff:{SX:{hours:'1',earned:null}}},'2026-12-20',0),null);
 const gates=expansionGates(plan,null,[],{food:null,labour:15});
 assert.deepEqual(gates.map(gate=>gate.pass),[null,null,true,false,null,null]);
 assert.equal(priorityGains(plan,null,[],null).menu,null);
});

test('KH-05/07 menu groups and store roles',()=>{
 const row=(name:string,sold:number,price:number|null,cost:number|null)=>({product_id:name,code:name,name,sale_unit:'phần',sold_quantity:String(sold),realized_price_per_quantity_vnd:price==null?null:String(price),food_cost_per_quantity_vnd:cost==null?null:String(cost),cost_complete:cost!=null,revenue_complete:true});
 const menu=menuMatrix({rows:[row('A',100,20000,6000),row('B',100,20000,9000),row('C',5,30000,9000),row('D',5,10000,6000),row('E',9,10000,null)]} as unknown as FoodCostReport,40);
 assert.deepEqual(Object.fromEntries(menu.rows.map(item=>[item.name,item.group])),{A:'Chủ lực',B:'Bán nhiều, lời ít',C:'Lời khá, bán ít',D:'Xem lại'});
 assert.deepEqual(menu.unknown,['E']);assert.equal(menu.rows.find(item=>item.name==='B')!.priceAtCeiling,22500);
 const store=(name:string,month:number,now:number,before:number,days=7)=>({id:name,name,revenue_month:String(month),revenue:String(now),revenue_before:String(before),days,days_before:7,days_month:20,destroyed_month:'0',returned_month:'0'});
 const stores=storePortfolio({stores:[store('Nhỏ',2e6,7e5,7e5),store('Giảm',7e6,1e6,2e6),store('Lớn',5e7,1e7,1e7),store('Lệch',6e6,1e6,2e6,6)]} as unknown as Board);
 assert.deepEqual(stores.map(item=>[item.name,item.role,item.lost]),[['Lớn','Trụ cột',0],['Giảm','Giữ lại',1e6],['Lệch','Nuôi thêm',0],['Nhỏ','Điểm nhỏ',0]]);
 const point=newPointResult(plan,{rent:2e6,hours:10,wage:15000,other:0,sales:0,setup:0});
 assert.ok(Math.abs(newPointResult(plan,{rent:2e6,hours:10,wage:15000,other:0,sales:point.perDay!,setup:0}).profit)<1);
});

test('KH-07 growth threshold follows the previous month actual revenue, never the old threshold',()=>{
 const start={first:'2026-11-27',asOf:'2026-12-20',months:{'2026-11':10e6,'2026-12':60e6}},rows=growthMonths(start);
 assert.deepEqual([rows[0].month,rows[0].source,rows[0].revenue,rows[0].base],['2026-12','pace',93e6,null]);
 assert.equal(Math.round(rows[1].target!),102_300_000);assert.equal(rows[1].revenue,null);
 const later=growthMonths({first:'2026-11-27',asOf:'2027-02-28',months:{'2026-11':10e6,'2026-12':100e6,'2027-01':104e6,'2027-02':103e6}});
 assert.deepEqual(later.slice(0,3).map(row=>row.level.text),['Chưa so được','Có tăng, chưa đạt ngưỡng','Dậm chân tại chỗ']);
 assert.equal(Math.round(later[2].target!),114_400_000);
 const quarter=growthQuarters(later)[0];
 assert.deepEqual([quarter.label,quarter.baseMonth,quarter.target,quarter.level.text],['Quý 1/2027','2026-12',130e6,'Chậm tiến độ']);
 assert.equal(growthLadder(100,'2026-12',10,null)[1].target.toFixed(2),'121.00');
 const fresh=growthMonths({first:'2026-12-10',asOf:'2026-12-20',months:{'2026-12':5e6}});
 assert.deepEqual([fresh[0].source,fresh[0].revenue,fresh[1].target],['partial',null,null]);
});
