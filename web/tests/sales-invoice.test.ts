import assert from 'node:assert/strict';
import test from 'node:test';
import {invoiceAmounts,invoiceRows,invoiceMoneyWords,invoicePayable,invoicePaymentForOrder,invoiceSubtotalExpression,vietQrQuickLink,SalesInvoice,type InvoiceLine} from '../features/orders/sales-invoice';

const line=(code:string,overrides:Partial<InvoiceLine>={}):InvoiceLine=>({order_item_id:code,product_code:code,product_name:code,sale_unit:'phần',ordered_quantity:'2',price_vnd:'15000',discount_rate:'0.17',...overrides});
test('invoice follows template, keeps unlisted/duplicate lines and leaves missing products blank without mutating snapshots',()=>{
 const lines=[line('CCC-NC'),line('NEW'),line('CN-CNM'),line('CN-XXPM'),line('CN-XXPM',{order_item_id:'second',price_vnd:'16000'})],before=structuredClone(lines);
 const rows=invoiceRows(lines);
 assert.deepEqual(rows.main.map(row=>row.code),['CN-XXPM','CN-XXPM','CN-XXMY','CN-TERI','CN-GPM','CN-BV','CN-CNM','CC','CCC','CN-MY','NEW']);
 assert.deepEqual(rows.whole.map(row=>row.code),['CC-NC','CCC-NC']);
 assert.equal(rows.main[2].line,null);assert.equal(rows.whole[0].line,null);
 assert.equal([...rows.main,...rows.whole].filter(row=>row.line).length,lines.length);
 assert.deepEqual(lines,before);
});
test('invoice totals match PostgreSQL per-line half-up rounding for mixed rates, whole rolls, fractions and large exact amounts',()=>{
 const lines=[line('CN-XXPM',{ordered_quantity:'0.5',price_vnd:'1',discount_rate:'0.15'}),line('CC-NC',{ordered_quantity:'1',price_vnd:'10000',discount_rate:'0'}),line('CN-CNM',{ordered_quantity:'3',price_vnd:'15000',discount_rate:'0.17'})];
 assert.deepEqual(invoiceAmounts(lines),{gross:'55001',net:'47350',discounts:[{rate:'0.15',amount:'1'},{rate:'0.17',amount:'7650'}]});
 assert.equal(invoiceAmounts([line('X',{ordered_quantity:'999999999',price_vnd:'999999999',discount_rate:'0'})]).net,'999999998000000001');
 assert.deepEqual(invoiceAmounts([]),{gross:'0',net:'0',discounts:[]});
});
test('invoice subtotal shows total quantity times unit price, grouping different units/prices clearly',()=>{
 assert.equal(invoiceSubtotalExpression([line('A',{ordered_quantity:'30'}),line('B',{ordered_quantity:'46'})]),'76 × 15.000');
 assert.equal(invoiceSubtotalExpression([line('A',{ordered_quantity:'3',sale_unit:'Phần'}),line('B',{ordered_quantity:'2',sale_unit:'Hộp',price_vnd:'20000'})]),'3 Phần × 15.000 + 2 Hộp × 20.000');
 assert.equal(invoiceSubtotalExpression([]),'');
});
test('invoice spells payable in Vietnamese without rounding through Number',()=>{
 for(const [value,expected] of [['0','Không đồng'],['597600','Năm trăm chín mươi bảy nghìn sáu trăm đồng'],['1000001','Một triệu không trăm lẻ một đồng'],['1015000000','Một tỷ không trăm mười lăm triệu đồng'],['25000','Hai mươi lăm nghìn đồng']])assert.equal(invoiceMoneyWords(value),expected);
});
test('invoice subtracts the saved prior-order credit from payable and QR amount',()=>{
 const lines=[line('A',{ordered_quantity:'2',price_vnd:'30000',discount_rate:'0.17'})];
 assert.equal(invoicePayable(lines,'12000'),'37800');
 assert.equal(invoicePayable(lines,'999999'),'0','credit cannot make the printed payable negative');
 const payment=invoicePaymentForOrder([{id:'bank',kind:'bank',bank_bin:'970415',account_number:'113366668888',account_holder:'CHIFAA COMPANY'}],null,lines,'a1b2c3d4-0000',null,'12000');
 assert.equal(payment?.amount,'37800');
 const tree=SalesInvoice({order:{id:'a1b2c3d4-0000',delivery_date:'2026-11-30',store_name:null,guest_name:'Store',guest_address:null,note:null},lines,oldDeductionVnd:'12000'});
 const textContent=(node:unknown):string=>node===null||node===undefined||typeof node==='boolean'?'':typeof node==='string'||typeof node==='number'?String(node):Array.isArray(node)?node.map(textContent).join(''):typeof node==='object'&&'props' in node?textContent((node as {props:{children?:unknown}}).props.children):'';
 const text=textContent(tree);
 assert.ok(text.includes('Trừ tiền đơn cũ'));
 assert.ok(text.includes('37.800'));
 assert.ok(text.includes('Ba mươi bảy nghìn tám trăm đồng'));
});

test('VietQR link locks the payable amount and order reference into the bank transfer QR',()=>{const url=vietQrQuickLink({bank_bin:'970415',account_number:'113366668888',account_holder:'CHIFAA COMPANY',amount:'47350',order_code:'A1B2C3D4'});assert.ok(url);const parsed=new URL(url);assert.equal(parsed.hostname,'img.vietqr.io');assert.equal(parsed.searchParams.get('amount'),'47350');assert.equal(parsed.searchParams.get('addInfo'),'THANH TOAN DON HANG A1B2C3D4');assert.equal(parsed.searchParams.get('accountName'),'CHIFAA COMPANY');assert.equal(vietQrQuickLink({bank_bin:'9704',account_number:'12',account_holder:'A',amount:'0',order_code:'X'}),null);});
test('every printed invoice uses a saved VietQR account and the full invoice payable amount',()=>{
 const bankA={id:'bank-a',kind:'bank',bank_bin:'970415',account_number:'113366668888',account_holder:'CHIFAA COMPANY'},bankB={id:'bank-b',kind:'bank',bank_bin:'970416',account_number:'998877665544',account_holder:'CHIFAA SECOND'};
 const lines=[line('A',{ordered_quantity:'2',price_vnd:'30000',discount_rate:'0.17'})];
 assert.deepEqual(invoicePaymentForOrder([{...bankA,id:'cash',kind:'cash'},bankA,bankB],null,lines,'a1b2c3d4-0000'),{bank_bin:'970415',account_number:'113366668888',account_holder:'CHIFAA COMPANY',amount:'49800',order_code:'A1B2C3D4'});
 assert.equal(invoicePaymentForOrder([bankA,bankB],'bank-b',lines,'a1b2c3d4-0000')?.bank_bin,'970416','settlement account is preferred when available');
 assert.equal(invoicePaymentForOrder([bankA,bankB],'bank-b',lines,'a1b2c3d4-0000','12345')?.amount,'12345','entered transfer amount is retained while settling');
 assert.equal(invoicePaymentForOrder([bankA,bankB],null,lines,'a1b2c3d4-0000',null,'0','10000')?.amount,'59800','the bill includes old debt as a separate carry-forward amount');
 assert.equal(invoicePaymentForOrder([bankA,bankB],'bank-b',lines,'a1b2c3d4-0000','0')?.amount,'49800','invalid/zero override falls back to the full invoice total');
 assert.equal(invoicePaymentForOrder([{...bankA,id:'bank-a',account_number:null},bankB],'bank-a',lines,'a1b2c3d4-0000'),null,'an incomplete selected bank is never silently replaced by a different account');
 assert.equal(invoicePaymentForOrder([{...bankA,account_number:null}],null,lines,'a1b2c3d4-0000'),null,'incomplete saved accounts cannot create QR codes');
});

test('invoice includes configured QR, customer phone, Bong Son date and both signature blocks',()=>{
 const lines=[line('CN-XXPM',{ordered_quantity:'2',price_vnd:'15000',discount_rate:'0'})];
 const payment=invoicePaymentForOrder([{id:'bank',kind:'bank',bank_bin:'970415',account_number:'113366668888',account_holder:'CHIFAA COMPANY'}],null,lines,'a1b2c3d4-0000');
 const tree=SalesInvoice({order:{id:'a1b2c3d4-0000',delivery_date:'2026-11-30',store_name:null,guest_name:'Nguyen Thi Mai',guest_phone:'0985447938',guest_address:'Bong Son',note:null},lines,payment});
 const textContent=(node:unknown):string=>{if(typeof node==='string'||typeof node==='number')return String(node);if(Array.isArray(node))return node.map(textContent).join('');if(node&&typeof node==='object'&&'props' in node)return textContent((node as {props:{children?:unknown}}).props.children);return '';};
 const nodes:{type:unknown;props:Record<string,unknown>}[]=[];const visit=(node:unknown)=>{if(Array.isArray(node)){node.forEach(visit);return;}if(node&&typeof node==='object'&&'props' in node){const element=node as {type:unknown;props:Record<string,unknown>};nodes.push(element);visit(element.props.children);}};visit(tree);
 const text=textContent(tree);
 assert.ok(nodes.some(node=>node.props.src===vietQrQuickLink(payment!)));
 assert.ok(text.includes('0985447938'));
 assert.ok(text.includes('B\u1ed3ng S\u01a1n, ng\u00e0y 30 th\u00e1ng 11 n\u0103m 2026'));
 assert.ok(text.includes('B\u00caN NH\u1eacN H\u00c0NG'));
 assert.ok(text.includes('B\u00caN GIAO H\u00c0NG'));
});
