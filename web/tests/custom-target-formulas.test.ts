import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateTargetRate,evaluateTargetFormula,isTargetFormulaSource,resolveCustomTargetFormula,suggestTargetFormula} from '../features/dashboard/custom-target-formulas';

test('custom maintenance/equipment target resolves to maintenance plus depreciation over net revenue',()=>{
 assert.equal(resolveCustomTargetFormula('custom:Bảo trì, tân trang, bổ sung trang thiết bị (%)','Bảo trì, tân trang, bổ sung trang thiết bị (%)'),'maintenanceAndDepreciationRate');
 assert.equal(calculateTargetRate(['120000','30000'],'10000000'),'1.5');
});

test('custom loan target measures interest and financial expense, excluding loan principal',()=>{
 assert.equal(resolveCustomTargetFormula('custom:Vay nợ , lãi vay (%)','Vay nợ , lãi vay (%)'),'loanInterestRate');
 assert.equal(calculateTargetRate(['50000','10000'],'10000000'),'0.6');
});

test('custom targets remain unavailable when a source or net revenue is missing',()=>{
 assert.equal(calculateTargetRate(['120000',null],'10000000'),null);
 assert.equal(calculateTargetRate(['120000'],'0'),null);
 assert.equal(resolveCustomTargetFormula('custom:Chi phí khác','Chi phí khác'),null);
});

test('a new custom target formula computes A plus B divided by a chosen monthly source',()=>{
 const formula={version:1 as const,source_a:'maintenance_vnd',operator:'add' as const,source_b:'depreciation_vnd',denominator:'sales_revenue_vnd',multiplier:'100'};
 const result=evaluateTargetFormula(formula,{maintenance_vnd:'120000',depreciation_vnd:'30000',sales_revenue_vnd:'10000000'});
 assert.equal(result.value,'1.5');
 assert.equal(result.formulaText,'(120.000 + 30.000) ÷ 10.000.000 × 100%');
 assert.equal(evaluateTargetFormula({...formula,operator:'subtract'},{maintenance_vnd:'120000',depreciation_vnd:'30000',sales_revenue_vnd:'10000000'}).value,'0.9');
 assert.equal(evaluateTargetFormula({...formula,multiplier:'2'},{maintenance_vnd:'120000',depreciation_vnd:'30000',sales_revenue_vnd:'10000000'}).value,'0.03');
 assert.equal(evaluateTargetFormula(formula,{maintenance_vnd:'120000',depreciation_vnd:'30000',sales_revenue_vnd:'0'}).value,null);
});

test('the target form suggests existing target formulas and source keys stay allowlisted',()=>{
 assert.deepEqual(suggestTargetFormula('Bảo trì, tân trang, bổ sung trang thiết bị (%)'),{version:1,source_a:'maintenance_vnd',operator:'add',source_b:'depreciation_vnd',denominator:'sales_revenue_vnd',multiplier:'100'});
 assert.equal(isTargetFormulaSource('sales_revenue_vnd'),true);
 assert.equal(isTargetFormulaSource('custom_sql'),false);
});
