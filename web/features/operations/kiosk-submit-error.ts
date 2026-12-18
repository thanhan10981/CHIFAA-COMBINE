const reasons:Record<string,string>={
 KIOSK_SOURCE_REQUIRED:'Tải lại trang và chọn kho ki-ốt xuất hàng đang hoạt động.',
 ACTIVE_STORE_REQUIRED:'Chọn lại điểm nhận hàng đang hoạt động.',
 KIOSK_ORDER_ADDRESS_REQUIRED:'Điểm bán chưa có địa chỉ hợp lệ để in trên hóa đơn.',
 KIOSK_ORDER_PHONE_REQUIRED:'Điểm bán chưa có số điện thoại hợp lệ.',
 INVALID_CONTACT:'Kiểm tra tên, địa chỉ và số điện thoại của điểm nhận hàng.',
 ORDER_CUTOFF:'Đã qua giờ nhận đơn cho ngày này.',
 DAILY_CAPACITY:'Ngày giao đã hết khả năng nhận đơn.',
 PRODUCT_NOT_AVAILABLE:'Có món vừa ngừng nhận đặt. Tải lại thực đơn.',
 PRICE_CHANGED:'Giá món vừa thay đổi. Tải lại thực đơn để kiểm tra.',
 TOPPING_REQUIRED:'Chọn topping đủ cho từng phần món.',
 TOPPING_NOT_AVAILABLE:'Topping vừa thay đổi. Tải lại thực đơn.',
 INVALID_ORDER_ITEMS:'Kiểm tra món và số lượng trong giỏ hàng.',
 INVALID_ORDER:'Ngày giao hoặc ca giao chưa hợp lệ.',
 FORBIDDEN:'Tài khoản thiếu quyền đặt hàng ki-ốt. Kiểm tra lại quyền với quản trị viên.',
 RATE_LIMIT:'Đã gửi quá nhiều đơn trong một phút. Vui lòng thử lại sau một phút.',
 IDEMPOTENCY_CONFLICT:'Mã gửi đã được sử dụng. Kiểm tra lịch sử đơn trước khi tạo đơn mới.',
};

export function kioskSubmitError(error:{code?:string;message?:string}){
 const code=error.code??'';
 if(['PGRST202','PGRST203','42883'].includes(code)){
  return {retrySame:false,message:`Phiên bản đặt hàng chưa khớp với máy chủ (${code}). Tải lại trang và kiểm tra ô Kho ki-ốt xuất hàng.`};
 }
 const reason=error.message?.split(':')[0]??'';
 if(/^(P0|22|23|42)/.test(code)||Object.hasOwn(reasons,reason)){
  const label=/^[A-Z][A-Z0-9_]{2,60}$/.test(reason)?reason:code;
  return {retrySame:false,message:Object.hasOwn(reasons,reason)?reasons[reason]:`Máy chủ từ chối đơn ki-ốt (${label}). Quay lại kiểm tra đơn hoặc báo mã lỗi này cho quản trị viên.`};
 }
 return {retrySame:true,message:'Chưa xác nhận được kết quả gửi. Bấm kiểm tra lại để gửi cùng mã đơn và tránh tạo trùng.'};
}
