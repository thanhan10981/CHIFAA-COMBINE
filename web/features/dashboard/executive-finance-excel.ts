export type ExecutiveFinanceExportRow={label:string;amount:string|null;revenueRatio:string|null;note:string};

export async function createExecutiveFinanceWorkbook(input:{start:string;end:string;rows:ExecutiveFinanceExportRow[];cashBalance:string|null;bankBalance:string|null}){
 const ExcelJS=(await import('exceljs')).default;
 const workbook=new ExcelJS.Workbook();
 workbook.creator='CHIFAA COMBINE';
 workbook.subject='Báo cáo kết quả kinh doanh';
 workbook.created=new Date();
 const sheet=workbook.addWorksheet('Kết quả kinh doanh',{views:[{state:'frozen',ySplit:5,showGridLines:false}]});
 sheet.columns=[{width:64},{width:24,style:{numFmt:'#,##0;[Red](#,##0);–'}},{width:22,style:{numFmt:'0.00%;[Red](0.00%);0.00%'}},{width:72}];
 sheet.mergeCells('A1:D1');sheet.getCell('A1').value='CHIFAA FOOD | BÁO CÁO KẾT QUẢ KINH DOANH';
 sheet.getCell('A1').font={bold:true,size:16,color:{argb:'FFFFFFFF'}};sheet.getCell('A1').fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF167A43'}};sheet.getRow(1).height=30;
 sheet.mergeCells('A2:D2');sheet.getCell('A2').value=`Kỳ báo cáo: ${input.start} — ${input.end}`;sheet.getCell('A2').font={bold:true,color:{argb:'FF173349'}};
 sheet.mergeCells('A3:D3');sheet.getCell('A3').value=`Ngày xuất: ${new Date().toLocaleDateString('vi-VN')} · Các tỷ lệ tính trên doanh thu thuần`;
 sheet.addRow([]);
 const header=sheet.addRow(['HẠNG MỤC','SỐ TIỀN (VND)','% DOANH THU THUẦN','NGUỒN / GHI CHÚ']);header.height=26;
 header.eachCell(cell=>{cell.font={bold:true,color:{argb:'FFFFFFFF'}};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF173349'}};cell.alignment={vertical:'middle',horizontal:'center',wrapText:true};});
 for(const row of input.rows){
  const added=sheet.addRow([row.label,row.amount==null?null:Number(row.amount),row.revenueRatio==null?null:Number(row.revenueRatio)/100,row.note]);
  added.height=30;added.eachCell(cell=>{cell.alignment={vertical:'middle',wrapText:true};});
  if(/^([3]|11|14|17)\./.test(row.label)){added.font={bold:true,color:{argb:'FF173349'}};added.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFEAF3F7'}};}
 }
 sheet.addRow([]);
 const cashHeader=sheet.addRow(['SỐ DƯ QUỸ','SỐ TIỀN (VND)','','']);cashHeader.font={bold:true,color:{argb:'FFFFFFFF'}};cashHeader.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF173349'}};
 sheet.addRow(['Tiền mặt',input.cashBalance==null?null:Number(input.cashBalance),'',input.cashBalance==null?'Chưa đủ dữ liệu số dư tại ngày tham chiếu':'Số dư tại ngày tham chiếu']);
 sheet.addRow(['Ngân hàng / chuyển khoản',input.bankBalance==null?null:Number(input.bankBalance),'',input.bankBalance==null?'Chưa đủ dữ liệu số dư tại ngày tham chiếu':'Số dư tại ngày tham chiếu']);
 const output=await workbook.xlsx.writeBuffer();
 return new Blob([output as BlobPart],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

export function downloadExecutiveFinanceWorkbook(blob:Blob,start:string,end:string){
 const normalize=(value:string)=>value.replaceAll('-','');
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=`chifaa-bao-cao-tai-chinh-${normalize(start)}-${normalize(end)}.xlsx`;link.click();
 window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
