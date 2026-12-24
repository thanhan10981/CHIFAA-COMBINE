import test from 'node:test';
import assert from 'node:assert/strict';
import {boardIssues,ceilingLevel,changePercent,costRows,customTarget,share,type Board,type BoardTotals,type Targets} from '../features/dashboard/board-model';

const targets:Targets={foodCost:{value:'40',name:null},productionLabor:{value:'15',name:null},managementLabor:{value:'3',name:null},'custom:a':{value:'3',name:'Bảo trì, tân trang , bổ sung trang thiết bị'},'custom:b':{value:'5',name:'Vay nợ , lãi vay'}};

test('KH-06 alert levels follow points over the ceiling',()=>{
 assert.deepEqual([15,15.04,16.9,17,18.9,19].map(value=>ceilingLevel(value,15).text),['Trong mục tiêu','Trong mục tiêu','Cần theo dõi','Vượt ngưỡng','Vượt ngưỡng','Vượt ngưỡng nghiêm trọng']);
 assert.equal(ceilingLevel(null,15).tone,'unknown');assert.equal(ceilingLevel(20,null).text,'Chưa đặt trần');
 assert.equal(changePercent(5,0),null);assert.equal(share(1,0),null);
});

test('KH-01/06 cost rows add up to the reported total and compare each wage with its own ceiling',()=>{
 const costs={food_vnd:'400',staff_vnd:'260',fixed_vnd:'50',office_vnd:'20',delivery_vnd:'5',marketing_vnd:'0',maintenance_vnd:'10',depreciation_vnd:'0',interest_paid_vnd:'30',financial_vnd:'4',recovery_vnd:'0',other_vnd:'1'};
 const rows=costRows(costs,{SX:{earned:'150'},BH:{earned:'70'},VP:{earned:'30'}},targets),row=(key:string)=>rows.find(item=>item.key===key);
 assert.equal(rows.reduce((all,item)=>all+(item.amount??0),0),780);
 assert.deepEqual([row('SX')!.ceiling,row('BH')!.ceiling,row('VP')!.ceiling,row('office')!.ceiling],[15,null,3,null]);
 assert.equal(row('staff-rest')!.amount,10);assert.equal(row('financial')!.amount,34);assert.equal(row('financial')!.ceiling,5);assert.equal(row('maintenance')!.ceiling,3);
 assert.equal(costRows(costs,{SX:{earned:null}},targets).find(item=>item.key==='staff')!.amount,260);
 assert.equal(customTarget({},'loanInterestRate'),null);
});

test('KH-02/09 issues never call missing vouchers a drop in revenue',()=>{
 const total:BoardTotals={sold:'10',delivered:'10',destroyed:'0',returned:'0',made:'10',rejected:'0',material_cost:null};
 const period=(days:number,revenue:string)=>({start:'2026-12-21',end:'2026-12-22',days,documents:days,gross:revenue,revenue,hours:'8',produced:null,wages:{SX:'100'}});
 const board=(days:number):Board=>({as_of:'2026-12-22',periods:[period(days,'500'),period(2,'1000')],totals:[total,total],targets,missing_shifts:{BH:['2026-12-19']},low_stock:3,unknown_stock:0});
 assert.ok(boardIssues(board(2)).some(issue=>issue.title==='Doanh thu giảm'&&issue.level==='Xử lý ngay'));
 const uneven=boardIssues(board(1));
 assert.ok(!uneven.some(issue=>issue.title==='Doanh thu giảm'));
 assert.deepEqual(uneven.map(issue=>issue.level),['Xử lý ngay','Xử lý ngay','Bổ sung số liệu']);
 assert.deepEqual(boardIssues({as_of:null}),[]);
});
