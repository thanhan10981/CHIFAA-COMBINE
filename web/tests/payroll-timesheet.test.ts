import test from 'node:test';
import assert from 'node:assert/strict';
import {employeeTimesheet,type PayrollShift} from '../features/entry/payroll-timesheet';

const shift=(id:string,date:string,starts_at:string,ends_at:string,hourly_vnd:string,input:Record<string,unknown>|null={break_minutes:'0'},employee_id='a'):PayrollShift=>({id,employee_id,date,starts_at,ends_at,department:'SX',role_changed:false,hourly_vnd,journal_id:id,input});

test('KH-02 timesheet lists every day with clock times, overnight shifts, breaks and one-time allowances',()=>{
 const sheet=employeeTimesheet([
  shift('2','2026-12-02','2026-12-02T16:00:00Z','2026-12-03T00:00:00Z','28000',{break_minutes:'30',daily:'10000',support:'5000',advance:'50000',deduction:'2000'}),
  shift('1b','2026-12-01','2026-12-01T10:00:00Z','2026-12-01T12:20:00Z','15000'),
  shift('1a','2026-12-01','2026-12-01T01:00:00Z','2026-12-01T05:00:00Z','28000'),
  shift('x','2026-12-01','2026-12-01T01:00:00Z','2026-12-01T05:00:00Z','28000',{break_minutes:'0'},'b'),
 ],'a','2026-12','2026-12-03');
 assert.equal(sheet.days.length,31);assert.equal(sheet.days[0].weekday,'T3');assert.equal(sheet.days[5].sunday,true);
 assert.deepEqual(sheet.days[0].shifts.map(item=>[item.start,item.end]),[['08:00','12:00'],['17:00','19:20']]);
 const night=sheet.days[1].shifts[0];assert.deepEqual([night.start,night.end,night.overnight,night.hours.toString()],['23:00','07:00',true,'7.5']);
 assert.equal(sheet.days[2].state,'off');assert.equal(sheet.days[3].state,'future');
 assert.equal(sheet.workedDays,2);assert.equal(sheet.pay.toString(),'357000');
 assert.deepEqual([sheet.allowance,sheet.advance,sheet.deduction].map(String),['15000','50000','2000']);assert.equal(sheet.missingBreak,false);
});

test('KH-02 a shift without a recorded break is flagged, not silently treated as confirmed',()=>{
 const sheet=employeeTimesheet([shift('1','2026-02-28','2026-02-28T01:00:00Z','2026-02-28T09:00:00Z','15000',null)],'a','2026-02','2026-03-01');
 assert.equal(sheet.days.length,28);assert.equal(sheet.missingBreak,true);assert.equal(sheet.days[27].shifts[0].breakMinutes,null);
});
