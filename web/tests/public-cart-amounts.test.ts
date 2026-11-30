import test from 'node:test';
import assert from 'node:assert/strict';
import {publicCartLineAmounts} from '../features/orders/public-cart-amounts';

test('public cart displays per-line quantity, discount and payable using existing rounding',()=>{
 assert.deepEqual(publicCartLineAmounts('15000','1','0.15'),{gross:'15000',discount:'2250',total:'12750'});
 assert.deepEqual(publicCartLineAmounts('15000','3','0.17'),{gross:'45000',discount:'7650',total:'37350'});
 assert.deepEqual(publicCartLineAmounts('15000','2','0'),{gross:'30000',discount:'0',total:'30000'});
});
