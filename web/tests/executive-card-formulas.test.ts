import test from 'node:test';
import assert from 'node:assert/strict';
import {buildExecutiveFormula,calculateExecutiveFinanceValues} from '../features/dashboard/executive-card-formulas';

const input={
 revenue:'10000',totalCosts:'6000',costsComplete:true,
 costs:{food_vnd:'2000',staff_vnd:'2500',interest_paid_vnd:'100',financial_vnd:'50',office_vnd:'500',fixed_vnd:'200',marketing_vnd:'100',recovery_vnd:'100',other_vnd:'300',maintenance_vnd:'50',depreciation_vnd:'100'},
};

test('KH-08/KH-10 executive card formulas use period values and expose concrete substitutions',()=>{
 const values=calculateExecutiveFinanceValues(input);
 assert.deepEqual(values,{grossProfit:'8000',pbt:'4000',financial:'150',operatingProfit:'4450',vat:'120',afterVat:'3880',personalIncomeTax:'58',pat:'3822',netMargin:'38.2'});
 assert.equal(buildExecutiveFormula('3',input).example,'10.000 − 2.000 = 8.000 đ');
 assert.equal(buildExecutiveFormula('14',input).example,'10.000 − 6.000 = 4.000 đ');
 assert.equal(buildExecutiveFormula('16',input).example,'(4.000 − 120) × 1,5% = 58 đ');
 assert.equal(buildExecutiveFormula('18',input).example,'3.822 ÷ 10.000 × 100% = 38,2%');
});

test('PBT and dependent tax formulas stay unavailable when period costs are incomplete',()=>{
 const incomplete={...input,costsComplete:false};
 assert.equal(calculateExecutiveFinanceValues(incomplete).pbt,null);
 assert.equal(buildExecutiveFormula('15',incomplete).example,null);
 assert.equal(buildExecutiveFormula('17',incomplete).result,null);
});
