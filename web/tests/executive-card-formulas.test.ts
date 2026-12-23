import test from 'node:test';
import assert from 'node:assert/strict';
import {buildExecutiveFormula,calculateExecutiveFinanceValues} from '../features/dashboard/executive-card-formulas';

const input={
 taxMonths:[{month:'2026-12-01',whole:true,revenue:'10000'}],
 revenue:'10000',totalCosts:'6000',costsComplete:true,
 costs:{food_vnd:'900',purchases_vnd:'2000',staff_vnd:'2500',interest_paid_vnd:'100',financial_vnd:'50',office_vnd:'500',fixed_vnd:'200',marketing_vnd:'100',recovery_vnd:'100',other_vnd:'300',maintenance_vnd:'50',depreciation_vnd:'100'},
};

test('KH-08/KH-10 executive card formulas use period values and expose concrete substitutions',()=>{
 const values=calculateExecutiveFinanceValues(input);
 assert.deepEqual(values,{grossProfit:'9100',pbt:'4000',financial:'150',operatingProfit:'4450',vat:'300',afterVat:'3700',personalIncomeTax:'0',pat:'3700',netMargin:'37'});
 assert.equal(buildExecutiveFormula('3',input).example,'10.000 − 900 = 9.100 đ');
 assert.equal(buildExecutiveFormula('14',input).example,'10.000 − 6.000 = 4.000 đ');
 assert.equal(buildExecutiveFormula('16',input).example,'Tổng thuế TNCN theo tháng = 0 đ');
 assert.equal(buildExecutiveFormula('18',input).example,'3.700 ÷ 10.000 × 100% = 37%');
});

test('Income remains unknown when costs are missing, revenue tax remains independent',()=>{
 const incomplete={...input,costsComplete:false};
 assert.equal(calculateExecutiveFinanceValues(incomplete).pbt,null);
 assert.equal(buildExecutiveFormula('15',incomplete).result,'300');
 assert.equal(buildExecutiveFormula('17',incomplete).result,null);
});

test('KH-08 management taxes never turn into refunds when profit is negative',()=>{
 const loss=calculateExecutiveFinanceValues({...input,taxMonths:[{...input.taxMonths[0],revenue:'6000'}],revenue:'6000',totalCosts:'10000'});
 assert.deepEqual([loss.pbt,loss.vat,loss.personalIncomeTax,loss.pat],['-4000','180','0','-4180']);
});
