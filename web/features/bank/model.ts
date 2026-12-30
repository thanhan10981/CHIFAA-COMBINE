export type Receiving={bin:string;number:string;holder:string};
export type Transfer={id:string;paid_at:string;amount:string;content:string;target:'order'|'kiosk'|null;label:string|null;status:'booked'|'review'|'dismissed';reason:string|null;automatic:boolean};
export type Workspace={can_book:boolean;can_manage:boolean;enabled:boolean;provider:'mona'|'sepay'|null;account_id:string|null;has_secret:boolean;last_at:string|null;waiting:number;kiosks:{id:string;name:string;own:Receiving|null}[];rows:Transfer[]};
export const providers={mona:'MONA Pay',sepay:'SePay'} as const;
export const momoBin='971025';
const reasons:Record<string,string>={
 NO_MATCH:'Nội dung không có mã đơn hoặc mã hóa đơn.',AMOUNT_DIFFERS:'Số tiền khác số phải trả.',ORDER_ALREADY_PAID:'Đơn này đã nhận một lần chuyển khoản rồi.',ORDER_CLOSED:'Đơn đã bị từ chối hoặc hủy.',ORDER_NEEDS_STORE:'Đơn chưa chọn điểm bán.',
 DELIVERY_OVERDUE:'Đơn đã quá ngày giao mà chưa ghi giao. Ghi giao đơn trước.',NOTHING_OWED:'Điểm bán không còn nợ nhiều như số tiền này.',BILL_NOT_WAITING:'Hóa đơn ki-ốt không còn chờ chuyển khoản.',PERIOD_CLOSED:'Kỳ sổ đã khóa.',DAY_CLOSED:'Ngày của ki-ốt đã chốt.',BOOKING_FAILED:'Chưa ghi được, cần xem lại đơn.',
};
export const reasonText=(row:Pick<Transfer,'status'|'reason'>)=>row.reason?(reasons[row.reason]??(row.status==='dismissed'?row.reason:reasons.BOOKING_FAILED)):'';
export function bankError(message:string){
 const code=message.match(/[A-Z][A-Z_]{3,60}/)?.[0]??'';
 if(code==='FORBIDDEN')return 'Tài khoản này chưa có quyền làm việc đó.';
 if(code==='VERSION_CONFLICT')return 'Khoản này vừa được xử lý ở nơi khác. Danh sách đã tải lại.';
 if(code==='NO_MATCH')return 'Không tìm thấy đơn hoặc hóa đơn có mã này.';
 if(code==='SECRET_REQUIRED')return 'Dán khóa bảo mật của dịch vụ trước khi lưu.';
 if(code==='SECRET_TOO_SHORT')return 'Khóa bảo mật phải dài từ 16 đến 200 ký tự.';
 if(code==='REASON_REQUIRED')return 'Ghi lý do từ 3 ký tự.';
 return reasons[code]??'Chưa lưu được. Kiểm tra mạng rồi thử lại.';
}
export const bankName=(bin:string)=>bin===momoBin?'MoMo':bin==='970416'?'ACB':'Ngân hàng '+bin;
/** A code without an amount, for a sign on the counter. The customer types the amount. */
export const plainQr=(to:Receiving)=>`https://img.vietqr.io/image/${to.bin}-${to.number}-compact2.png?${new URLSearchParams({accountName:to.holder})}`;
