import Decimal from 'decimal.js';
import type ExcelJS from 'exceljs';
import type {PayrollSummaryRow} from './payroll-summary';
import {employeeTimesheet,type PayrollShift} from './payroll-timesheet';

export const payrollExportKinds={receipt:'Bảng nhận lương (đã trừ tiền ứng)',payroll:'Bảng lương',advances:'Bảng ứng lương',timesheet:'Bảng chấm công'} as const;
export type PayrollExportKind=keyof typeof payrollExportKinds;
export type PayrollAdvanceRow={employee_id:string;advanced_on:string;amount_vnd:string;account_name:string|null;note:string;week_end?:string|null};
export type PayrollExportInput={month:string;today:string;employees:PayrollSummaryRow[];shifts:PayrollShift[];advances:PayrollAdvanceRow[]};
export type AdvanceItem={date:string|null;amount:Decimal;source:string;note:string};

const navy='FF173349',tint='FFEAF3F7',line='FFB9C7D3',moneyFormat='#,##0;[Red]-#,##0;"–"',hourFormat='#,##0.##;-#,##0.##;"–"',dateFormat='dd/mm/yyyy';
const departmentNames:Record<string,string>={SX:'Sản xuất',VP:'Văn phòng',BH:'Bán hàng'};
const excelDate=(date:string)=>new Date(`${date}T00:00:00Z`);
const shortDate=(date:string)=>`${date.slice(8)}/${date.slice(5,7)}`;
const vnd=(value:Decimal)=>value.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g,'.');

/** Every advance of one employee: separate vouchers plus amounts typed on a shift. Always adds up to the payroll total. */
export function advanceItems(employee:PayrollSummaryRow,shifts:PayrollShift[],advances:PayrollAdvanceRow[],month:string,today:string):AdvanceItem[]{
 const items:AdvanceItem[]=advances.filter(item=>item.employee_id===employee.employee_id&&!item.week_end).map(item=>({date:item.advanced_on,amount:new Decimal(item.amount_vnd),source:item.account_name??'',note:item.note}));
 for(const day of employeeTimesheet(shifts,employee.employee_id,month,today).days)for(const item of day.shifts)if(!item.advance.isZero())items.push({date:day.date,amount:item.advance,source:'',note:'Ứng khi chấm công'});
 items.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 const rest=new Decimal(employee.advance_vnd).minus(items.reduce((sum,item)=>sum.plus(item.amount),new Decimal(0)));
 if(!rest.isZero())items.push({date:null,amount:rest,source:'',note:'Chênh lệch so với bảng lương, cần kiểm tra'});
 return items;
}

type Column={title:string;width:number;format?:string;align?:'left'|'center'|'right'};
function startSheet(workbook:ExcelJS.Workbook,name:string,title:string,input:PayrollExportInput,columns:Column[],frozenColumns=0){
 const sheet=workbook.addWorksheet(name,{views:[{state:'frozen',ySplit:4,xSplit:frozenColumns,showGridLines:false}],pageSetup:{paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'4:4',horizontalCentered:true,margins:{left:.4,right:.4,top:.5,bottom:.5,header:.2,footer:.2}}});
 sheet.columns=columns.map(column=>({width:column.width}));
 sheet.getCell('A1').value=`CHIFAA | ${title.toLocaleUpperCase('vi')}`;sheet.getCell('A1').font={bold:true,size:16,color:{argb:navy}};sheet.getRow(1).height=26;
 sheet.getCell('A2').value=`Tháng ${input.month.slice(5)}/${input.month.slice(0,4)} · Ngày xuất ${shortDate(input.today)}/${input.today.slice(0,4)}${input.today.startsWith(input.month)?' · Tháng chưa kết thúc, số liệu tính đến ngày xuất':''}`;sheet.getCell('A2').font={color:{argb:'FF4A647B'}};
 const header=sheet.getRow(4);header.height=32;
 columns.forEach((column,index)=>{const cell=header.getCell(index+1);cell.value=column.title;cell.font={bold:true,color:{argb:'FFFFFFFF'}};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:navy}};cell.alignment={vertical:'middle',horizontal:'center',wrapText:true};cell.border=border;});
 return sheet;
}
const thin={style:'thin' as const,color:{argb:line}},border={top:thin,left:thin,bottom:thin,right:thin};
function addRow(sheet:ExcelJS.Worksheet,columns:Column[],values:ExcelJS.CellValue[],options:{bold?:boolean;height?:number}={}){
 const row=sheet.addRow(values);row.height=options.height??22;
 columns.forEach((column,index)=>{const cell=row.getCell(index+1);cell.border=border;cell.alignment={vertical:'middle',horizontal:column.align??(column.format?'right':'left'),wrapText:true,...(column.align==='center'?{}:{indent:1})};if(column.format)cell.numFmt=column.format;if(options.bold){cell.font={bold:true,color:{argb:navy}};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:tint}};}});
 return row;
}
const letter=(index:number):string=>index<=26?String.fromCharCode(64+index):letter(Math.floor((index-1)/26))+letter((index-1)%26+1);
/** Total row with live formulas, so a hand-corrected cell keeps the total right. */
function addTotal(sheet:ExcelJS.Worksheet,columns:Column[],label:string,totals:Record<number,Decimal>){
 const last=sheet.rowCount,values:ExcelJS.CellValue[]=columns.map((_,index)=>totals[index+1]?{formula:`SUM(${letter(index+1)}5:${letter(index+1)}${Math.max(last,5)})`,result:totals[index+1].toNumber()}:null);
 values[1]=label;return addRow(sheet,columns,values,{bold:true,height:26});
}
function signatures(sheet:ExcelJS.Worksheet,columnCount:number){
 sheet.addRow([]);const row=sheet.addRow([]),note=sheet.addRow([]);
 for(const [text,column] of [['Người lập bảng',2],['Người duyệt',Math.max(4,columnCount-1)]] as [string,number][]){row.getCell(column).value=text;row.getCell(column).font={bold:true};note.getCell(column).value='(Ký, ghi rõ họ tên)';note.getCell(column).font={italic:true,color:{argb:'FF6D8094'}};for(const cell of [row.getCell(column),note.getCell(column)])cell.alignment={horizontal:'center'};}
 for(let index=0;index<3;index++)sheet.addRow([]);
}
const sum=(rows:PayrollSummaryRow[],key:'base_vnd'|'allowance_vnd'|'gross_vnd'|'advance_vnd'|'deduction_vnd'|'paid_vnd'|'payable_vnd')=>rows.reduce((total,row)=>total.plus(row[key]),new Decimal(0));

function payrollSheets(workbook:ExcelJS.Workbook,input:PayrollExportInput,receipt:boolean){
 const columns:Column[]=[{title:'STT',width:6,align:'center'},{title:'Nhân viên',width:27},{title:'Mã NV',width:9,align:'center'},{title:'Bộ phận',width:19},{title:'Ngày công',width:8,format:hourFormat},{title:'Giờ công',width:9,format:hourFormat},{title:'Tiền công (đ)',width:16,format:moneyFormat},{title:'Phụ cấp (đ)',width:14,format:moneyFormat},{title:'Tổng lương (đ)',width:17,format:moneyFormat},...(receipt?[{title:'Các lần ứng lương',width:27} as Column]:[]),{title:'Đã ứng (đ)',width:15,format:moneyFormat},{title:'Khấu trừ (đ)',width:14,format:moneyFormat},{title:'Đã trả lương (đ)',width:15,format:moneyFormat},{title:receipt?'Còn được nhận (đ)':'Còn phải trả (đ)',width:16,format:moneyFormat},...(receipt?[{title:'Ký nhận',width:18} as Column]:[])];
 const sheet=startSheet(workbook,receipt?'Nhận lương':'Bảng lương',receipt?'Bảng nhận lương':'Bảng lương',input,columns,2),shift=receipt?1:0,advance=10+shift;
 let days=new Decimal(0),hours=new Decimal(0);
 input.employees.forEach((employee,index)=>{
  const sheetData=employeeTimesheet(input.shifts,employee.employee_id,input.month,input.today),items=receipt?advanceItems(employee,input.shifts,input.advances,input.month,input.today):[],row=index+5;days=days.plus(sheetData.workedDays);hours=hours.plus(sheetData.hours);
  addRow(sheet,columns,[index+1,employee.name,employee.code,employee.department,sheetData.workedDays,sheetData.hours.toNumber(),Number(employee.base_vnd),Number(employee.allowance_vnd),{formula:`G${row}+H${row}`,result:Number(employee.gross_vnd)},...(receipt?[items.map(item=>`${item.date?shortDate(item.date):'Khác'}: ${vnd(item.amount)}`).join('\n')||'Không ứng']:[]),Number(employee.advance_vnd),Number(employee.deduction_vnd),Number(employee.paid_vnd),{formula:`I${row}-${letter(advance)}${row}-${letter(advance+1)}${row}-${letter(advance+2)}${row}`,result:Number(employee.payable_vnd)},...(receipt?['']:[])],{height:receipt?Math.max(38,items.length*16+8):24});
  sheet.getRow(row).getCell(advance+3).font={bold:true,color:{argb:navy}};
 });
 addTotal(sheet,columns,`Tổng cộng · ${input.employees.length} nhân viên`,{5:days,6:hours,7:sum(input.employees,'base_vnd'),8:sum(input.employees,'allowance_vnd'),9:sum(input.employees,'gross_vnd'),[advance]:sum(input.employees,'advance_vnd'),[advance+1]:sum(input.employees,'deduction_vnd'),[advance+2]:sum(input.employees,'paid_vnd'),[advance+3]:sum(input.employees,'payable_vnd')});
 signatures(sheet,columns.length);
}
function advanceSheet(workbook:ExcelJS.Workbook,input:PayrollExportInput){
 const columns:Column[]=[{title:'STT',width:6,align:'center'},{title:'Nhân viên',width:24},{title:'Mã NV',width:10,align:'center'},{title:'Ngày ứng',width:14,format:dateFormat,align:'center'},{title:'Số tiền ứng (đ)',width:17,format:moneyFormat},{title:'Chi từ quỹ',width:20},{title:'Diễn giải',width:44},{title:'Ký nhận',width:18}];
 const sheet=startSheet(workbook,'Ứng lương','Bảng ứng lương',input,columns,2);let index=0;
 for(const employee of input.employees)for(const item of advanceItems(employee,input.shifts,input.advances,input.month,input.today))addRow(sheet,columns,[++index,employee.name,employee.code,item.date?excelDate(item.date):null,item.amount.toNumber(),item.source,item.note,''],{height:28});
 addTotal(sheet,columns,index?`Tổng cộng · ${index} lần ứng`:'Không có khoản ứng nào',{5:sum(input.employees,'advance_vnd')});signatures(sheet,columns.length);
}
function timesheetSheets(workbook:ExcelJS.Workbook,input:PayrollExportInput){
 const sheets=input.employees.map(employee=>({employee,data:employeeTimesheet(input.shifts,employee.employee_id,input.month,input.today)})),days=employeeTimesheet([], '',input.month,input.today).days;
 const grid:Column[]=[{title:'STT',width:5,align:'center'},{title:'Nhân viên',width:18},...days.map((day):Column=>({title:`${day.day}\n${day.weekday}`,width:7.8,align:'center'})),{title:'Ngày công',width:7,format:hourFormat},{title:'Giờ công',width:8,format:hourFormat}];
 const month=startSheet(workbook,'Chấm công tháng','Bảng chấm công',input,grid,2);
 month.getCell('A3').value='Mỗi ô: giờ vào ca, giờ kết ca, số giờ công. “+1” là kết ca sang ngày hôm sau. “–” là không có ca.';month.getCell('A3').font={italic:true,size:9,color:{argb:'FF6D8094'}};
 sheets.forEach(({employee,data},index)=>{const lines=Math.max(1,...data.days.map(day=>day.shifts.length*2+1)),row=addRow(month,grid,[index+1,employee.name,...data.days.map(day=>day.shifts.length?[...day.shifts.map(item=>`${item.start}\n${item.end}${item.overnight?'+1':''}`),String(day.hours.toDecimalPlaces(2)).replace('.',',')].join('\n'):day.state==='off'?'–':''),data.workedDays,data.hours.toNumber()],{height:Math.max(30,lines*12+6)});data.days.forEach((_,dayIndex)=>{row.getCell(dayIndex+3).font={size:8.5};});row.getCell(2).font={bold:true};});
 days.forEach((day,index)=>{if(day.sunday)for(let row=5;row<5+sheets.length;row++)month.getCell(row,index+3).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFFFF1E6'}};});
 const total=(key:'workedDays'|'hours')=>sheets.reduce((value,item)=>value.plus(item.data[key]),new Decimal(0));
 addTotal(month,grid,'Tổng cộng',{[days.length+3]:total('workedDays'),[days.length+4]:total('hours')});signatures(month,20);
 const detail:Column[]=[{title:'STT',width:6,align:'center'},{title:'Nhân viên',width:22},{title:'Mã NV',width:9,align:'center'},{title:'Ngày',width:13,format:dateFormat,align:'center'},{title:'Thứ',width:7,align:'center'},{title:'Giờ vào ca',width:11,align:'center'},{title:'Giờ kết ca',width:17,align:'center'},{title:'Nghỉ giữa ca (phút)',width:12,format:hourFormat},{title:'Giờ công',width:10,format:hourFormat},{title:'Bộ phận',width:18},{title:'Mức lương (đ/giờ)',width:13,format:moneyFormat},{title:'Tiền công (đ)',width:14,format:moneyFormat}];
 const list=startSheet(workbook,'Chấm công từng ngày','Chấm công từng ngày',input,detail,2);let index=0;
 for(const {employee,data} of sheets)for(const day of data.days)for(const item of day.shifts)addRow(list,detail,[++index,employee.name,employee.code,excelDate(day.date),day.weekday,item.start,item.end+(item.overnight?' hôm sau':''),item.breakMinutes??'Chưa rõ',item.hours.toNumber(),item.shift.department_name||departmentNames[item.shift.department]||item.shift.department,Number(item.shift.hourly_vnd),item.pay.toNumber()],{height:18});
 list.autoFilter={from:'A4',to:`L${Math.max(4,list.rowCount)}`};
 addTotal(list,detail,'Tổng cộng',{9:total('hours'),12:sheets.reduce((value,item)=>value.plus(item.data.pay),new Decimal(0))});
}

export async function createPayrollWorkbook(input:PayrollExportInput,kinds:PayrollExportKind[]){
 const Excel=(await import('exceljs')).default,workbook=new Excel.Workbook();workbook.creator='CHIFAA COMBINE';workbook.created=new Date();
 if(kinds.includes('receipt'))payrollSheets(workbook,input,true);
 if(kinds.includes('payroll'))payrollSheets(workbook,input,false);
 if(kinds.includes('advances'))advanceSheet(workbook,input);
 if(kinds.includes('timesheet'))timesheetSheets(workbook,input);
 // A partial font without a name falls back to a serif face in some spreadsheet apps.
 workbook.eachSheet(sheet=>sheet.eachRow(row=>row.eachCell({includeEmpty:true},cell=>{cell.font={size:11,...cell.font,name:'Arial'};})));
 return workbook;
}
export function payrollFileName(month:string,kinds:PayrollExportKind[]){
 const names:Record<PayrollExportKind,string>={receipt:'nhan-luong',payroll:'bang-luong',advances:'ung-luong',timesheet:'cham-cong'};
 return `chifaa-${kinds.length===1?names[kinds[0]]:'ho-so-luong'}-${month}.xlsx`;
}
