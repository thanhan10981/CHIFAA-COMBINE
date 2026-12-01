import test from 'node:test';
import assert from 'node:assert/strict';
import {assertKioskStockReportCurrent} from '../features/operations/kiosk-report-contract';

test('accepts received returns and internal delivery receipts as separate stock origins',()=>{
 const report={sources:[],inventory:[{origin_kind:'return',issued:'0.000000'},{origin_kind:'delivery',issued:'2.000000'}],sales:[],issues:[],delivery_sources:[],return_history:[],kiosk_delivery_scope_version:2,kiosk_price_basis_version:1,checked_at:'2026-12-01T00:00:00Z'};
 assert.doesNotThrow(()=>assertKioskStockReportCurrent(report));
 assert.equal(report.inventory[0].origin_kind,'return');
 assert.equal(report.inventory[1].origin_kind,'delivery');
});

test('rejects stale kiosk RPC responses instead of labeling every lot as a return',()=>{
 assert.throws(()=>assertKioskStockReportCurrent({inventory:[{received:'5',sold:'1',balance:'4'}]}),/migration 202612010110, 202612010111, 202612010112, 202612010114, 202612010115 và 202612010116/);
});
