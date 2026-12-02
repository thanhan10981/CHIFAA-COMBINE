import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('saved kiosk order invoice remains visible with its print stylesheet',()=>{
 const component=readFileSync(new URL('../features/operations/kiosk-orders.tsx',import.meta.url),'utf8');
 const styles=readFileSync(new URL('../features/operations/kiosk-orders.css',import.meta.url),'utf8');
 const invoiceStyles=readFileSync(new URL('../features/orders/sales-invoice.css',import.meta.url),'utf8');
 assert.match(component,/features\/orders\/sales-invoice\.css/);
 assert.match(invoiceStyles,/\.sales-invoice\s*\{\s*display:\s*none\s*\}/);
 assert.match(styles,/\.kiosk-internal-receipt \.sales-invoice\s*\{\s*display:\s*block\s*\}/);
 assert.match(styles,/@media print[\s\S]*?\.kiosk-internal-receipt \.sales-invoice\s*\{\s*display:\s*block!important/);
});
