import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateTargetRate,resolveCustomTargetFormula} from '../features/dashboard/custom-target-formulas';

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
