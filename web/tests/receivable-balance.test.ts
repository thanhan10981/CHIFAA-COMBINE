import test from 'node:test';
import assert from 'node:assert/strict';
import {canCollectReceivable,receivableBalance,receivableStatus} from '../features/entry/receivable-balance';

test('collection excludes excess payments, settled, missing and payable balances',()=>{
 for(const balance_vnd of ['-195000','0',null,undefined,'NaN',''])assert.equal(canCollectReceivable({kind:'receivable',balance_vnd}),false);
 assert.equal(canCollectReceivable({kind:'payable',balance_vnd:'195000'}),false);
 assert.equal(canCollectReceivable({kind:'receivable',balance_vnd:'84250'}),true);
 assert.equal(canCollectReceivable({kind:'receivable',balance_vnd:'9007199254740993'}),true);
});
test('excess payments have a distinct status and exact display magnitude without mutating source',()=>{
 const row={kind:'receivable',balance_vnd:'-195000'};
 assert.equal(receivableStatus(row),'Thu dư / cần đối soát');
 assert.equal(receivableBalance(row)?.abs().toFixed(0),'195000');
 assert.equal(row.balance_vnd,'-195000');
 assert.equal(receivableStatus({balance_vnd:'0'}),'Đã tất toán');
 assert.equal(receivableStatus({balance_vnd:'84250'}),'Phải thu');
 assert.equal(receivableStatus({balance_vnd:null}),'Chưa đủ dữ liệu');
});
