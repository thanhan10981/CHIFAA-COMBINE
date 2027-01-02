# 2027-01-02 — Ki-ốt: chi phí trả từ Sổ quỹ chung và bảng thu hồi vốn (KH-05/KH-08)

- Phiếu chi của ki-ốt có thêm lựa chọn “Đã chi từ Sổ quỹ chung”: tính vào lãi lỗ ki-ốt, không trừ quỹ ki-ốt và không tự tạo phiếu ở Sổ quỹ. Chỉ chủ cửa hàng dùng được. Dùng cho mái che (chia 12 tháng) và tiền nhà trả trước (chia 6 tháng).
- Lãi lỗ có thẻ “Thu hồi vốn”: lãi ki-ốt trước tiền nhà và khấu hao, cộng dồn theo tháng, bù dần tiền nhà trả trước, sửa sang và tài sản. Phần chia tháng được cộng lại trước khi bù nên không tính hai lần. Tháng thiếu giá vốn thì không báo số.
- Bảng “Khoản chia nhiều tháng” hiện mọi khoản còn hiệu lực, trước đây chỉ hiện khoản ghi trong tháng đang xem.
- Migration `202701020182_kiosk_common_fund_costs.sql`: đổi một ràng buộc, vá hai hàm; dừng và không đổi gì nếu hàm khác bản đã biết. Không sửa số liệu cũ.
- Bằng chứng: `kiosk-shop.test.ts` 12/12; typecheck, lint, build đạt; bấm thử với cơ sở dữ liệu thử. Chưa áp dụng trên cloud, chưa nhập số thật.

# 2027-01-02 — Bảng lương trừ tiền đã trả; trả lương tuần (KH-02/KH-05/KH-08)

- Bảng lương, bảng chấm công từng người và tệp Excel có thêm “Đã trả lương”. Còn phải trả = lương + phụ cấp − ứng − khấu trừ − đã trả lương; trả hết thì về 0. Trước đây phiếu “Thanh toán lương” đã vào Sổ quỹ nhưng bảng không trừ.
- Nút “Trả lương tuần”: chọn nhân viên và tuần (thứ Hai đến Chủ nhật), xem ngày công, số còn phải trả đến hết tuần sau khi trừ các khoản đã nhận, rồi trả. Một lần lưu ghi Sổ quỹ và giảm số còn phải trả, không tăng chi phí nhân sự. Cơ sở dữ liệu từ chối trả quá số còn phải trả nên không trả trùng một tuần.
- Tuần vắt qua hai tháng tách theo tháng; phần cuối tháng trả được trong tháng kế tiếp. Tháng đã chốt thì nút này trả hết dòng lương còn lại. Phụ cấp tháng tính vào tuần cuối tháng. Trả nhầm thì xóa phiếu rồi trả lại.
- Migration `202701020181_weekly_wage_settlement.sql`: thêm một hàm, vá ba hàm; dừng và không đổi gì nếu hàm khác bản đã biết. Không sửa số liệu cũ.
- Bằng chứng: `payroll-week.test.ts` 5/5, các bộ lương, Sổ quỹ, báo cáo liên quan; typecheck, lint, build đạt; bấm thử với cơ sở dữ liệu thử ở 1366 và 390 điểm ảnh. Chưa áp dụng trên cloud.

# 2027-01-02 — Nộp tiền mặt vào tài khoản ngân hàng trên Sổ quỹ (KH-05/KH-08)

- Sổ quỹ có nút “Nộp tiền vào ngân hàng” và loại phiếu cùng tên. Một lần lưu ghi hai dòng cùng ngày, cùng số tiền: quỹ tiền mặt giảm, tài khoản ngân hàng tăng. Sửa hoặc xóa từ dòng nào cũng đổi cả hai dòng.
- Khoản nộp không phải doanh thu, chi phí, thu khác hay chi khác: tổng thu chi của dashboard, báo cáo điều hành và dòng tổng Sổ quỹ không tính. Dòng chốt cuối ngày và bảng đối chiếu từng quỹ vẫn tính để số dư đúng.
- Từ chối khi số tiền lớn hơn tiền mặt trên sổ của ngày nộp hoặc của hôm nay, ngày nộp sau hôm nay, hoặc chọn sai loại quỹ.
- Migration `202701020180_cash_to_bank_deposit.sql`: thêm một cột, thay một view, vá ba hàm; dừng và không đổi gì nếu hàm khác bản đã biết.
- Bằng chứng: `cash-deposit.test.ts` 3/3 và các bộ kiểm thử Sổ quỹ, báo cáo liên quan; typecheck, lint, build đạt; bấm thử với cơ sở dữ liệu thử ở 1366 và 390 điểm ảnh. Chưa áp dụng trên cloud.

# 2026-12-31 — Ki-ốt hiện tiền mặt thực nhận và tiền chuyển khoản (KH-04/KH-05/KH-08)

- Tổng quan của ki-ốt có thêm thẻ “Tiền thực nhận”: tiền mặt, chuyển khoản và tổng của ngày đang xem. Bán qua POS thì tự cộng từ hóa đơn đã thu (trừ tiền thối, không tính hóa đơn hủy và chuyển khoản còn chờ). Bán không bấm máy thì nhập tổng hai số; số nhập tay được ưu tiên và ghi tên người nhập. Chưa có số nào thì hiện “—”, không hiện 0.
- Dòng dưới thẻ cho biết Sổ quỹ chung đã ghi thu bao nhiêu tiền cơm trong ngày để đối chiếu. Thẻ chỉ để theo dõi: không ghi Sổ quỹ, doanh thu, tồn kho hay số tiền phải có khi chốt ngày.
- Migration `202612310179_kiosk_takings.sql`: một bảng mới, vá hai hàm; dừng và không đổi gì nếu hàm khác bản đã biết.
- Bằng chứng: `kiosk-shop.test.ts` 10/10, `bank-transfers.test.ts` và `design-contract.test.ts` đạt; typecheck, lint, build đạt; bấm thử với cơ sở dữ liệu thử ở 1366 và 390 điểm ảnh. Chưa áp dụng trên cloud.

# 2026-12-31 — Hai mã QR chuyển khoản, tự duyệt khi tiền vào (KH-04/KH-05/KH-08)

- Trang “Mã QR & tiền chuyển khoản”: mã của tài khoản công ty cho đơn các điểm bán, mã riêng của ki-ốt (có thể là MoMo), danh sách tiền vào và khoản chờ xem lại. Ki-ốt dùng mã nào thì màn hình POS tạo mã đó, đã điền số tiền.
- Địa chỉ `/api/bank-in` nhận thông báo có chữ ký HMAC từ MONA Pay hoặc SePay; cơ sở dữ liệu tự kiểm tra chữ ký, khóa không nằm trong mã nguồn hay Vercel. Chỉ tự ghi khi nội dung có đúng một mã và số tiền đúng bằng số phải trả; còn lại chờ người xem. Báo trùng không ghi hai lần.
- Đơn chưa giao: tự duyệt, tiền vào Sổ quỹ hôm nhận; kho và doanh thu vẫn theo lúc ghi giao, khi giao tự dùng khoản đã nhận. Đơn đã giao còn nợ: tự trừ nợ. Hóa đơn ki-ốt: tự hoàn tất nếu ki-ốt dùng tài khoản công ty. MoMo chưa có báo tự động, người bán xác nhận tay.
- Migration `202612310178_bank_transfers.sql`: bảng mới và vá một chỗ trong `kiosk_shop_day`; dừng nếu hàm khác bản đã biết. Mặc định tắt.
- Bằng chứng: `bank-transfers.test.ts` 7/7; typecheck, lint, build đạt; gửi thông báo ký thật qua máy chủ Next với cơ sở dữ liệu thử; bấm thử ở 1366 và 390 điểm ảnh. Chưa nối dịch vụ thật, chưa quét mã bằng điện thoại, chưa áp dụng trên cloud.

# 2026-12-30 — Vai trò Quản lý ki-ốt; sửa lỗi không lưu được giá món đã có (KH-08/KH-02)

- Trong Chấm công của ki-ốt, chủ cửa hàng chọn vai trò “Quản lý ki-ốt” cho một tài khoản. Người này dùng mọi tính năng của cửa hàng ki-ốt đó: món, giá, công thức, hủy hóa đơn, thu chi đủ loại, sửa ngày cũ, mở lại ngày, lãi lỗ, thêm hoặc khóa người bán. Không thấy bếp, điểm bán khác, tổng doanh thu; không tự đặt hoặc sửa quyền quản lý.
- Hai nút của ki-ốt chạm ra ngoài vẫn chỉ chủ cửa hàng dùng: nộp tiền về Sổ quỹ chung, và chọn ca nào thuộc ki-ốt. Quản lý chỉ thấy ca đã xếp cho ki-ốt, không thấy tài khoản quỹ chung.
- Sửa lỗi có từ migration 175: lưu thay đổi của món, công thức hoặc nguyên liệu đã có luôn báo lỗi, vì tên biến trùng tên cột. Thêm mới không bị ảnh hưởng.
- Migration `202612300177_kiosk_manager.sql`: thêm một cột, vá hai hàm; dừng và không đổi gì nếu hàm hiện có khác bản đã biết.
- Bằng chứng: `kiosk-shop.test.ts` 9/9; typecheck, lint, build đạt; bấm thử trên Chromium với cơ sở dữ liệu thử ở 1366 và 390 điểm ảnh. Chưa áp dụng trên cloud.

# 2026-12-29 — Ký hiệu NB và CTV cho điểm bán nội bộ, cộng tác viên (KH-04/KH-05)

- Tên điểm bán bắt đầu bằng “NB · ” (nội bộ) hoặc “CTV · ” (cộng tác viên) thì cơ sở dữ liệu tự áp dụng: không chiết khấu dù chính sách đang bật; hàng thu hồi và hàng hủy giảm công nợ, doanh thu của chính đơn đó theo giá bán, không tạo khoản cấn cho đơn sau. Cửa hàng có kho ki-ốt theo cùng quy tắc trả hàng. Danh mục điểm bán có ô “Loại điểm bán” tự đặt ký hiệu.
- Migration `202612290176_own_store_rules.sql` vá các hàm tính chiết khấu, ghi hàng trả và bảng đơn; dừng và không đổi gì nếu hàm hiện có khác bản đã biết. Chứng từ cũ không đổi. Bỏ ký hiệu là về quy tắc khách.
- Phiếu thu hồi của điểm bán nội bộ, cộng tác viên, ki-ốt đã cấn hết vào đơn nên hàm đảo phiếu hiện có sẽ từ chối, như phiếu đã cấn đơn sau.
- Bằng chứng: `own-store.test.ts` 5/5, `delivery-money.test.ts` 9/9; typecheck, lint, build đạt; các lỗi còn lại của bộ kiểm thử giống hệt mã trước khi sửa; thử bấm màn hình với dữ liệu giả ở 1440 và 390 điểm ảnh. Chưa áp dụng trên cloud.

# 2026-12-29 — Xuất Excel bảng lương, chấm công, ứng lương và bảng nhận lương (KH-02)

- Trang Bảng lương có nút “Xuất Excel”: chọn một hoặc nhiều bảng của tháng đang xem, gồm bảng nhận lương đã trừ từng lần ứng và có ô ký nhận, bảng lương, bảng ứng lương, bảng chấm công cả tháng kèm danh sách từng ngày. Khổ A4 ngang, in được ngay.
- Tệp tạo trên máy người dùng từ số liệu trang đang hiện, không ghi dữ liệu. Tổng tiền ứng luôn bằng bảng lương; phần không có phiếu chi tiết hiện thành dòng “cần kiểm tra”. Không đổi công thức lương, không có migration.
- Bằng chứng: `payroll-excel.test.ts` 2/2; typecheck, lint, build đạt; tải tệp thử bằng dữ liệu giả ở 1568 và 390 điểm ảnh, mở và in thử bằng LibreOffice. Chưa xuất với dữ liệu thật.

# 2026-12-29 — Bảng lương có chấm công từng ngày (KH-02)

- Trang Bảng lương thêm khung “Chấm công từng ngày”: bảng cả tháng với giờ vào ca, giờ kết ca, giờ công mỗi ngày của từng nhân viên; chọn một người thì thấy từng ngày kèm nghỉ giữa ca, bộ phận, mức lương, tiền công, phụ cấp, ứng và khấu trừ, sửa được ca ngay tại dòng.
- Tính từ các ca đã ghi trong Chấm công, không ghi thêm dữ liệu. Số phải trả lấy từ bảng lương tháng; nếu cộng từng ngày lệch với bảng lương thì hiện cảnh báo. Không đổi công thức lương, không có migration.
- Bằng chứng: `payroll-timesheet.test.ts` 2/2; `connected-entry.test.ts` nhóm KH-02 3/3, trong đó tổng từng ngày bằng lương do cơ sở dữ liệu tính; typecheck, lint, build đạt; xem thử dữ liệu giả ở 1568 và 390 điểm ảnh. Chưa chạy trên dữ liệu thật.

# 2026-12-25 — Bảng Nhập hàng nhiều vật tư cuộn được, nút lưu luôn hiện (KH-05)

- Nguyên nhân: bảng bị giới hạn theo chiều cao cửa sổ và ẩn phần tràn, không có thanh cuộn. Trên cửa sổ thấp, phần thanh toán và nút “Ghi phiếu nhập hàng” bị che; ô chọn ngày thêm sáng 25/12 làm bảng cao hơn nên lỗi xuất hiện cả trên màn hình lớn.
- Sửa CSS: cả bảng cuộn được, thanh nút dính ở đáy. Không đổi cách ghi phiếu, không có migration.
- Bằng chứng: bấm thử với dữ liệu giả ở 7 cỡ cửa sổ từ 360x560 đến 1920x945, 1 và 12 vật tư: trước khi sửa 0/14 lưu được, sau khi sửa 14/14. Build đạt.

# 2026-12-25 — Ki-ốt trực thuộc: tiền thu cuối ngày đã trừ hàng hủy (KH-05/KH-08)

- Khi chốt đơn của cửa hàng có kho ki-ốt, ô tiền là “Tiền ki-ốt thu được cuối ngày”. Thấp hơn giá trị đơn thì màn hình ghi hàng hủy tự mở, có số cần khớp; khoản này trừ doanh thu ki-ốt và doanh thu tổng, không thành nợ hay tiền dư của đơn sau. Cao hơn giá trị đơn thì dừng lại để kiểm tra.
- Ẩn nút “Hủy tại điểm · hỗ trợ cấn đơn sau” với ki-ốt. Ngày “Hủy ki-ốt” mặc định là ngày giao, để chốt sau nửa đêm vẫn trừ đúng ngày. Điểm bán của khách không đổi.
- Bằng chứng: `delivery-money.test.ts` 9/9; nhập tiền đã trừ hoặc nhập đủ rồi ghi hủy đều cho doanh thu ki-ốt, doanh thu tổng và tiền mặt bằng nhau, công nợ còn 0. Lint, build đạt; thử bấm với dữ liệu giả. Không có migration.

# 2026-12-25 — Phiếu nhập hàng nhập trễ ghi đúng ngày chi (KH-05)

- Form Nhập hàng nhiều vật tư có ô chọn ngày; trước đây phiếu lấy theo ô “Tồn đến ngày” ở đầu trang Kho. Kho, chi phí và Sổ quỹ cùng ghi vào ngày đã chọn.
- Bằng chứng: `inventory-purchase.test.ts` có ca hai đơn 1.050.000 đ của ngày 23/12 nhập vào ngày 24/12: hai dòng chi nằm ở ngày 23/12, dòng chốt 23/12 và 24/12 cùng giảm 2.100.000 đ. Không có migration.

# 2026-12-25 — Hai dòng chốt cuối ngày trong Sổ quỹ (KH-05)

- Từ 0 giờ hôm sau, mỗi ngày đã qua có hai dòng: tiền mặt và tiền trong tài khoản, là số dư cộng dồn từ các ngày và tháng trước, kèm số chốt hôm trước, tổng thu và tổng chi. Nhiều tài khoản cùng loại được cộng chung. Không hiện trước ngày khai báo số đầu kỳ và khi đang lọc.
- Dòng chốt tính từ số dư Sổ quỹ và các bút toán còn hiệu lực, không lưu thành chứng từ, nên không làm thay đổi thu, chi hay số dư. Nhập bù cho ngày cũ thì dòng chốt tự tính lại.
- Bằng chứng: `cash-day-close.test.ts` 3/3, dòng chốt bằng số dư do cơ sở dữ liệu trả về cho cùng ngày; typecheck, lint, build đạt; xem thử với dữ liệu giả. Không có migration.

# 2026-12-25 — Khách đưa thừa hoặc thiếu tiền, chuyển sang đơn kế tiếp (KH-05/KH-08/KH-12)

- Ô “Số tiền thực nhận” nhận đúng số khách đưa. Đưa thiếu: phần thiếu thành nợ cũ và cộng vào bill kế tiếp (cơ sở dữ liệu đã làm từ migration 128). Đưa thừa: đơn được thu đủ, phần dư ghi một dòng thu riêng “Khách trả dư đơn …” cùng tài khoản, cùng ngày, không tính vào doanh thu.
- Đơn sau tự dùng số dư: Sổ quỹ luôn tăng đúng bằng tiền nhận trong ngày. Dư nhiều hơn bill thì phần còn lại chờ đơn sau nữa. Hiện ở màn hình chốt giao, bảng đơn, hóa đơn và đầu trang Công nợ.
- Hóa đơn in trước khi giao nay hiện cả tiền trả dư và hàng hủy sẽ được trừ; mã QR theo số đã trừ.
- Dòng Sổ quỹ chưa ghi xong được giữ qua lần tải lại trang, có nút “Ghi lại Sổ quỹ”, dùng mã chống trùng của chứng từ bán.
- Không có migration, dùng RPC sẵn có. Bằng chứng: `delivery-money.test.ts` 7/7, `sales-invoice.test.ts`, typecheck, lint, build đạt; thử bấm với dữ liệu giả gồm lỗi mạng và tải lại trang. Chưa chạy trên dữ liệu thật.

# 2026-12-25 — Hủy tại điểm bán: tự tính tiền trừ đơn kế tiếp (KH-04)

- Cơ sở dữ liệu đã trừ khoản này vào đơn giao kế tiếp từ migration 164. Bổ sung ở giao diện: nhập số lượng hủy là có ngay đơn giá sau chiết khấu của đơn cũ (vẫn sửa được), tổng tiền sẽ trừ và ngày bắt đầu áp dụng.
- Ngày ghi hủy mặc định là ngày giao của đơn, để đơn của ngày kế tiếp được trừ kể cả khi nhập hủy vào hôm sau. Đơn cũ giữ nguyên doanh thu, tiền đã thu và công nợ; phần chưa trừ hết chuyển sang đơn sau nữa.
- Bằng chứng: `delivery-money.test.ts` 5/5 (đơn đã thu, đơn công nợ, đơn kế tiếp nhỏ hơn khoản trừ), typecheck, lint, build đạt; thử bấm trên giao diện với dữ liệu giả. Không có migration.

# 2026-12-25 — Tự trừ Sổ quỹ khi hủy hàng ki-ốt (KH-05/KH-08)

- Trước đây phiếu “Hủy ki-ốt” giảm doanh thu và khoản phải thu, còn tiền đã thu lúc giao vẫn nguyên trong Sổ quỹ. Nay sau khi ghi hủy, hệ thống tự ghi một dòng chi “Trừ tiền hàng hủy đơn …” ở đúng tài khoản đã thu, cùng ngày hủy.
- Số trừ = phần thu dư của đơn sau khi hủy, không vượt giá trị phiếu hủy vừa ghi. Đơn chưa thu thì không trừ; thu một phần thì chỉ trừ phần dư. Mã phiếu hủy là mã chống trùng nên không trừ hai lần. Không ghi vào chi phí.
- Nếu bước trừ tiền lỗi, phiếu hủy vẫn giữ và có nút “Trừ lại tiền hàng hủy”. Công nợ ghi “Đã trừ Sổ quỹ theo hàng hủy” khi đã đủ. Không áp dụng cho phiếu hủy cũ.
- Không có migration; dùng RPC `submit_entry` sẵn có. Bằng chứng: `delivery-money.test.ts` 3/3 trên PGlite, typecheck, lint, build đạt; thử bấm trên giao diện với dữ liệu giả, gồm cả lỗi rồi thử lại. Hai ca `workflows.test.ts` chưa đạt cũng chưa đạt như vậy trên aae2044. Chưa chạy trên dữ liệu thật.

# 2026-12-24 — Ba trang điều hành mới: Tổng quan, Dashboard vận hành, Chiến lược kinh doanh (KH-01/02/03/04/05/06/07/08/09)

- Không có migration mới. Ba trang chỉ đọc qua RPC và bảng đang có, theo quyền của người đăng nhập. `board-source.ts` dựng so sánh kỳ từ `operations_comparison`, chứng từ đã ghi và `finance_model_detail`; đọc đủ mọi trang kết quả theo tổng số dòng. Không còn gọi `operations_store_performance`.
- Tổng quan điều hành: nhóm 20 thẻ theo kết quả, chi phí, thuế và tiền; việc cần xử lý; từng khoản chi phí so với trần của chính khoản đó; mục tiêu tháng; nhập và phân loại chi phí. Lương sản xuất, bán hàng, văn phòng tách riêng.
- Dashboard vận hành: sáu cách so sánh kỳ, việc cần xử lý, bảy mục (doanh thu, sản xuất, món, điểm bán, hủy và thu hồi, chi phí so với trần, kho). Không có lãi lỗ và dòng tiền.
- Chiến lược kinh doanh: tám mục (ưu tiên, tăng trưởng, món bán, điểm bán, thử kịch bản, mở điểm mới, kế hoạch 90 ngày, tham khảo). Hòa vốn dùng chung công thức với Báo cáo điều hành. Trần giá vốn và lương sản xuất lấy từ Kế hoạch & mục tiêu; mức ghi “Đề xuất” chưa phải quy định. Phần thử không ghi vào cơ sở dữ liệu.
- Báo cáo điều hành nằm dưới Tổng quan trong menu. Thẻ 9 mở thẳng phiếu của nhóm hủy, hỗ trợ.
- Kiểm chứng: typecheck, lint, build đạt. 333/341 kiểm thử đạt; đúng 8 ca chưa đạt này cũng chưa đạt trên d2e801b. Chiến lược không tràn ngang ở 320/390/768/1440px. Kiểm tra bố cục chung còn dừng ở các ca ngoài ba trang này. Chưa đo thời gian tải trên dữ liệu thật.
- Còn lại: file 202612040144 trong mã nguồn rỗng, nên cơ sở dữ liệu dựng mới từ mã nguồn thiếu quy tắc số dư theo ngày khai báo. Cần người quản lý cơ sở dữ liệu bổ sung.

# 2026-12-23 — Dashboard điểm bán quá thời gian (KH-01/04/05/07/10)

- Migration 174 gom yêu cầu giá vốn theo phiên bản, ngày và lượng chính xác trong một lần gọi báo cáo, giữ lịch sử 165, quyền và giá chưa biết. Chỉ tải khi mở tab Điểm bán, hiện lỗi 57014 tại bảng và cho thử lại.
- Typecheck, lint, build và 5 kiểm thử PGlite điểm bán/lịch sử đạt. 20 điểm × 2 ngày với 2 mức lượng chỉ cần 4 lần tính, tổng 51.250 đ theo giá từng ngày. Chưa chạy toàn bộ suite. Chưa áp cloud, cần kiểm tra thời gian trên kỳ thực sau migration 174.

# 2026-12-23 — Sửa lỗi 42701 khi cài lại báo cáo (KH-05/07/08/09/10)

- Gói 172–173 kiểm tra trạng thái cài đặt, giữ nguyên dữ liệu và tránh hạ phiên bản công thức giá vốn khi chạy lại. Đã xác minh chạy lặp và rollback cục bộ. Đạt 16/16 ca liên quan, typecheck, lint và build. Chưa áp lên Supabase cloud.

# 2026-12-23 — Hiệu chỉnh theo mẫu lãi lỗ (KH-01/02/04/05/06/07/08/09/10)

- Sau 172, áp dụng 173 để dùng giá vốn xuất sản xuất, phân bổ chi phí từng tháng, loại khoản trùng, tách gốc và lãi, tính thuế quản trị theo doanh thu. Bổ sung đối chiếu quỹ, so sánh vận hành và mô phỏng hòa vốn. Giữ lịch sử phiếu và chưa phân loại tự động dữ liệu cũ.
- Đạt 64/64 kiểm thử liên quan, typecheck, lint, build và kiểm tra các công thức trọng yếu với mẫu. Chưa áp cloud hoặc triển khai. Xem HANDOFF.md để biết phạm vi và dữ liệu cần xác nhận.

# 2026-12-23 — Đối chiếu lợi nhuận và dòng tiền (KH-01/02/05/07/08/09/10)

- Tách kỳ chi phí khỏi ngày thực chi, bổ sung sáu chỉ số và chứng từ đối chiếu trên ba màn hình báo cáo. Tính nguyên liệu theo ngày nhập mua và nhân sự theo kỳ làm việc. Tránh cộng lại khi xuất sản xuất, trả nợ hoặc trả lương.
- Migration 172 sau 171. Kiểm thử cục bộ đạt 51/51, typecheck, lint và build đạt. Chưa áp cloud. Các ngoại lệ dữ liệu cũ cần đối chiếu được ghi trong HANDOFF.md.

# 2026-12-23 — Sửa gói cài 171 (KH-10)

- Bật RLS private.health_probe, giữ REVOKE. Đổi hàm thay chuỗi để giữ nguyên dấu $$ trong khối DO. Đã tạo lại output/chifaa-idle-health.sql.
- PGlite 1/1 đạt gồm RLS và quyền đọc anon/authenticated. Gói thật đi đến chặn thiếu pg_cron như dự kiến, giả lập cron và bỏ chặn trong bộ nhớ xác nhận 1 cấu hình. Typecheck, lint, build đạt. Chưa áp cloud hoặc kiểm thử lịch thật.

# 2026-12-23 — Kiểm tra API khi không hoạt động 72 giờ (KH-10)

- Migration 171 tạo RPC chỉ đọc chifaa_health và cron chifaa-idle-health mỗi giờ phút 17. Dựa vào đăng nhập, tạo/cập nhật phiên và audit trừ dọn tự động. Chỉ xem trang có thể không được ghi nhận. Thành công đợi 72 giờ, lỗi thử lại giờ sau. Không ghi chứng từ.
- Trong web chạy node --env-file=.env.local scripts/package-idle-health.mjs để tạo output/chifaa-idle-health.sql ngoài Git. Dùng file này đúng dự án vì migration riêng chưa có URL và publishable key. Kiểm tra active, cron.job_run_details và private.health_probe.last_success sau khi áp.
- PGlite 2/2 idle-health và audit-retention đạt, HTTP giả lập. db:types, typecheck, lint, build đạt. Chưa chạy toàn bộ suite, chưa áp cloud, chưa xác minh pg_cron/HTTP thật. Không bảo đảm dự án Free tránh bị tạm dừng.

# 2026-12-23 — Giữ nhật ký hoạt động 7 ngày (KH-09/KH-10)

- Migration 170 thay lịch 30 ngày bằng lịch hằng ngày 03:15 UTC khi có pg_cron. Dọn tự động và thủ công chỉ xóa audit_logs cũ hơn 7 ngày. Không dọn ngay khi áp migration, không sửa chứng từ. Đồng bộ giao diện /app/audit.
- PGlite audit-retention.test.ts đạt 1/1 (quyền, mốc đúng 7 ngày, chạy lại, sự kiện dọn). Typecheck, lint và build đạt. Chưa chạy toàn bộ suite. Chưa áp SQL cloud hoặc deploy. Sau khi áp cần xác minh cron.job và lần chạy đầu trên Supabase.

# 2026-12-20

- KH-05/KH-07/KH-08/KH-10 — Migration 168 loại phiếu chi `purchase` khỏi chi phí tính lợi nhuận ngày và kỳ. Giữ nguyên kho, quỹ, ngân hàng và công nợ. Mục 9 hiển thị chi phí đã ghi sổ, hỗ trợ trên phiếu hủy để đối chiếu. Giữ thuế quản trị có dấu khi lỗ. 8/8 kiểm thử liên quan đạt. Chưa áp SQL cloud hoặc triển khai web. Xem HANDOFF.md.

# 2026-12-16

- KH-04/KH-05/KH-09/KH-10: Xóa vật lý điểm bán khỏi danh mục và giữ danh tính lịch sử trong schema private. Migration 165 chuyển FK lịch sử, bảo toàn chứng từ/số tiền/version/snapshot, thu hồi truy cập/link đặt hàng và giữ tên cũ trên báo cáo; giữ kho/cửa hàng con, thu được công nợ cũ và tách UUID khi dùng lại mã. Hộp thoại xóa mô tả đúng hành vi. 3/3 kiểm thử tích hợp xóa/ki-ốt/quyền, 6/6 hồi quy tài chính/báo cáo và 3/3 hồi quy danh mục đạt; typecheck/lint/build/db:types đạt. Chưa áp SQL cloud hoặc deploy/UAT; xem HANDOFF.md.

# 2026-12-15

- KH-04/KH-09/KH-10: Hộp thoại xóa điểm bán có lối mở form Ngừng hoạt động, hướng dẫn xử lý STORE_REFERENCED và chặn thử xóa lại khi đã biết có liên kết. Giữ RPC xóa vật lý chỉ dành cho điểm không có tham chiếu. PGlite danh mục 7/8 đạt (ca discount đặt ngày cũ báo INVALID_ORDER); kiểm thử ngừng hoạt động xác nhận giữ liên kết, audit, quyền, idempotency và version. Chưa thay đổi dữ liệu cloud/deploy/UAT; xem HANDOFF.md.

# 2026-12-07

- KH-06/KH-08/KH-10: Form thêm mục tiêu tùy chỉnh mặc định cho chọn khoản chi chính/khoản cộng thêm, tự chia doanh thu thuần và nhân 100%; công thức tùy chọn nằm trong chế độ nâng cao. Gợi ý công thức khi sửa mục tiêu bảo trì cũ; sửa hướng dẫn tiếng Việt lỗi mã hóa. Lưu cấu hình allowlist trong PostgreSQL + nhật ký, Dashboard tính theo tháng và hiện phép thế số. Migration 159 chưa áp cloud. Typecheck/lint/build/diff check và 3 test công thức/RPC đạt; chưa UAT/deploy.
- KH-06/KH-08/KH-10: Đăng ký công thức tỷ lệ tháng cho hai custom target bảo trì/thiết bị và vay/lãi; hiện phép thế số thực tế, doanh thu thuần làm mẫu số, và không tính gốc vay. Custom target không có alias đã đăng ký vẫn báo thiếu công thức. Test 3/3, typecheck, lint, build, diff check đạt; chưa UAT/deploy.

- KH-02/KH-08/KH-10: Thẻ chi phí nhân sự điều hướng tới Bảng lương theo tháng; thêm tổng hợp lương, phụ cấp, ứng, khấu trừ và số còn phải trả theo nhân viên. Kiểm tra typecheck, lint, test tổng hợp lương, build và diff check đạt. Chưa UAT ứng dụng thật.
- KH-08/KH-10: Các thẻ nguồn mở trang đã lọc theo kỳ để xem chứng từ cấu thành; các thẻ phép tính mở popup có công thức, phép thay số thực tế, thành phần và liên kết nguồn. Test công thức đạt 2/2; typecheck, lint, build và `git diff --check` đạt. Chưa UAT tài khoản thật.

## 2026-12-29 (Ki-ốt thành một cửa hàng riêng)

- Thêm cửa hàng ki-ốt tại `/app/kiosk`: bán hàng POS, chuyển khoản VietQR, hàng riêng và kho, công thức món, thu chi, chốt ngày, chấm công, lãi lỗ, in hóa đơn và tem. Người bán có trang riêng `/ban-hang`, chỉ thấy ki-ốt được giao. Cần migration `202612290175_kiosk_store.sql`; khi chưa có, trang ki-ốt giữ nguyên như cũ (KH-04/KH-05/KH-08/KH-09/KH-10).

## 2026-12-07 (Recorded payroll no longer hidden by a production day without attendance)

- KH-02/KH-07/KH-08: Added migration `202612070158_payroll_cost_survives_unattended_production_day.sql`. It removes the period-wide rule that nulled all recorded staff cost when a posted production batch had no posted attendance shift on that date. Existing payroll, allowances and advances remain the only cost inputs; no wages are fabricated for the missing shift day. Added a regression fixture to `web/tests/executive-dashboard.test.ts`. `git diff --check` passed; PGlite test execution was blocked by Windows `spawn EPERM` from esbuild. Cloud application and dashboard confirmation remain pending.

## 2026-12-07 (P&L expense groups alignment & Executive Overview cleanup)

- KH-05/KH-07/KH-08/KH-10: Hid the separate `Các nhóm chi phí chính · Sổ thu – chi` grid from `web/features/dashboard/dashboard.tsx` (`web/app/app/page.tsx`). Added `supabase/migrations/202612070157_cash_expense_groups_pnl_alignment.sql` aligning built-in `expense_categories` to the 7 Vietnamese P&L expense names (adding `delivery`, `maintenance`, `financial`) and wiring those buckets into `executive_finance_summary`, `dashboard_summary`, and `dashboard_period_summary`. Updated `dashboard.tsx`, `executive-report.tsx`, `operations-dashboard.tsx`, and `entry-workspace.tsx` so cards 5, 6, 7, 8, 10, 12, 13 all calculate live totals and link via `Xem chi tiết →` directly to filtered `/app/cash` drilldown rows. Regenerated `web/lib/database/generated.ts` (107 tables, 146 RPCs); targeted test in `cash-expense-categories.test.ts` (1/1), `expense-groups.test.ts` + `executive-dashboard.test.ts` + `domain.test.ts` (16/16), `typecheck`, `lint`, `build`, and `git diff --check` passed after final edit (note: legacy test at line 6 of `cash-expense-categories.test.ts` still fails as `submit_entry('expense')` returns `expense_id` rather than `id`). Cloud SQL and deployment remain pending.

## 2026-12-05 (Cash primary expense group filter & Executive Overview cards)

- KH-05/KH-07/KH-08/KH-10: Added primary expense group column (`Nhóm`), `Lọc nhóm chính` dropdown filter, group summary banner, `<tfoot>` totals, and `?category=...` drilldown detail view in `web/features/entry/entry-workspace.tsx` and `web/features/cash/expense-groups.ts`. Added the dynamic `Các nhóm chi phí chính · Sổ thu – chi` cards grid to `web/features/dashboard/dashboard.tsx` (permission-gated via `web/app/app/page.tsx`) so newly created primary groups appear automatically with period totals and `Xem chi tiết →` links to `/app/cash`. No new SQL migration needed. Added `web/tests/expense-groups.test.ts`; unit tests (`expense-groups.test.ts` + `domain.test.ts`: 9/9), `typecheck`, `lint`, `build`, and `git diff --check` passed after the final edit.

## 2026-12-05 (Payroll advances & department hourly pay rates)

- KH-02/KH-05/KH-08/KH-09/KH-10: Added standalone monthly `payroll_advances` with automatic `cash_ledger` cash-out posting, immediate non-double-counted `Chi phí nhân sự` reporting, automatic deduction from `payable_vnd` on `/app/payroll`, and full reversal/edit support in `supabase/migrations/202612050156_payroll_advances_and_department_rates.sql`, `entry-workspace.tsx`, and `payroll-advance-evidence.tsx`. Added optional `departments.hourly_rate_vnd` default pay rates (personal `employee_pay_rates` override when present) across `/app/departments`, `/app/employees`, and `/app/attendance` with live `Đơn giá (đ/giờ)` and `Lương ca (đ)` columns and `payroll:view` masking. Regenerated `web/lib/database/generated.ts` (107 tables, 146 RPCs); `typecheck`, `lint`, `build`, `git diff --check`, `domain.test.ts` + `executive-dashboard.test.ts` (13/13), and targeted `database.test.ts` + `connected-entry.test.ts` tests (2/2) passed after the final edit (4 unrelated pre-existing suite tests failed when running unfiltered). Cloud SQL application and deployment remain pending.

## 2026-12-05 (Kiosk daily revenue calculation)

- KH-04/KH-05/KH-10: Recalculated kiosk daily summary line amounts and total revenue from reconciled sold quantity × dish unit price in `202612050155_kiosk_daily_summary_reconciled_revenue.sql` (with catalog price fallback when a moved product has no posted sale on that date) and `web/features/operations/kiosk.tsx`. Updated `web/tests/kiosk-workflow.test.ts`; focused test (1/1), `db:types`, `typecheck`, `lint`, `build`, and `git diff --check` passed. Cloud SQL and deployment remain pending.

## 2026-12-05 (Operations Dashboard compact UI)

- KH-07/KH-08/KH-10: Redesigned `operations-dashboard.tsx` (`ops-v2` in `upgrade.css`) with a compact header, unified segmented period/date toolbar, 1-line source notice, two grouped KPI rows (merging prior-period revenue into a delta badge and adding plan completion %), underline report tabs, cleaner weekly chart/comparison layout, colored variance cells, fixed row 18 net-margin display in Tab 06 P&L, and status pills in the thresholds table. Typecheck, lint, build and `git diff --check` passed; browser UAT pending.

## 2026-12-05 (Strategy metrics)

- KH-04/KH-07/KH-08/KH-10: Wired `strategy-dashboard.tsx` to calculate daily average sold volume (unit-safe), break-even volume per day (when costs are complete and units match), and store/overall cancellation rates from `food_cost_report`, `operations_target_actuals`, and `operations_store_performance`, plus comparison bars in `upgrade.css`. Typecheck, lint, build and `git diff --check` passed; browser UAT on live data pending.

## 2026-12-05

- KH-07/KH-08/KH-10/KH-12: Fixed corrupted Vietnamese UI strings; restyled the executive P&L report (no inline styles, mobile cards, print); aligned the legacy operations, strategy and overview dashboards with the polish tokens; replaced the activity-log browser confirm with the app dialog; moved the order review styled-jsx block into `review-orders.css`; and styled previously undefined classes. Typecheck, lint and build passed; tests and browser UAT are pending.

## 2026-12-04

- KH-08/KH-10: Replaced the `/app/reports` placeholder with the executive P&L report matching the requested layout, date/week/month/quarter/year selectors, period label, separate cash/bank balances, and formatted Excel export.

- KH-06/KH-08/KH-10: Fixed executive yearly report aggregation with a new set-based period RPC and returned each expense bucket independently, so one incomplete source no longer hides all available cost rows. Added migration 147; cloud application and deployment remain pending.

- KH-06/KH-08/KH-10: Reordered the Executive Overview and Operations Dashboard P&L to the requested 18 rows, enabled day/week/month/quarter/year periods and revenue based percentage display, and showed cash and bank balances separately from profit and loss. Delivery, maintenance and other income are called out where the current schema cannot separate them.
- Owner clarified the selected revenue based tax method: VAT 3% is calculated from PBT, personal income tax 1.5% from the amount after VAT, and PAT subtracts both amounts. Updated the P&L rows and calculations; tax amounts and PAT are now computed when period costs are complete.
- Added an Excel export for monthly, quarterly and yearly executive finance reports, including source notes and separate cash/bank balances.

- KH-06/KH-08/KH-10: Target add/edit share the entry popup; built-in target labels can be renamed without changing metric identifiers, and saved labels flow to Dashboard. Added migration 146 and focused regression coverage. Local DB type generation, typecheck and lint passed; focused test is blocked by Windows `spawn EPERM`. Cloud SQL and deployment remain pending.

## 2026-12-04 — Xóa hẳn điểm bán khi owner chọn Xóa (KH-04/KH-05/KH-10/KH-12)

- Nút Xóa gọi RPC `delete_store` để xóa bản ghi, tách biệt với trạng thái Ngừng hoạt động. Permission, version, idempotency và audit snapshot được kiểm tra ở PostgreSQL.
- Khóa ngoại từ chối xóa nếu còn bất kỳ chứng từ hoặc dữ liệu liên kết; không cascade, dữ liệu lịch sử được giữ.
- PGlite smoke xác nhận xóa thành công bản ghi rời và chặn bản ghi được tham chiếu. Typecheck, lint và diff check đạt; suite/build gặp `spawn EPERM` khi môi trường khởi chạy esbuild/webpack.

## 2026-12-03 — Thao tác xóa điểm bán an toàn (KH-04/KH-05/KH-10/KH-12)

- Thêm nút Xóa và hộp thoại xác nhận cho điểm bán đang hoạt động. Thao tác ngừng hoạt động bằng RPC danh mục có version check, idempotency và audit; giữ chứng từ/lịch sử, cho phép bật lại qua Sửa.
- Không phát hành migration và không xóa dữ liệu DB cứng.
- Typecheck, lint và diff check đạt. Đã thêm test giữ lịch sử; chưa chạy được test/build sau thay đổi do Windows báo `spawn EPERM` khi esbuild/webpack khởi chạy.

## 2026-12-02 — Sửa tổng số thu hồi hiển thị tại Ki-ốt (KH-04/KH-05/KH-10)

- Điều chỉnh tổng theo đúng lượng thu hồi được liệt kê: dòng nguồn theo ngày bán và phiếu hỗ trợ theo ngày trả; không chỉ cộng hàng đã nhận vào tồn.
- Nhóm riêng theo đơn vị tính. Migration 130 cập nhật RPC, nhãn trên trang đổi thành “Tổng số thu hồi”.
## 2026-12-02 — Tổng lượng hàng thu hồi tại Ki-ốt (KH-04/KH-05/KH-10)

- Hiển thị tổng đã thực nhận theo khoảng ngày, lấy toàn kỳ từ PostgreSQL và nhóm riêng theo đơn vị tính; loại phiếu đã hoàn tác.
- Chưa áp migration cloud hoặc deploy.
## 2026-12-02 — Gộp công nợ cũ vào bill giao đơn kế tiếp (KH-05/KH-12)

- Bill đơn kế tiếp hiển thị công nợ còn mở thành dòng riêng và cộng vào tổng thanh toán/QR.
- Thu tiền phân bổ vào khoản cũ trước, sau đó mới tới đơn hiện tại; trả nợ cũ không ghi thành doanh thu mới.
- Nợ cũ yêu cầu quyền xem công nợ. Migration cloud/deploy chưa thực hiện.
## 2026-12-02 — Đổi được lựa chọn công nợ trên đơn đã duyệt trước khi giao (KH-05/KH-12)

- Bổ sung checkbox và nút lưu ở đầu chi tiết đơn đã duyệt/đã lên kế hoạch nếu chưa có chứng từ giao. Có thể đổi lựa chọn ghi nợ cho điểm bán sau bước duyệt.
- RPC có kiểm tra quyền, version và trạng thái; dùng idempotency, audit qua trigger. Giao dịch đã chọn nợ vẫn bị chặn nếu chọn thu tiền khi chốt giao.
- Test PGlite tập trung 1/1, DB types, typecheck, lint, build và `git diff --check` đạt. Chưa áp migration `202612020127_store_order_credit_before_delivery.sql` lên Supabase/cloud hoặc deploy.

## 2026-12-02 — Chọn công nợ điểm bán ngay khi duyệt đơn (KH-05/KH-12)

- Cửa sổ duyệt đơn cho phép chọn ghi nợ cho điểm bán đã gắn với đơn. Lựa chọn được lưu trên đơn qua RPC có quyền, version và idempotency; đơn khách công khai cần gán điểm bán trước khi duyệt.
- Khi xác nhận giao, máy chủ bắt buộc dùng hình thức công nợ nếu đơn đã chọn ghi nợ. Khoản phải thu vẫn chỉ phát sinh theo doanh thu giao thực tế và được gắn với `store_id` của đơn; đơn chưa giao chưa tạo số dư công nợ.
- Bill hiển thị “Tổng tiền ghi nợ” và “Công nợ điểm bán”, không tạo QR thanh toán cho đơn ghi nợ. Thêm kiểm thử PGlite cho lựa chọn, retry, liên kết điểm bán và chặn chốt thu tiền.
- Kiểm tra: sinh DB types, typecheck, lint, build đạt; full suite 272/274. Hai lỗi độc lập đã biết: `entry-compact.test.ts` dùng nội dung công nợ thiếu độ dài sau migration 125; `workflows.test.ts` kỳ vọng 9.000 nhưng nhận 8.500.
- Chưa áp migration `202612020126_store_order_credit_choice.sql` lên Supabase/cloud hoặc deploy; cần phát hành migration và frontend cùng nhau.

## 2026-12-02 — Nội dung công nợ và đối chiếu đơn trả hàng (KH-04/KH-05/KH-09)

- Thêm ô nội dung bắt buộc khi lập phải thu hoặc phải trả; nội dung phải dài ít nhất 3 ký tự và được lưu cùng khoản công nợ để xem lại. Danh sách công nợ hiển thị nội dung này.
- Với khoản phải thu có liên kết chứng từ trả hàng, hiển thị `Trả hàng · Đơn <mã 8 ký tự> · ngày YYYY-MM-DD`; mã đơn dùng cùng quy ước mã trên hóa đơn. Ngày và đơn lấy từ order return đã liên kết với khoản điều chỉnh/áp dụng tín dụng, không suy diễn số tiền.
- Files: migration `202612020125_receivable_descriptions.sql`, `web/features/entry/entry-workspace.tsx`, generated DB types, `web/tests/connected-entry.test.ts`.
- Bằng chứng: test PGlite công nợ 11/11, `npm run typecheck`, `npm run lint`, `npm run build`, `git diff --check` đạt. Workflow suite vẫn có lỗi đã biết không thuộc task tại `workflows.test.ts:139` (kỳ vọng 9.000, nhận 8.500); test riêng mới cho công nợ/trả hàng đạt.
- Chưa áp migration lên Supabase/cloud hoặc deploy. Cần phát hành migration và frontend cùng nhau trong môi trường được phép để dùng nội dung mới.
## 2026-12-02 — Sổ ki-ốt: tổng số lượng theo đơn vị, bổ sung bán điểm bán và sửa in bill

- Nguồn bán của sổ ngày gồm giao dịch POS ki-ốt và phiếu bán đã chốt ở điểm bán nhận tồn ki-ốt; tránh cộng trùng chứng từ POS liên kết. Tiền bán lấy doanh thu thuần snapshot.
- Footer cộng số lượng riêng theo đơn vị và hiển thị tổng doanh thu.
- Sửa bill cũ: nạp CSS hóa đơn và bỏ trạng thái ẩn khi xem/in bill lịch sử.
- Thêm test PGlite nguồn bán/tổng đơn vị và test CSS hiển thị khi in.
- Test liên quan 9/9 đạt; full suite 268/269, còn lỗi đã biết ngoài phạm vi ở `workflows.test.ts:139` (kỳ vọng 9000, nhận 8500).
- Chưa áp migration `202612010123_kiosk_daily_product_summary_sales_totals.sql` lên Supabase/cloud hoặc deploy.

## 2026-12-02 — Sổ tổng hợp hằng ngày Thu hồi & ki-ốt (KH-04/KH-05/KH-10)

- Thêm bảng theo ngày: đơn giao đã thực nhận đầu tiên trong ngày vào cột Nhận; các đơn tiếp theo chia theo ca sáng/chiều đã lưu. Ca không nhận diện được ghi riêng. Thứ tự món theo mẫu ảnh; món khác xếp sau.
- Cộng riêng thu hồi đã nhận, hủy tại điểm bán đã chốt, phiếu xuất ki-ốt và POS đã chốt. Doanh thu tính theo giá snapshot từng dòng; số lượng tổng chỉ cộng khi các món cùng đơn vị.
- Migration `202612010121_kiosk_daily_product_summary.sql`; RPC chỉ đọc và kiểm tra quyền. Xuất sỉ chưa được phân loại riêng trong schema, nên cột ghi rõ phiếu xuất ki-ốt.
- Kiểm tra sinh DB types, typecheck, lint, production build và kiosk workflow PGlite 8/8 đạt. Chưa áp migration cloud, xác minh số live hoặc deploy.

## 2026-12-01 — Chỉ nhận đơn giao hoàn tất vào tồn điểm ki-ốt (KH-04/KH-10/KH-12)

- Đơn giao hoàn tất đến cửa hàng ki-ốt được liệt kê để xác nhận thực nhận dù nguồn là portal hay POS nội bộ; đơn đã hủy không hiển thị/không được nhận. Cửa hàng `DB09` trong ảnh được đánh dấu rõ là điểm nhận tồn ki-ốt.
- Migration `202612010115_kiosk_store_delivery_scope.sql` thêm cờ cấu hình điểm nhận và áp cùng điều kiện cho báo cáo lẫn RPC nhận kho; báo cáo trả phiên bản phạm vi để UI báo thiếu migration thay vì lặng lẽ hiện trống. Test PGlite bao gồm nguồn portal, đơn hoàn tất và trạng thái hủy.
- Bằng chứng local: PGlite kiosk workflow 7/7, typecheck, lint, production build và `git diff --check` đạt. Chưa áp migration lên Supabase/cloud hay deploy.

## 2026-12-01 — Chung một công thức Food cost cho ba dashboard (KH-05/KH-06/KH-08)

- Thêm migration RPC `food_cost_report`: tính BOM bằng phiên bản công thức và giá vật tư hiệu lực theo từng ngày bán; nhân theo số bán + số điểm bán chịu, dùng doanh thu sau chiết khấu đã lưu, tách hàng trả và giá vốn xuất sản xuất thực tế.
- Tổng quan điều hành, Dashboard vận hành và Chiến lược kinh doanh dùng cùng RPC; Dashboard vận hành hiển thị bảng món, số lượng chịu giá vốn, doanh thu, Food cost, tỷ lệ và lãi gộp. Thiếu dữ liệu ở bất kỳ món/ngày liên quan nào thì tổng Food cost không hiển thị số một phần.
- Đối chiếu dữ liệu người dùng gửi: 10 công thức gốc published, 183 dòng nguyên liệu có giá verified; nước đang có giá 0đ verified. Typecheck, lint và `git diff --check` đạt. Chưa chạy test/DB, chưa áp migration lên Supabase/cloud hoặc deploy.

## 2026-12-01 — Truy vấn kiểm kê đầu vào Food cost (KH-05/KH-06/KH-08)

- Thêm `docs/standalone/FOOD_COST_DIAGNOSTIC.sql` với hai truy vấn chỉ đọc: món bán và doanh thu theo kỳ cùng liên kết công thức hiệu lực; định mức nguyên liệu/công thức con, giá vật tư và dữ liệu quy đổi.
- Cần chạy trên Supabase SQL Editor với đúng kỳ/ngày rồi gửi cả hai bảng kết quả để chốt món đủ dữ liệu, món thiếu gì và công thức Food cost theo dữ liệu thật. Chưa chạy DB hay thay đổi nghiệp vụ.
- Xác minh local: schema đối chiếu và `git diff --check` đạt.

## 2026-12-01 — POS đặt hàng nội bộ cho ki-ốt (KH-04/KH-05/KH-12)

- Thêm nút **Order nhập hàng** và POS dạng popup ngay dưới bảng tồn ki-ốt: chọn điểm nhận/ngày giao/ca, xem món và ảnh, nhập số lượng/topping, xem chiết khấu theo điểm bán và tổng tiền; có bước xác nhận ngày giao/số lượng.
- Đơn được tạo qua workflow đặt hàng hiện có, giữ giá/chiết khấu/topping snapshot, chờ duyệt và giao theo quy trình chuẩn. Lịch sử phân trang cho xem trạng thái, mở/in lại hóa đơn với địa chỉ/số điện thoại điểm nhận và QR theo cấu hình ngân hàng. Bill ghi rõ đơn đặt hàng chưa xác nhận đã thu tiền.
- Migration `202612010112_kiosk_internal_pos_orders.sql` thêm nguồn đơn (`portal` mặc định, `kiosk_internal` cho POS), catalog/history RPC có kiểm tra quyền, và chỉ cho phép nhận tồn ki-ốt từ đơn nội bộ. Tồn chỉ tăng sau khi hoàn tất giao và xác nhận số thực nhận; đặt đơn chưa tự cộng kho.
- Bằng chứng: typecheck, lint, production build đạt; PGlite kiosk workflow 7/7 và gói SQL Editor 2/2 đạt; diff check đạt. Lượt full suite gần nhất báo 259/262; hai lỗi tương ứng nguồn đơn kiosk và số bảng gói đã được sửa, kiểm tra riêng đều đạt. Còn một lỗi workflow cũ không thuộc POS (`workflows.test.ts:137`, kỳ vọng 9.000 nhưng nhận 8.500) chưa xử lý.
- Chưa áp migration lên Supabase/cloud, chưa deploy hoặc UAT. Cần chạy migration cùng frontend ở môi trường được phép; các điểm bán cần có địa chỉ và số điện thoại hợp lệ, và cần cấu hình tài khoản ngân hàng hợp lệ để bill có QR.

## 2026-11-30 - Show saved prior-order deduction on delivery invoice (KH-05/KH-10/KH-12)

- Added a `Trừ tiền đơn cũ` line to printed invoices from the deduction already posted at delivery. The payable total, amount in words, and default VietQR amount now use the balance after that deduction. No separate other-collection row or new cash/debt posting was added.
- Migration `202611300109_order_invoice_prior_credit.sql` exposes the saved deduction in the permission-checked delivery detail RPC.
- Verification: invoice/workflow tests 23/23, full suite 260/260, typecheck, lint, production build, and `git diff --check` passed. Migration was exercised in PGlite only; no cloud SQL or deployment.

## 2026-11-30 - Select stores for production readiness (KH-03/KH-10/KH-12)

- Kept bulk approval and added checkboxes for individual stores, select-all for pending stores, and a selected-store approval action. Selection controls are limited to users with approval permission; already approved stores cannot be selected.
- Added an RPC that validates the current approved order set and checks shared finished-goods stock for selected plus already-ready stores before recording readiness in one transaction. A shortage rolls back the whole selection. Existing readiness RPCs retain audit history and idempotency. This action does not post production, consume ingredients, or record revenue.
- Verification: focused store-production tests 4/4; browser fixture passed at 390/1440px and verified selected IDs and shortage protection; DB types, typecheck, lint, production route checks, and git diff --check passed. Migration was exercised only in PGlite; not applied to Supabase/cloud and not deployed.

## 2026-11-30 - Customer order topping summary (KH-01/KH-10/KH-12)

- Added a read-only daily topping aggregate from saved order snapshots. It counts approved, scheduled, and fulfilled orders and shows each topping's unit, portions by store, and total portions separately from the main dish matrix.
- Added the topping table to the order summary popup, A4 landscape print, and Excel export. The aggregate enforces the existing `orders:view` permission. The migration has not been applied to Supabase/cloud.
- Verified focused tests, browser layout/print, generated DB types, typecheck, lint, production build, and `git diff --check`.

## 2026-11-30 - Delivery invoice print fields and QR readiness (KH-05/KH-10/KH-12)

- Added the order's customer phone to the invoice. Print waits for saved bank-account data and a successfully loaded VietQR image; VietQR still requires `cash:view` and a valid saved receiving account. Existing settlement bank preference and amount are unchanged.
- Print CSS keeps the B?ng S?n date and receiver/deliverer signature blocks visible; invoice now fits on one A5 portrait page. Regression coverage includes QR data, phone, formatted date and both signature labels.
- Verification: focused invoice tests 7/7, order browser print QA passed (one A5 page with QR, phone, date and signatures), typecheck, lint and production build passed. No migration, cloud data, or deployment touched.

## 2026-11-28 — Điều chỉnh thành phẩm cập nhật kho nguyên liệu (KH-01/KH-03/KH-10)

- Tăng tồn thành phẩm ghi xuất nguyên liệu theo BOM; giảm tồn ghi nhập trả theo BOM. Snapshot lưu công thức, kho, định lượng và movement liên kết; nguyên tử với điều chỉnh thành phẩm, không sửa lịch sử sản xuất.
- Chỉ ghi khi có một kho nguyên liệu đang hoạt động và quyền tạo phiếu kho; thiếu công thức, quy đổi hoặc tồn nguyên liệu sẽ từ chối toàn bộ giao dịch.
- Verification: workflow tests 15/15, full suite 255/255, typecheck, lint and production build passed. Migration 104 remains local; it has not been applied to Supabase.

## 2026-11-28 - Finished goods corrections accept whole quantities (KH-03/KH-10)

- Stock correction input now accepts nonnegative whole numbers only, shows an inline error for fractional values, and formats the suggested balance without trailing zeroes. PostgreSQL also enforces whole-number `after_quantity` values.
- Verification: typecheck, lint, production build, full suite (255/255), focused store production/workflow tests (19/19), and `git diff --check` passed. Migration is local and has not been applied to Supabase.

## 2026-11-28 — Tab tồn thành phẩm và phiếu điều chỉnh có audit (KH-03/KH-10)

- Trang `04 · Sản xuất – Lỗi – Hủy` có tab `Tồn thành phẩm`; hiển thị tồn theo ngày và chỉ cho nhập số tồn đúng kèm lý do.
- Sửa tồn bằng phiếu delta bất biến có người tạo, lý do, idempotency, kiểm tra số dư cũ và quyền `production:edit`. Số dư được tính vào các lượt duyệt/giao sau ngày điều chỉnh; không viết lại phiếu sản xuất hoặc tiêu hao nguyên liệu.
- Migration `202611280102_finished_goods_stock_adjustments.sql` chưa áp lên Supabase/cloud.
- Files: migration 102, `store-production-desk.tsx`, `production-materials.css`, `store-production-errors.ts`, route permission, workflow test.
- Bằng chứng local: workflows 15/15, typecheck, lint và production build đạt. Full suite 254/254; deploy-package và design-contract assertion đều pass sau khi cập nhật bảng ledger mới và menu bank-settings. Chưa UAT trên tài khoản/DB thật.
## 2026-11-27 — Sửa giao diện chi tiết sản xuất theo điểm bán (KH-01/KH-03/KH-10/KH-12)

- Bỏ khoảng trống của vùng bảng khi mở `Chi tiết` trên trang `04 · Sản xuất – Lỗi – Hủy`.
- Bảng điểm bán trên điện thoại nay hiển thị dạng thẻ; bảng nhập sản xuất có gợi ý vuốt ngang để vẫn nhập đủ sản xuất chính, thêm và lỗi.
- Xác minh: browser fixture 390/1440px, typecheck, lint, 247/247 kiểm thử và production build đạt. Không thay đổi schema, SQL, chứng từ hay dữ liệu cloud.

## 2026-11-27 — Sửa nút lưu số lượng đơn đã duyệt (KH-01/KH-03/KH-10/KH-12)

- Nút `Lưu thay đổi` trong hộp thoại sửa/xóa món của đơn đã duyệt hoặc lên kế hoạch không còn bị khóa bởi truy vấn danh mục chỉ dành cho đơn chờ duyệt.
- Giữ nguyên RPC điều chỉnh có version, quyền, kế hoạch, cập nhật nhu cầu và audit. Browser fixture xác nhận nhập số lượng hợp lệ bật nút lưu; typecheck, lint, build và full 247/247 tests đạt.

## 2026-11-27 — Sửa quy đổi cơm cuộn chiên thành 10/16 (KH-01/KH-10/KH-12)

- Dòng `# Cơm cuộn chiên (nguyên cây)` dùng `số phần × 10 / 16 + số cây khách đặt trực tiếp`; 16 phần bằng 10 cây. Quy tắc này thay thế tỷ lệ 16/10 ghi ở checkpoint cũ.
- Màn hình, bản in A4 ngang, file Excel và browser fixture dùng chung kết quả; 247/247 tests, typecheck, lint và production build đạt.

## 2026-11-27 — Bảng tổng hợp hiển thị đơn nguyên cây riêng (KH-01/KH-10/KH-12)

- Thêm hai dòng số thứ tự đặt trực tiếp sau `Cơm cuộn chiên`: cơm cuộn chiên nguyên cây và cơm cuộn nguyên cây. Khi không có đơn trực tiếp, dòng vẫn hiện để đối chiếu nhưng để trống theo điểm bán và tổng là 0.
- Giữ hai dòng `#` sau tổng số lượng cho tổng chuẩn bị nguyên cây: số khách đặt nguyên cây cộng cơm cuộn thường `12/14` và, theo công thức owner xác nhận lại, cơm cuộn chiên `10/16` (16 phần = 10 cây). Số quy đổi không còn lẫn vào dòng đặt trực tiếp.
- Đồng bộ thứ tự/số lượng cho màn hình, in A4 ngang và Excel; checked focused 6/6, full 247/247, typecheck, lint, build, browser desktop/mobile và PDF 1 trang.

## 2026-11-27 — Đã push chẩn đoán sản xuất, GitHub/Vercel đạt (KH-01/KH-03/KH-10/KH-12)

- Code commit `7b70f46abdd9ad210ce0e0c9b41f2a431b9570ae` đã push lên `origin/chifaa-next-dev` theo yêu cầu owner. GitHub Actions run `45956449058` completed/success: npm ci, sinh types và kiểm tra drift, typecheck, lint, toàn bộ tests và production build đều đạt. Vercel deployment `CHi9fFZVQTK9v9tB839tRwXvxetG` success. Bằng chứng trạng thái đúng SHA lưu tại `output/checks/store-production-release-status.json` (ignored).
- SQL099 đã sửa đúng dấu “tất cả điểm bán”; assertion PostgreSQL kiểm tra chuỗi này đạt. Nếu owner đã chạy bản099 trước sửa dấu, có thể chạy lại toàn bộ bản hiện tại; replay đã được kiểm thử không đổi chứng từ, tồn hay audit cũ. Chưa có xác nhận SQL cloud trong hội thoại; chưa UAT tồn/đơn/quyền trên phiên đăng nhập thật. Agent không áp SQL hoặc tạo chứng từ cloud.

## 2026-11-27 — Chuẩn bị commit/push chẩn đoán sản xuất theo yêu cầu owner (KH-01/KH-03/KH-10/KH-12)

- Owner yêu cầu commit và push nhánh hiện tại. Sửa chuỗi tiếng Việt trong error detail bulk099 thành “tất cả điểm bán”, bổ sung assertion PostgreSQL chống lỗi dấu; 3/3 kiểm thử tập trung chạy lại đạt. Bằng chứng full246/246, browser390/1440px, typecheck/lint/build của checkpoint bên dưới vẫn giữ; lần sửa cuối chỉ đổi chuỗi SQL và assertion.
- Chưa có xác nhận kết quả SQL099 trên Supabase trong hội thoại. Git không tự áp migration; cần owner kiểm tra099 đã chạy thành công (nền095). Agent không tự chạy SQL cloud hoặc duyệt phiếu thật. Trạng thái push/CI sẽ được xác minh trên đúng commit và báo khi hoàn tất; còn UAT dữ liệu thật.

## 2026-11-27 — Trang04 giải thích lỗi duyệt sản xuất (KH-01/KH-03/KH-10/KH-12)

- Hiện món/thành phẩm cần, tồn, thiếu theo điểm bán và cả ngày; server trả chi tiết thiếu và chặn duyệt tất cả nếu tổng tồn không đủ. Trạng thái duyệt cũ hết hiệu lực hiển thị khi đơn đổi nhưng giữ lịch sử.
- Phân biệt lỗi thiếu nguyên liệu, công thức/quy đổi, quyền, kỳ khóa, dữ liệu nhập và máy chủ. Nhập sản xuất thực tế/lỗi rõ ràng; giữ key khi retry cùng phiếu. Chi tiết trên điện thoại không còn nằm trong bảng cuộn ngang.
- Kiểm tra local: 246/246 tests, 3/3 ca tập trung, typecheck/lint/build; browser fixture390/1440px. Migration099 chưa áp cloud; chưa commit/push/deploy, chưa xác minh tồn thật.

## 2026-11-27 — Chiết khấu gộp theo đơn của điểm bán (KH-05/KH-10/KH-12)

- Quy tắc được cập nhật theo yêu cầu owner: tổng đơn không quá 50 phần dùng mức trong Danh mục điểm bán; trên 50 phần, điểm bán cấu hình 15% dùng 17% cho mọi món. Tổng chỉ tính các món trong cùng đơn, không tính topping.
- Migration `202611270096_store_order_discount_tiers.sql` tính lại tỷ lệ ở server lúc gửi/gán điểm bán/chỉnh đơn; thay đổi snapshot từng dòng và audit cùng giao dịch. Giỏ hàng dùng cùng quy tắc; snapshot đơn cũ không bị cập nhật do đổi chính sách.
- Xác minh: PGlite 239/239, typecheck, lint, Next.js build, browser fixture 390/1440px và `git diff --check` đạt. Chưa áp SQL Supabase, commit/push hoặc phát hành frontend.

## 2026-11-26 — Lọc ngày giao và sửa/hủy đơn đã duyệt (KH-01/KH-03/KH-10/KH-12)

- Đơn đặt hàng mặc định hiển thị ngày giao kế tiếp, có bộ lọc ngày server-side. Cho sửa số lượng món và hủy đơn đã duyệt/lên kế hoạch nếu chưa có sản xuất/giao; cập nhật số lượng kế hoạch và giữ audit/lịch sử thay đổi. Hủy đơn loại đơn khỏi tổng hợp hiệu lực nhưng không xóa chứng từ.
- Thêm migration 094, RPCs có quyền/version/idempotency, generated DB types và 2 kiểm thử PostgreSQL.
- Typecheck/lint/build và 2/2 kiểm thử mới đạt. Full suite có 237 kiểm thử hiện hữu đạt; worker chạy file mới bị `spawn EPERM` trong sandbox, đã chạy riêng ngoài sandbox đạt.
- Chưa áp SQL cloud, push hoặc deploy; cần migration 094 trước frontend và UAT trên đơn chưa sản xuất.

## 2026-11-26 — Bỏ qua món chưa đủ công thức trong đợt sản xuất (KH-01/KH-03/KH-10/KH-11)

- Món chưa có công thức hiệu lực hoặc thiếu tỷ lệ không còn chặn các món khác; chúng bị bỏ qua khỏi payload. Món được ghi vẫn cần đủ số chính/thêm/lỗi, kể cả số 0, cùng thời gian và lý do.
- Fixture bao gồm món đủ công thức, món chưa có công thức và món thiếu tỷ lệ; xác nhận payload chỉ ghi món hợp lệ. `npm test` 237/237, typecheck, lint, build, browser production fixture và responsive routes đạt.
- Chưa xác nhận SQL 093 trên Supabase; cần owner xác nhận readiness và UAT bằng dữ liệu thật.

## 2026-11-26 — Sửa kế hoạch thủ công và công thức sản xuất (KH-01/KH-03/KH-09/KH-10/KH-11/KH-12)

- Phân biệt phần kế hoạch thủ công đã lưu với đơn khách duyệt; mặc định chỉ nhập phần bổ sung, có xem nguồn/lý do và không tự ghi sản xuất hoặc trừ kho. Kế hoạch và sản xuất chọn công thức đã công bố theo ngày cùng quy tắc, báo rõ thiếu liên kết/tỷ lệ; đơn duyệt chưa có kế hoạch được tính vào kho nguyên liệu duy nhất khi có quyền xem đơn.
- Giữ nguyên kế hoạch/snapshot cũ. Chuẩn bị migration 093 và gói owner SQL `output/CHIFAA_PRODUCTION_PLANNING_FIX.sql`; chưa áp SQL cloud. Kiểm tra local 237/237 tests, typecheck, lint, build, browser 30 trường hợp; GitHub verify run `45794292591` và Vercel deployment `36QDAQTMRLPvnPDfvXXp7aXN48E8` thành công sau push `df55d97`. Web đã deploy theo yêu cầu; cần owner chạy SQL, xác nhận readiness rồi UAT dữ liệu thật. Chưa xác minh các lượng thủ công cũ có bị nhập trùng đơn.

## 2026-11-26 — Đồng bộ kiểu RPC, sửa GitHub verify (KH-10/KH-12)

- Sinh lại `web/lib/database/generated.ts` để cóRPC `public_order_links_v2`; sửa lỗi schema drift khiến GitHub Actions dừng dù push/Vercel đã thành công. Generator chạy lại ổn định; typecheck/lint/build và4/4 tests liên quan đạt. Đã push `a0ea8dd`; GitHub verify (cả full tests/build) và Vercel đều success. Giữ nguyên bước kiểm tra CI.

## 2026-11-26 — Phát hành link cố định/chiết khấu mới (KH-05/KH-10/KH-12)

- Owner xác nhận SQL091/092 đều ready; đã push631d2c6 cùngb0b5a59 lênchifaa-next-dev. Vercel xác nhận hoàn tất; kiểm tra portalHTTP200 và bundle công khai có quy tắc chiết khấu mới. Còn UAT giỏ/đơn thật sau tải lại trang; không sửa đơn cũ.

## 2026-11-26 — Chiết khấu theo số lượng từng món (KH-05/KH-10/KH-12)

- Món bật chiết khấu: dưới50 giảm15%, từ50 giảm17% cho toàn bộ SL món đó. Giỏ hàng/tổng tiền và server gửi đơn/sửa số lượng đồng bộ; giữ món bị loại và snapshot đơn cũ.
- Typecheck/lint/build,234/234 tests,3/3 tests cuối và browser390/1440 đạt. Gói SQL mới `output/CHIFAA_ORDER_LINKS_AND_DISCOUNTS.sql` gồm091+092, apply/replay/rollback được kiểm tra cục bộ. Chưa áp cloud hoặc phát hành frontend; cần owner xác nhận hai readiness flags trước push.

## 2026-11-26 — Link điểm bán cố định và popup gọn (KH-10/KH-12)

- Popup tối đa480px, chọn điểm bán để lấy lại link đã lưu, giữ Sao chép/Mở link và quản lý thu hồi thu gọn. Migration091 phục hồi token hợp lệ từ receipt cũ, dùng lại một link cố định mỗi điểm bán; giữ link cũ và quyền/private/audit, không đổi đơn hoặc tiền.
- Typecheck/lint/build, full231 tests và browser320–1440 đạt; test replay chạy lại đạt sau sửa cuối. Chưa áp cloud hoặc phát hành: owner chạy gói `output/CHIFAA_PERSISTENT_STORE_LINKS.sql`, xác nhận ready rồi mới push giao diện. Chi tiết/bằng chứng/rollback tại HANDOFF.md.

## 2026-11-26 — Bỏ chú thích cuối hóa đơn (KH-05/KH-10/KH-12)

- Xóa dòng mã đơn và chú thích hóa đơn nội bộ khỏi phiếu in A5 theo yêu cầu owner. Typecheck/lint/build, 7/7 kiểm thử liên quan và kiểm tra HTML render đạt; giữ tổng tiền/ký nhận. Đã push `b97cd5f`; Vercel xác nhận triển khai hoàn tất.

## 2026-11-26 — Phiếu bán hàng khổ A5 (KH-05/KH-10/KH-12)

- Thu gọn phiếu sang A5 dọc, lề 7 mm, nội dung 10 pt; giữ đủ bảng món, tổng tiền và ký nhận. Tên/địa chỉ/ghi chú dài xuống dòng.
- Typecheck/lint/build, 7/7 tests liên quan và browser đơn hàng đạt. Cả PDF thường và PDF thông tin khách dài đều đúng một trang A5, đã render/xem ảnh. Chưa phát hành hoặc in trên máy thật.

## 2026-11-26 — Mẫu hóa đơn bán hàng theo ảnh (KH-05/KH-10/KH-12)

- Đổi phiếu in chi tiết đơn thành bảng 6 cột theo mẫu, đúng thứ tự món, hai dòng CK15/17 và hai món nguyên cây ở cuối, tổng thanh toán vàng, tiền bằng chữ và ký nhận.
- Giá/SL/chiết khấu lấy từ đơn, món không đặt để trống; giữ món mới và snapshot, làm tròn Decimal theo SQL. Không cần SQL mới. Typecheck/lint/build, 230/230 full tests và browser đơn hàng đạt; PDF đúng 1 trang A4 dọc, đã render/xem ảnh. Chưa phát hành; phạm vi và UAT theo HANDOFF.md.

## 2026-11-26 — Sửa lỗi lưu chấm công (KH-02/KH-09/KH-10)

- Bảng chấm công gửi `0` cho bốn khoản tiền ca không phát sinh theo hợp đồng `submit_entry`; khi sửa ca giữ khoản đã lưu. Sửa lỗi `INVALID_MONEY` khi nhấn Lưu, không cần SQL mới.
- Typecheck, lint, build, 227/227 full tests và browser `--entries` đạt. Đã push `377e93a`; Vercel xác nhận triển khai hoàn tất. Giới hạn UAT ở HANDOFF.md.

## 2026-11-26 — Sắp Danh mục món bán theo ảnh (KH-10, REQ-CAT-03)

- Danh mục món bán theo đúng thứ tự 11 mã của ảnh, hai món nguyên cây ở cuối; dùng chung thứ tự với bảng tổng hợp đơn. Món mới được giữ ở sau danh sách.
- Sắp toàn bộ kết quả trước phân trang để tìm kiếm/lọc/chuyển trang vẫn đúng. Giữ giá, đơn vị bán, trạng thái và thao tác đúng sản phẩm; không cần SQL mới. 227/227 full tests, typecheck/lint/build và browser 4 danh mục × 5 kích thước cùng các ca thứ tự/phân trang đạt. Đã push 4e9e45e; Vercel xác nhận triển khai hoàn tất. Giới hạn UAT ở HANDOFF.md.

## 2026-11-26 — Đề xuất bổ sung theo đơn đã duyệt (KH-01/KH-10/KH-12)

- Trang Cảnh báo & bổ sung hàng lấy nhu cầu từ đơn đã duyệt theo ngày giao, đối chiếu tồn riêng kho nguyên liệu; kế hoạch đã lưu là nguồn riêng. Hiện nguồn món, lỗi công thức/quy đổi, null và nút tải lại.
- Tính max(0, tối thiểu + nhu cầu − tồn); giữ dữ liệu chưa biết, khóa mua khi nhu cầu/tồn lỗi hoặc chưa đủ. Lọc/phân trang sau khi ghép đủ các trang để không bỏ sót vật tư thiếu do đơn hàng.
- 227/227 full tests, 7/7 ca liên quan sau sửa cuối, typecheck/lint/build và browser kho 25 tổ hợp cùng các ca bổ sung đạt. Không cần SQL mới. Đã push eeee01e; Vercel xác nhận triển khai hoàn tất. Phạm vi cùng ĐVT chuẩn và giới hạn UAT ở HANDOFF.md.

## 2026-11-25 — Hiện nhu cầu từ đơn đã duyệt dù chưa lập kế hoạch (KH-01/KH-10/KH-12)

- Trang Nhu cầu nguyên liệu mặc định lấy đơn đã duyệt theo ngày giao; giữ kế hoạch và sản xuất thực tế thành nguồn riêng để tránh cộng trùng. Không tự ghi sản xuất hoặc xuất kho.
- Hiện nguồn món, phần công thức/quy đổi còn thiếu và tồn toàn bộ kho; giữ “Chưa rõ” khi thiếu dữ liệu, có lỗi/thử lại và phân quyền xem đơn. Không cần SQL mới.
- 222/222 full tests, typecheck/lint/build và browser30 tổ hợp route/kích thước cùng các ca đổi ngày/partial/quyền/lỗi đạt. Chi tiết phát hành và giới hạn UAT trong `HANDOFF.md`.
- Đã push `821ccd2`; Vercel xác nhận triển khai hoàn tất. Chưa UAT dữ liệu đơn thật trong phiên đăng nhập.

## 2026-11-25 — Kiểm chứng điền sẵn thông tin trên link điểm bán (KH-10/KH-12)

- Chuẩn bị file SQL cài phần085 còn thiếu để linked catalog trả tên/điện thoại/địa chỉ của đúng điểm bán; áp dụng cho link cũ và mới, không thay dữ liệu điểm bán/đơn/giá.
- 12/12 tests DB, browser6 kích thước, typecheck/lint/build đạt. Thêm hồi quy link riêng không lộ liên hệ điểm khác, nâng cấp DB thiếu085 và giữ ba ô khách đã sửa qua refetch. Frontend live đã có mã prefill; chưa áp SQL cloud hoặc xác nhận response của link thật.

## 2026-11-25 — Thứ tự món trong bảng tổng hợp khách đặt hàng (KH-01/KH-10/KH-12)

- Sắp cơm nắm theo ảnh mẫu, tiếp đến cơm cuộn/cơm cuộn chiên, mì trộn rồi hai món nguyên cây; cùng thứ tự trên màn hình, bản in và Excel. Theo mã món ổn định, giữ tên thực tế, món ngoài danh sách ở cuối và không thay số lượng/tổng.
- 219/219 full tests, typecheck, lint, build và browser orders320/390/1280px đạt, gồm kiểm tra bảng/Excel giữ thứ tự và số lượng. Chi tiết phát hành trong `HANDOFF.md`. Không cần SQL hoặc thay dữ liệu nghiệp vụ.
- Đã push `c302c3b`; Vercel xác nhận triển khai hoàn tất. Chưa UAT trong phiên đăng nhập với dữ liệu thật.

## 2026-11-25 — Xác minh quy đổi bán có hiệu lực cho ngày tương lai (KH-01/KH-10/KH-11/KH-12)

- Bổ sung hồi quy cho liên kết lưu một lần tiếp tục dùng ngày hôm sau/tháng sau/năm sau; sửa/công bố nguyên liệu theo ngày mới giữ quy cách bán và không đổi kết quả ngày cũ/snapshot.
- 4/4 tests tập trung, typecheck, lint và build đạt; không đổi runtime/schema hoặc áp SQL cloud. JSON/evidence là dữ liệu khai báo và căn cứ audit; ngày25/11 là ngày bắt đầu hiệu lực.

## 2026-11-25 — Gói sửa liên kết món bán đã được xác nhận (KH-01/KH-10/KH-11/KH-12)

- Chuẩn bị SQL owner cho các tỷ lệ/ngày do người dùng xác nhận, với kiểm tra công thức published, đơn vị, kỳ mở, xung đột và replay; lưu audit/provenance, tăng version món bán như luồng commercial hiện có. Config và SQL chứa dữ liệu thật chỉ nằm trong ignored `output/`.
- 217/217 tests, typecheck, lint và build đạt. Ba hồi quy PostgreSQL xác minh một đơn vị bán dùng đủ một mẻ, hai tỷ lệ độc lập, giữ lịch sử sản xuất/kho và rollback toàn bộ khi dữ liệu mâu thuẫn. Chưa chạy cloud; cần áp file dữ liệu và UAT báo cáo đúng ngày. Chi tiết xác nhận và kiểm chứng cuối trong `HANDOFF.md`.

## 2026-11-25 — Khôi phục nút liên kết công thức trong món bán (KH-01/KH-10/KH-11/KH-12)

- Danh mục món bán có lại **Liên kết công thức**, cho lưu tỷ lệ đã xác minh từ đơn vị bán sang đơn vị đầu ra và ngày áp dụng qua RPC hiện có.
- Form nêu rõ hướng quy đổi, không tự mặc định tỷ lệ 1, lọc phiên bản theo ngày đang nhập và làm mới nhu cầu/kế hoạch sau lưu. Không cần SQL mới, không tự nhập quy cách kinh doanh.
- 214/214 tests và kiểm tra trình duyệt 20 tổ hợp danh mục/kích thước đạt; quyền xem, payload và gửi lại được xác minh. Chi tiết phát hành/UAT trong `HANDOFF.md`.
- Đã push `5da32e9`; Vercel báo triển khai hoàn tất. Còn xác nhận tỷ lệ kinh doanh và lưu liên kết/UAT thật; không tự ghi 14/16 vào dữ liệu cloud.

## 2026-11-25 — Xác nhận SQL công thức sẵn sàng phát hành (KH-01/KH-10/KH-11/KH-12)

- Owner đã chạy gói SQL 087–090 và gửi cả hai cờ sẵn sàng bằng `true`; cho phép push frontend tương ứng lên nhánh Vercel. Chưa xác nhận UAT công bố dữ liệu thật.
- Đã push `041d416` lên `chifaa-next-dev`, gồm bản sửa 089/090; GitHub status xác nhận Vercel triển khai hoàn tất. Chưa có phiên đăng nhập được kết nối để UAT công bố/nhu cầu thật; không ghi dữ liệu nghiệp vụ.

## 2026-11-25 — Kiểm chứng đơn vị kho cũ và chuẩn bị gói công bố công thức (KH-01/KH-10/KH-11/KH-12)

- Xác nhận hồi quy khi snapshot cũ dùng túi nhưng quy đổi công thức mới dùng bì/cái: công bố theo ngày mới giữ đúng tỷ lệ đã xác minh, không sửa lịch sử.
- Gói cập nhật087–090 và SQL kiểm tra chỉ đọc giúp phát hành đủ backend trước frontend; hỗ trợ cài nối tiếp, replay và rollback toàn bộ nếu lỗi. Không tự áp cloud hoặc công bố công thức thật.
- Nhánh local vẫn có hai commit 089/090 chưa có trên remote tracking; ảnh đang gọi luồng frontend cũ. 213/213 tests, typecheck, lint và build đạt. Chi tiết bằng chứng và phần phát hành/UAT còn lại ở `HANDOFF.md`.

## 2026-11-25 — Công bố bản nháp theo ngày đang chọn và nhận đúng công thức đã sửa (KH-01/KH-10/KH-11/KH-12)

- Migration 090 thêm `publish_recipe_at`: tạo phiên bản mới cho cây công thức con/topping còn nháp từ ngày cũ rồi kiểm tra/công bố trong một transaction theo ngày đã chọn. Giữ định lượng, đơn vị, tỷ lệ bán có nguồn, cờ miễn giá, dòng chưa xác định và tham chiếu bản đã công bố; thiếu quy đổi vẫn chặn toàn bộ lần công bố.
- Cho công bố chỉnh sửa nhiều lần cùng ngày, giữ các phiên bản cũ và audit liên kết món bán. Tỷ lệ bán được giữ đúng cho từng liên kết đang dùng; thay đơn vị đầu ra phải xác minh lại tỷ lệ.
- Form tự kiểm tra/công bố mọi nhóm công thức khi đủ quyền; dùng đúng phiên bản/ngày được server trả về, giữ đúng tên công thức con vừa sửa và khóa nội dung/khóa gửi lại khi phản hồi chưa chắc chắn. Giao diện báo rõ nếu máy chủ chưa cài 090.
- Bằng chứng kiểm tra và bước phát hành được ghi ở checkpoint tương ứng trong `HANDOFF.md`.

# 2026-11-24 — Đồng bộ công thức cùng mã với nhu cầu đơn đã duyệt (KH-01/KH-10/KH-12)
- `planning_needs` nay dùng công thức sản phẩm cùng mã đã công bố khi chưa có liên kết tường minh; chỉ dùng hệ số 1 nếu đơn vị đầu ra trùng đơn vị bán, còn quy đổi khác đơn vị phải có tỷ lệ nguồn/lưu đã xác minh.
- Cảnh báo nhu cầu phân biệt thiếu công thức với thiếu tỷ lệ và được dùng chung trong Excel.
- Migration `202611240086_use_same_code_recipe_for_order_demand.sql`; cần áp dụng theo quy trình phát hành trước khi backend cloud sử dụng thay đổi.

## 2026-11-24 — Cảnh báo nhu cầu nguyên liệu nêu rõ món thiếu cấu hình (KH-01/KH-10/KH-12)
- Đơn đã duyệt có thể còn ở trạng thái chưa lập kế hoạch theo migration 084. Nhu cầu vẫn chỉ tính cho món có liên kết công thức đã công bố và tỷ lệ quy đổi hiệu lực trong ngày giao.
- Thay mã `PUBLISHED_PRODUCT_RECIPE_REQUIRED` lặp lại bằng hướng dẫn tiếng Việt, nêu tên/mã món từ ma trận và chỉ nơi cần thiết lập. Không suy đoán tỷ lệ hoặc bung BOM mới hơn vào nhu cầu chứng từ cũ.
- Xác minh: test helper cảnh báo đạt; `npm test` 187/187, typecheck, lint và build đạt. `npm run test:orders` vẫn lỗi fixture cũ tại nút “Chi tiết món đơn …”, trước phần tổng hợp.
- Còn lại: cần liên kết công thức và tỷ lệ có hiệu lực cho món báo lỗi để tính được vật tư thực tế. Chưa truy cập/đổi dữ liệu Supabase; không áp SQL hoặc deploy.

## 2026-11-24 — Điền sẵn thông tin điểm bán cho link order (KH-10/KH-12)
- RPC catalog qua link hợp lệ trả tên, địa chỉ và liên hệ của đúng điểm bán liên kết; link thường vẫn chỉ nhận catalog chung. Không mở quyền đọc danh sách/bảng điểm bán.
- Form tên người nhận, số điện thoại và địa chỉ tự điền từ danh mục, vẫn cho khách sửa. Chỉ điền một lần theo link, không ghi đè khi catalog tự tải lại. Trường `Liên hệ` của danh mục được map vào số điện thoại vì schema chưa có điện thoại riêng.
- Kiểm tra: 186/186 tests, typecheck, lint và fixture trình duyệt 6 kích thước đạt; migration có test link hợp lệ và từ chối token không hợp lệ.
- Cần áp migration `202611240085_prefill_public_order_contact_from_store.sql` lên Supabase trước khi phát hành frontend. Chưa chạy SQL cloud hoặc deploy.

## 2026-11-24 — Cho duyệt đơn dù chưa đủ dữ liệu lập kế hoạch; sửa số lượng nguyên (KH-01/KH-10/KH-12)
- Migration 084 tách quyết định duyệt đơn khỏi điều kiện tự lập kế hoạch: thiếu công thức/quy đổi hoặc công thức topping thì đơn vẫn được duyệt, còn ở trạng thái `approved` và không có kế hoạch cho đến khi thiết lập đủ. Khi dữ liệu đủ, tự lập kế hoạch vẫn chạy nguyên luồng.
- Form sửa/thêm món dùng bước 1, làm gọn `10.000000` thành `10` và kiểm tra số nguyên dương; RPC từ chối số lượng lẻ trước khi thay đổi đơn/lịch sử.
- 186/186 tests, typecheck, lint và build đạt. Migration cloud chưa được áp dụng; cần chạy `supabase/migrations/202611240084_allow_order_review_without_production_setup.sql` trên Supabase để lỗi trong ảnh hết.

## 2026-11-24 — Gọn thẻ món và topping trên cổng đặt hàng (KH-10/KH-12)
- Đưa số lượng món ngay dưới giá, bỏ kéo giãn thẻ không có topping và cho số cột thích ứng theo chiều rộng thực đơn.
- Rút ngắn tiêu đề, bỏ đơn vị lặp trên nhãn hiển thị, làm gọn trạng thái phân bổ và tách bộ chỉnh số phần topping khỏi dòng tên. Checkbox vẫn có nhãn truy cập đầy đủ.
- 184/184 tests, typecheck, lint, build và fixture trình duyệt ở 6 chiều rộng đạt; đã xem ảnh mobile/desktop có topping được chọn. Tiêu chí chọn đủ topping, giỏ hàng, payload và retry tiếp tục đạt.
- Đã push và xác minh giao diện live trên Vercel với dữ liệu Supabase hiện tại; desktop/mobile hiển thị gọn, không tràn ngang, chọn topping bắt buộc hoạt động. Không gửi đơn thật khi kiểm tra.

## 2026-11-24 — Xác nhận kết nối topping trên Supabase thật (KH-01/KH-10/KH-11/KH-12)
- Owner đã áp gói SQL 081–083. Kiểm tra RPC công khai xác nhận API v2 sẵn sàng và ba món CC/CCC/CCC-NC có STO/STC, bắt buộc chọn và không có lựa chọn chưa sẵn sàng.
- Kiểm tra live `check-public-toppings.mjs --expect=CCC-NC` đạt; đã push frontend và kiểm tra sau khi Vercel triển khai. Trên trang thật, CCC-NC hiện hai topping; số lượng 2 phải phân bổ đủ (có thể chia 1+1), còn thiếu thì khóa gửi; CC-NC chưa cấu hình không hiện topping. Màn 390 px không tràn ngang. Không tạo đơn hoặc thay đổi dữ liệu thật trong bước xác minh.

## 2026-11-24 — Lấy topping từ cấu hình món đã lưu và bắt buộc chọn khi đặt (KH-01/KH-10/KH-11/KH-12)
- Xác nhận qua RPC Supabase thật: 10 món công khai nhưng catalog topping rỗng; số lượng món không phải nguyên nhân. Catalog mới đọc cấu hình đã lưu có hiệu lực mới nhất, không bị bản công thức liên kết cũ che lựa chọn mới.
- Lưu món bằng tài khoản có quyền duyệt tự công bố riêng các topping đã tích. Giữ đúng phiên bản topping bất biến cho đơn; không buộc công bố toàn bộ BOM món để hiện lựa chọn, không tự suy quy đổi hoặc phụ thu.
- Khách phải chọn đủ một phần topping cho mỗi món có cấu hình; có thể chia nhiều loại. Kiểm tra ở cả UI/PostgreSQL, chặn đường RPC cũ bỏ qua và giữ nguyên snapshot/retry lịch sử. Sửa kiểm tra JSON và tính cost theo số phần topping thực sự phân bổ.
- API topping có phiên bản để nhận biết database chưa cập nhật; lỗi tải, cấu hình chưa sẵn sàng hoặc lựa chọn đã thay đổi đều báo rõ và khóa gửi đơn.
- 184/184 tests, db types, typecheck, lint, build, 21 ca PostgreSQL tập trung và browser fixture phần khách đặt hàng đạt. Gói SQL một giao dịch 081–083 được thử từ các trạng thái 080/081/082 và chạy lại an toàn; có script kiểm tra API live chỉ đọc.
- Chưa áp SQL cloud; cần người quản trị chạy `output/CHIFAA_TOPPINGS_081_083.sql` trước khi phát hành frontend mới và UAT dữ liệu thật. Các topping nháp được chọn từ trước cần lưu lại món bằng tài khoản có quyền duyệt.

# 2026-11-24 - Show configured toppings before entering dish quantity (KH-10/KH-12)
- Fixed the public ordering card hiding configured topping options until the dish had a nonzero quantity.
- Topping choices now appear on their configured dish card immediately. Checkboxes remain disabled at zero quantity with a short instruction, become selectable after adding the dish, and selections stay on that dish's basket line without changing its sale price.
- Verified typecheck, lint, production build, and the public portal browser fixture at six viewport widths. The fixture confirms toppings show at zero, unlock after increasing quantity, and can be selected into the basket.
- The browser fixture uses mocked API data. Migration 082 and the frontend have not been applied/deployed to Supabase/live portal.

## 2026-11-24 - Tự công bố công thức món và hiển thị topping theo mã món (KH-01/KH-10/KH-11/KH-12)
- Gỡ nút công bố phiên bản riêng. Lưu công thức món bằng tài khoản có quyền duyệt sẽ tự công bố; phiên bản vẫn ở nháp nếu thiếu quyền hoặc lỗi kiểm tra.
- Công bố topping đã tích và các công thức con từ dưới lên trong một giao dịch; kiểm tra chu kỳ, ngày hiệu lực và BOM. Nếu món đã có quy đổi hiệu lực theo đúng mã thì giữ tỷ lệ; không tự tạo quy đổi khi chưa có.
- Cổng trả topping theo công thức liên kết hiệu lực, hoặc theo mã công thức khớp chính xác với món đã công bố khi chưa có liên kết. Đơn hàng tiếp tục hiển thị checkbox chọn topping theo từng món và giữ phân bổ tách khỏi giá bán.
- Xác minh local: 176/176 tests, typecheck, lint, production build, fixture công thức (25 route/kích thước) và PGlite migration/rollback đạt. Fixture portal qua các ca topping nhưng dừng ở bước admin chờ “Xem đơn”; fixture order review dừng trước chi tiết đơn. Chưa có UAT Supabase.
- Chưa áp migration cloud hoặc deploy frontend.

## 2026-11-23 - Derive stock transitions from verified package ratios (KH-01/KH-09/KH-10/KH-11)
- Fixed SQL Editor compatibility: migration 068 now locates the resolver insertion point with a whitespace/case-tolerant pattern and reports a clear missing-067 prerequisite instead of a false patch mismatch. Full migration chain passed again on PGlite.

- The system now derives a stock-unit transition from the old verified package ratio and the new verified package ratio when their inner units are physically compatible. For example, 200 pieces in each package gives a 1:1 transition without asking the operator to re-enter the old ratio. Different counts yield the corresponding factor.
- The separate stock-factor input is optional when the server has enough verified package history; incompatible dimensions and missing proof remain rejected. Posted stock documents keep their original units and quantities.
- Validation: migration chain and 200-to-200 transition passed on PGlite; typecheck and lint passed. 150 tests passed; the material-verification test file could not start because esbuild worker creation was denied (`spawn EPERM`).
- No cloud migration or frontend deployment performed.

## 2026-11-23 — Đồng bộ chuẩn vật tư với tồn kho bằng tỷ lệ chuyển đổi riêng (KH-01/KH-09/KH-10/KH-11)

- Tách tỷ lệ đổi chuẩn tồn kho khỏi quy cách đóng gói/công thức. Khi chọn đơn vị chuẩn mới, xác minh và sửa danh mục đều cho nhập rõ `1 đơn vị cũ = N đơn vị mới`; lưu một resolution có hiệu lực để danh mục, tồn tất cả kho, mức tối thiểu và kiểm kê dùng chung chuẩn mới.
- Tồn lịch sử chuyển qua chuỗi tỷ lệ đã xác minh; phiếu kho đã ghi và snapshot công thức/giá không bị ghi lại. Khối lượng ↔ thể tích bị từ chối; bao bì ↔ lít cần quy cách đóng gói đã đối chiếu.
- Xác minh local: `npm run db:types` (99 bảng/88 RPC), typecheck, lint, `npm test` (163/163), production build và `node scripts/design-check.mjs --materials` đạt. Browser fixture không dùng Supabase thật.
- Không áp migration cloud hoặc deploy frontend. Cần xác nhận trạng thái migration trên Supabase rồi phát hành migration 067 sau 066 cùng frontend tương thích và UAT.

## 2026-11-23 — Cho đổi đơn vị kho qua quy cách đã xác minh (KH-01/KH-09/KH-10/KH-11)

- Sửa migration kiểm tra đổi đơn vị để quy cách bao bì mới có thể nối đơn vị kho cũ/mới qua cùng đại lượng vật lý (ví dụ 1 bì = 1.000 g để đổi kg → bì). Không nhận lít làm cầu nối sang kg khi thiếu quy tắc vật lý; không tự sửa lịch sử phiếu kho.
- Khi lỗi thiếu quy đổi, biểu mẫu chỉ rõ hai đơn vị đang chuyển và vị trí nhập tỷ lệ: “Quy cách đóng gói” hoặc “Quy đổi nhập/kho”.
- Xác minh: typecheck, lint, diff check và PGlite trực tiếp cho ba luồng lưu/chuyển/chặn đạt. `npm test` có 150 test đạt, một file test không khởi tạo do `spawn EPERM` của esbuild; production build bị cùng lỗi worker `spawn EPERM`.
- Chưa áp migration `202611230066_material_unit_package_bridge.sql` lên Supabase/DEV hoặc deploy; cần đối chiếu và phát hành sau 055/057/064/065, rồi UAT bằng tài khoản thật.

## 2026-11-23 — Đưa ma trận khách đặt hàng lên đầu popup, Excel và bản in (KH-12/KH-01/KH-10)

- Popup tổng hợp, sheet Excel đầu tiên và bản in dùng chung ma trận món theo điểm bán, hàng tổng số lượng và phần nhu cầu nguyên liệu phía dưới. Ngày hiển thị theo định dạng ngày/tháng/năm.
- File Excel giữ tab phụ “Chi tiết đơn” để tra lại số liệu từng đơn. Danh sách duyệt đơn bên ngoài không đổi.
- Giữ nguyên phạm vi nghiệp vụ từ RPC: ma trận tính đơn đã duyệt/lên kế hoạch/giao xong; nhu cầu nguyên liệu theo đơn đã duyệt/lên kế hoạch chưa gắn kế hoạch sản xuất. Đơn chờ duyệt không bị tính thành nhu cầu chuẩn bị.
- Kiểm tra đạt: `npm run verify` (99 bảng/87 RPC, typecheck, lint, 158/158 tests, production build); `npm run test:orders` (fixture xác nhận popup/Excel/in, nguyên liệu, cột tổng trên desktop, cuộn ngang trên mobile và không tràn ở 320/390/1280px); `git diff --check`.
- Không sửa schema, dữ liệu cloud hay triển khai frontend. Chưa UAT bằng tài khoản Supabase thật.

## 2026-11-23 — Giá vốn danh mục món và hộp nhập giá bán (KH-01/KH-11/KH-10)

- Thêm nút mở liên kết công thức ngay tại từng món; hộp chọn chỉ đưa ra công thức đã công bố có hiệu lực vào ngày xem, và giữ số lượng đầu ra đang liên kết khi mở lại.
- Phân biệt món chưa liên kết công thức; với giá vốn chưa đầy đủ, gợi ý kiểm tra định mức, giá vật tư đã xác minh và quy đổi. Vẫn để trống giá vốn thiếu dữ liệu, không thay bằng 0.
- Nút “Giá bán” mở thẳng hộp thêm phiên bản, bỏ lịch sử giá khỏi giao diện và bỏ ô nguồn/lý do. Backend vẫn lưu lịch sử bất biến và dấu ghi nhận trung tính “Cập nhật trong danh mục món bán”.
- Xác minh local: `npm run verify` đạt (99 bảng/87 RPC, TypeScript, lint, 158/158 tests, build); `npm run test:commercial` đạt 20 màn hình ở 5 kích thước, gồm mở giá trực tiếp không lý do/lịch sử, mở liên kết công thức, gửi lại idempotent; `git diff --check` đạt.
- Giới hạn: chưa truy cập dữ liệu Supabase đang chạy để tự liên kết công thức hoặc kiểm tra giá vốn thật của từng món; không áp SQL, sửa dữ liệu cloud hay deploy.

## 2026-11-23 — Hiển thị rõ nguyên nhân lỗi tải ảnh món (KH-12/KH-10)

- Thay thông báo chung khi tải/lưu ảnh bằng hướng dẫn theo lỗi Supabase Storage: thiếu bucket `product-images`, bị policy/RLS hoặc thiếu quyền `products.edit`, lỗi mạng, giới hạn kích thước/định dạng, thiếu RPC `save_product_image`; lỗi khác hiển thị mã HTTP và thông điệp đã rút gọn.
- Xác minh local: `npm run verify` đạt (99 bảng/87 RPC, typecheck, lint, 158/158 tests, production build).
- Chưa kiểm tra được bucket/quyền trên Supabase đang chạy và chưa deploy frontend; không áp migration hay SQL cloud.

## 2026-11-23 — Đổi bảng ngoài trang đơn hàng theo mẫu tổng hợp (KH-04/KH-05/KH-12)

- Bảng danh sách hiển thị mã/trạng thái, điểm bán và số điện thoại, ngày giao, tổng số lượng, chiết khấu, món, khoản cấn đơn trước, hủy/lỗ, tổng thanh toán, cách thu và ghi chú.
- Lấy các số liệu theo đơn từ RPC tổng hợp hiện có theo ngày giao; nút chi tiết mở luồng đơn hiện có, còn duyệt/từ chối được giữ trong ô chi tiết. Không thêm migration hoặc thay đổi dữ liệu chứng từ.
- Xác nhận: typecheck, lint, build, `npm test` (156/156) và `npm run test:orders` đạt; fixture xác nhận cột mới, giao/hoàn, Excel/in, không tràn trang điện thoại. Fixture không kiểm tra đăng nhập hay Supabase cloud.
- Chưa triển khai frontend; không áp SQL cloud.

## 2026-11-23 — Sửa gói SQL đơn hàng phụ thuộc nền Ki-ốt (KH-04/KH-05)

- Kiểm tra ảnh Supabase: đơn hàng đã có, còn thiếu bảng lô Ki-ốt và RPC bán/đối soát. Gói migration 061 riêng không thể chạy trước khi cài nền Ki-ốt.
- Thêm `npm --prefix web run db:order-kiosk-update`, sinh một gói transaction gồm 021, 022 và 061 với preflight schema, phát hiện chạy lại/dở dang và rollback nguyên gói.
- PGlite 11/11, typecheck và lint đạt. Chủ dự án xác nhận đã chạy gói; ảnh SQL Editor cho thấy bảng `kiosk_return_lots` và hai RPC Ki-ốt đã có. Nếu chạy trọn file, 061 đã commit trong cùng transaction. Còn xác minh RPC settlement và UAT giao/hoàn trên ứng dụng; không chạy lại gói. Xem `docs/standalone/ONLINE_DEPLOY.md`.

## 2026-11-22 — Sửa kiểm tra định dạng tiền (KH-01/KH-10/KH-11)

- Cập nhật kỳ vọng của test định dạng tiền theo quy tắc mới: `16.000,125` hiển thị thành `16.000,13`; độ chính xác bigint và giá trị nhập vẫn được kiểm tra riêng.
- `npm run verify` đạt: sinh kiểu database không đổi, typecheck, lint, 150/150 test và production build.

## 2026-11-22 — Hoàn thiện tổng hợp giá vốn (KH-01/KH-10/KH-11)

- Bảng tổng hợp tính và hiển thị giá vốn theo mẻ, theo đơn vị bán; giá bán lẻ theo định lượng được làm tròn đến đồng. Có phân trang và trạng thái kèm lý do thiếu dữ liệu.
- Bỏ danh sách món và chi tiết công thức bên dưới trang tổng hợp. Giá nguồn tiếp tục được ghi rõ là tham khảo; không lấy thay cost BOM.
- Typecheck, lint, production build và `git diff --check` đạt. Không chạy test/fixture; không đổi database/migration hoặc deploy.
- Công thức Mì trộn chưa thể có cost chính thức vì nguồn chưa có định lượng thành phần được đối chiếu. Không tự tạo giá hoặc lượng.

## 2026-11-22 — Làm tròn định lượng thành phần công thức (KH-01/KH-10/KH-11)

- Trình sửa công thức chỉ hiển thị/lưu tối đa 2 chữ số thập phân ở số lượng thành phần; làm tròn nửa lên (ví dụ `1.125` → `1.13`). Sản lượng/mẻ và các phiên bản công thức cũ giữ nguyên.
- Typecheck, lint và production build đạt. Không đổi schema, chưa chạy test/fixture, không deploy.

## 2026-11-22 — Xóa và khôi phục vật tư (KH-01/KH-10)

Thêm thao tác đưa vật tư ra khỏi danh mục đang dùng và khôi phục từ danh sách đã xóa. Lưu trữ mềm giữ công thức/chứng từ/audit; máy chủ chặn khi tồn còn khác 0, lịch sử tồn chưa quy đổi được hoặc có chứng từ kho tương lai. Migration 058 chưa áp lên Supabase/DEV.

## 2026-11-22 — Sửa popup vật tư và nhập quy cách bằng đơn vị/tỷ lệ (KH-01/KH-09/KH-10/KH-11)

- Lỗi lưu bị từ chối như database chưa có RPC/bản vá không còn khóa form: người dùng có thể sửa và đóng popup. Lỗi chưa rõ kết quả vẫn giữ nguyên lần gửi để retry an toàn.
- Form thêm/sửa dùng cấu hình quy cách có cấu trúc: đơn vị mua, số lượng, đơn vị nhận, trạng thái đối chiếu và preview; tỷ lệ đã xác minh nối vào quy đổi vật tư dùng trong công thức. Quy đổi cũ vẫn hiện và không bị mất khi chỉ sửa thông tin khác.
- Thêm migration `202611220057_material_structured_packaging.sql`; chưa áp Supabase/DEV hoặc deploy. Xác minh local: 149/149 test, 7/7 test vật tư sau cập nhật cuối, typecheck, lint, build, fixture `--materials` và `git diff --check` đạt.

## 2026-11-22 — Tự động hoàn tất giao đơn và ghi nhận giá hỗ trợ hàng hoàn

- Thêm xác nhận giao đủ dựa trên tồn thành phẩm từ lô sản xuất, chứng từ giao và bán; đơn chuyển hoàn tất cùng lúc với chứng từ giao, chống ghi trùng.
- Giữ xuất nguyên liệu tại bước sản xuất. Giá hỗ trợ hàng hoàn được nhập riêng, có giới hạn số lượng và audit; hàng hoàn không nhập lại tồn, không tự thu/chi hoặc bù trừ công nợ.
- Migration 056; xác minh local: typecheck, lint, 147 tests, build và fixture Playwright `test:orders` (giao, giá hỗ trợ, mobile). Chưa áp cloud/DEV hoặc deploy.
## 2026-11-22 — Cho sửa đơn vị vật tư, bảo toàn chứng từ và quy đổi công thức (KH-01/09/10/11)

- Cho đổi đơn vị mua, đơn vị kho và quy cách đã xác minh; chỉ số tồn vẫn do phiếu kho/kiểm kê quyết định. Đổi đơn vị kho cần có tỷ lệ xác minh, tồn được tính lại theo đơn vị mới mà không sửa các dòng kho đã chốt.
- Migration `202611220055_material_units_editable.sql` lưu lịch sử tỷ lệ quy đổi theo ngày; công thức mới kiểm tra đơn vị có đường quy đổi hợp lệ. Màn công thức tự hiển thị 0,1 kg thành 100 g và 1 kg thành 1 kg.
- Kiểm tra local: 146/146 PostgreSQL tests, db:types 95 bảng/76 RPC, typecheck, lint, production build; fixture vật tư 320–1920px và công thức 5 tuyến × 5 cỡ đạt. Chưa áp migration cloud/DEV, chưa deploy hoặc authenticated UAT.

## 2026-11-22 — Nhập mã bộ phận tùy chỉnh (KH-02/KH-10)

- Danh mục Bộ phận cho nhập mã tự do, viết hoa và hỗ trợ nhiều mã; nhân viên, cài lương, chấm công, lọc và bảng lương cùng tham chiếu danh mục này, hiển thị mã và tên.
- Migration `202611220054_dynamic_department_codes.sql` mở rộng mã hợp lệ cho bộ phận và snapshot ca; giữ nguyên KPI sản xuất theo mã `SX` như hiện tại.
- Xác minh local: db:types 95 bảng/76 RPC, typecheck, lint, 145/145 tests, build; entry fixture 50 bố cục/5 kích thước gửi mã `KHO`; commercial fixture 4 danh mục/5 kích thước xác nhận ô mã dạng text, chuẩn hóa chữ hoa và nối mã/tên tới hồ sơ, lương; `git diff --check` đạt. Fixture dùng dữ liệu giả. Chưa áp migration lên Supabase/DEV, deploy hoặc authenticated UAT.

## 2026-11-22 — Giữ đơn vị kho khi khai báo quy cách bằng gam (KH-01/KH-10)

- Vật tư có lịch sử kho hoặc công thức giữ nguyên đơn vị chuẩn; biểu mẫu hiện lý do và vẫn cho khai báo quy cách như `1 túi = 100 g`.
- Migration `202611220052_material_unit_lock_status.sql` bổ sung trạng thái lịch sử có phạm vi quyền vào cơ sở giá. Quy đổi bao bì tiếp tục chuyển về đơn vị kho chuẩn; không sửa chứng từ cũ.
- Đạt typecheck, lint, 143/143 test, build và fixture Chromium `--materials`. Chưa áp migration lên Supabase/DEV, chưa deploy hoặc UAT cloud.

## 2026-11-21 — Căn chỉnh nút cài ngưỡng trên Dashboard (KH-06/07/10)

- Chuyển nút “Cài ngưỡng mục tiêu” vào hàng tiêu đề bảng đối chiếu; thêm icon điều chỉnh, mũi tên, hover/focus rõ ràng và bố cục co giãn cho màn nhỏ.
- Chỉ thay giao diện; nguồn dữ liệu, kỳ và quy tắc ngưỡng giữ nguyên. Typecheck, lint, 138/138 tests, build và fixture riêng desktop/mobile tại 320/390/768/1440px đạt; đã xem ảnh fixture. Bộ responsive tổng hợp còn lỗi tràn ngang ở Strategy 320px; không thuộc phạm vi nút Dashboard.

## 2026-11-20 — Excel tồn kho (KH-01/09/10)

- Bảng kho hiển thị giá nhập trung bình; xuất Excel toàn bộ tồn kèm mẫu cột nhập thêm.
- Nhập `.xlsx` xem trước, cập nhật vật tư theo mã và chỉ cộng cột số lượng nhập thêm qua phiếu kho bất biến, idempotent; lịch sử hiển thị từng mặt hàng/tệp.
- Xác minh local: db:types 95 bảng/73 RPC, typecheck, lint, 137/137 tests, build, inventory fixture 25 trang/kích thước và `git diff --check` đạt. Migration 049 chưa áp cloud/DEV.

## 2026-11-20 — Hiển thị điểm bán trong danh sách duyệt đơn (KH-05/10/12)

- Thêm cột Điểm bán để thấy mã/tên điểm bán đã gắn; đơn từ cổng chung chưa gán hiện “Chưa gắn điểm bán”. Chi tiết đơn cũng hiện thông tin này.
- Thêm RPC đọc hàng duyệt có kiểm tra `orders/view`; RPC chỉ kèm tên điểm bán theo từng đơn và không yêu cầu quyền xem toàn bộ danh bạ điểm bán.
- Kiểm tra local: db:types 95 bảng/71 RPC, typecheck, lint, 133/133 tests, build, fixture UI đơn điểm bán/cổng chung và `git diff --check` đạt. Chưa áp migration 048 lên cloud/DEV hoặc deploy.

## 2026-11-20 — Receipt-level inventory pricing and correction (KH-01/09/10)

- Receipt entry now stores its own unit price and quantity; unit cost is normalized to the standard inventory unit when a verified conversion is used. The material catalog displays the quantity-weighted average of priced receipts separately from the verified recipe/reference price. Inventory history shows each receipt's date, quantity, unit price and line value.
- Users with inventory edit/create rights can correct a posted receipt from history with a reason. A linked reversal and replacement preserve the original ledger row, with audit, optimistic version checks and idempotent retry.
- Local validation passed: 95 migrated tables/70 RPCs generated; typecheck, lint, build, 131 tests, inventory UI fixture at 320/390/768/1024/1440px, and `git diff --check`. Migration 046 was not applied to Supabase/DEV; no deploy or authenticated cloud UAT.

## 2026-11-19 — Công thức cha nháp theo phiên bản con mới nhất (KH-01/10/11)

Đã tìm nguyên nhân cảnh báo kéo dài: `recipe_items.child_version_id` cố định vào bản con cũ dù bản sửa mới đã đủ dữ liệu. Migration `202611190038_recipe_child_links_follow_latest_draft.sql` chuyển liên kết của công thức cha còn nháp sang phiên bản con vừa lưu nếu đơn vị đầu ra còn khớp, đồng thời ghi audit `recipe:link-refresh`. Công thức đã công bố và snapshot sản xuất giữ nguyên tham chiếu. Giao diện bỏ bộ chọn phiên bản cũ để luôn mở bản hiệu lực mới nhất.

Bằng chứng local: typecheck, lint, 122/122 tests, build và `git diff --check` đạt. Ca kiểm thử xác nhận sửa công thức con lỗi thành đủ dữ liệu làm mới liên kết cha nháp và cost tính lại; bản con cũ giữ nguyên dữ liệu chưa rõ. Chưa áp migration lên cloud DEV/production và chưa xác nhận UAT.

## 2026-11-19 — Sửa phản hồi sau khi lưu công thức (KH-01/10)

- Sau khi lưu, workspace chọn đúng `version_id` RPC vừa tạo thay vì giữ phiên bản cũ trong cache.
- Kiểm tra: typecheck, lint, 121/121 tests và build đạt. Chưa chạy authenticated cloud UAT.

## 2026-11-18 — Cải thiện form công thức (KH-01/03/10/11)

- Chọn công thức con cùng nhóm; bỏ chữ nháp/trạng thái trùng lặp tại bộ chọn và chi tiết phiên bản.
- Gỡ ô nhập chứng thực; RPC giữ nhật ký thao tác mà không giả lập chứng từ xác minh.
- Kiểm tra: typecheck, lint, 121/121 tests, build đạt. Chưa ghi dữ liệu thật lên Supabase DEV do không có phiên đăng nhập để xác thực đúng project; còn chờ nhập và xác minh công thức nguồn.
## 2026-11-18 — Gỡ tab “Nhập dữ liệu cũ” khỏi điều hướng (KH-10)

- Gỡ tab trang cũ khỏi nhóm điều hướng, giữ tab “Nhật ký hoạt động” trên trang nhật ký; giữ module, URL, quyền và dữ liệu/lịch sử hiện có.
- Kiểm tra cấu hình điều hướng, typecheck, lint và build đạt. Bộ test đạt 116/118; hai file không chạy do sandbox chặn tiến trình con esbuild (`spawn EPERM`), không phải assertion thất bại.

## 2026-11-18 — Thiết kế lại tài khoản & phân quyền (KH-10)

- Thay trang chọn tài khoản đơn lẻ bằng danh sách Auth có tìm kiếm/trạng thái; chọn nhân viên để xem quyền vai trò và ghi đè, rồi lưu bằng RPC Admin hiện có.
- Thêm popup mời nhân viên bằng tên/email. Link mời hoàn tất đăng ký qua Supabase Auth; tài khoản mới mặc định chưa kích hoạt/cấp quyền. Giao diện responsive, riêng ma trận quyền cuộn ngang bên trong.
- 120/120 tests; typecheck/lint/build và Chrome fixture tài khoản + portal đạt. Edge Function chưa được UAT/deploy DEV; chưa có liên kết hồ sơ nhân viên nghiệp vụ và không đổi schema/SQL.

## 2026-11-18 — Tự chọn ca giao ẩn cho cổng đặt hàng (KH-12/01/03/05/10)

- Bỏ ô “Ca giao”; trường ẩn tự gửi `AM` trước 12:00 và `PM` từ 12:00 theo `Asia/Ho_Chi_Minh`. Khi thử gửi lại, payload tiếp tục dùng cùng ca đã chốt.
- 120 tests, typecheck/lint/build và Chrome fixture 6 cỡ màn hình đạt. Không đổi SQL/schema; fixture chỉ mock, chưa UAT cloud/deploy. Chi tiết `docs/standalone/PUBLIC_ORDER_PORTAL.md`.

## 2026-11-18 — Link đặt hàng theo điểm bán (036, KH-12/01/03/04/05/10)

- Nút “Cổng đặt hàng” mở popup chọn điểm bán và tạo link; token bí mật gửi trong fragment URL, DB giữ digest, có quyền, audit, idempotency và thu hồi.
- Đơn gửi từ link được gắn sẵn điểm bán và xuất hiện ở “Đơn đặt hàng” chờ duyệt. Đơn `/portal` chung vẫn cần chọn điểm bán khi duyệt. Không phát sinh doanh thu, thu tiền, sản xuất hay xuất kho khi mới nhận/duyệt.
- Gỡ “Đơn điểm bán” khỏi cổng công khai; URL cũ `/portal/account` chuyển về `/portal`. Bỏ hai tab “Giao hàng” và “Thu hồi” khỏi màn đơn đặt hàng, giữ nguyên phân hệ và lịch sử.
- 119 tests, types94 bảng/66 RPC, typecheck/lint/build và Chrome fixture public portal/link/review đạt. Gói `output/CHIFAA_PATCH_LINK_DIEM_BAN_DEV.sql` sau035 đã tạo, chưa áp DEV/cloud hoặc deploy.

## 2026-11-18 — Cổng đặt hàng công khai035 (KH-12/01/03/05/10)

- Mở `/portal` không đăng nhập, hiển thị món công bố và giá chung, chọn số lượng/tổng tiền, liên hệ/giao hàng và gửi đơn. Cổng điểm bán đã đăng nhập ở `/portal/account`.
- Anonymous chỉ catalog/submit RPC, không đọc bảng/đơn/dữ liệu nội bộ. Server kiểm tra giá/món/cutoff/công suất, chống trùng và giới hạn gửi. Nhân viên xem chi tiết và gán điểm bán khi duyệt guest; không tự tạo doanh thu/tiền/kho.
- 118 tests, types/lint/build và Chrome6 cỡ +retry/giá đổi/empty/duyệt đạt; local `/portal` không redirect login. Gói SQL035 đã chuẩn bị, chưa áp cloud/phát hành. Chi tiết docs/standalone/PUBLIC_ORDER_PORTAL.md.

## 2026-11-18 — Danh mục vật tư gọn (034, KH-01/10/11)

- Theo làm rõ mới nhất: bỏ phần hiển thị dữ liệu gốc/lịch sử khỏi giao diện vật tư, chỉ tải bản gần nhất để điền form; lịch sử DB giữ nguyên. Typecheck/lint/build,113 tests và Chrome fixture xác nhận không có khối lịch sử đạt. Việc ẩn lịch sử không cần thêm SQL.

- Mỗi dòng chỉ còn Sửa; form chỉ dữ liệu bảng, bỏ chứng từ/ngày hiệu lực/checkbox xác minh. Cảnh báo ô trống, giữ số0; tồn chỉ đọc từ Kho, bỏ số tham chiếu và kiểm kê nhanh.
- Lưu metadata/giá nguyên tử qua RPC034; giữ lịch sử, đơn vị và quy đổi, chặn quyền/stale/replay. Giá thay đổi chưa tự thành giá đã xác minh; metadata-only giữ trạng thái cũ.
- 113 tests, types/lint/build đạt; Chrome fixture6 cỡ màn hình và gửi lại sau503 đạt, ảnh đã xem. Gói DEV034 đã chuẩn bị ở output/CHIFAA_PATCH_DANH_MUC_VAT_TU_GON_DEV.sql, chưa áp cloud hoặc phát hành.

## 2026-11-18 — Thu gọn/mở lại sidebar (KH-10)

- Thêm nút mũi tên SVG sát cạnh sidebar desktop, navy/hover cam, tooltip và hỗ trợ bàn phím. Ẩn menu mở rộng nội dung; nút ở mép trái để mở lại. Mobile/tablet giữ drawer.
- Typecheck/lint/build và109 tests đạt; Chrome fixture kiểm tra8 cỡ màn hình320–1920px, đóng/mở/resize/focus/ARIA/không tràn ngang đạt. Bằng chứng ignored output/sidebar-design/report.json và ảnh đã xem. Chưa deploy hoặc cloud UAT.

## 2026-11-18 — Nhập liệu liên thông032 và nguồn HTML

Phát hành033: owner xác nhận cả033_READY và033_DATA_READY trong chat. Candidate6a5744d đã đạt109 tests/types/lint/build,50 bố cục +14 popup Nhập liệu và30 bố cục SX. Đẩy riêng chifaa-next-dev; bằng chứng commit/Vercel/HTTP ghi tại ignored output/entry-compact-release-status.json. Chưa UAT authenticated. Không áp SQL cloud từ công cụ.

## 18/11/2026 — Checkpoint033: nhập liệu gọn và điều chỉnh liên thông

KH-02/05/09/10 và yêu cầu trực tiếp mới nhất: bỏ hàng điều hướng1–9 trùng sidebar, bảng nguồn phát thảo, trường nhập bằng chứng, nút tải lại/CSV trong phạm vi Kho/SX/Nhập liệu và trang Tài sản & khấu hao khỏi điều hướng (URL cũ chuyển về Nhập liệu). Bảng gọn, SVG, lọc ngày/tháng/bộ phận, nút + mở popup một nút Lưu. Sản xuất cũng mở popup, giữ preview kế hoạch và định mức server.

Lương tháng lấy ca công thực tế SX/VP/BH và phụ cấp hiện có. Sửa/xóa từ bảng lương mở các ca nguồn; chỉnh ca đảo bảng lương chưa chi và cho chốt phiên bản mới. Phiếu thu/chi, khoản vay, công nợ, mục tiêu có sửa/xóa bằng hoàn tác và tham chiếu; không xóa lịch sử. Phiếu đã có hàng thu hồi hoặc lương đã chi yêu cầu hoàn tác liên kết trước, kỳ khóa/quyền/idempotency vẫn được kiểm tra.

SQL033 chuyển các dòng quỹ đã lưu từ HTML thành cash_ledger và entry_journal thật, đúng ngày/số tiền/tài khoản nguồn. Chạy lại không nhân đôi và không khôi phục dòng đã xóa. Không bịa doanh thu phân bổ, số dư đầu kỳ, ca công hoặc tồn kho cho những phần nguồn không có giao dịch.

Bằng chứng: npm run verify109/109,94 tables/59 RPCs, typecheck/lint/build đạt. Chrome Nhập liệu50 bố cục +14 popup; Sản xuất30 bố cục, preview/điều chỉnh/hủy/kiểm kê/retry đạt, không JS error/tràn trang. Đã xem ảnh desktop chấm công và popup mobile. Nhập HTML thật hai lần và promote hai lần:132 dòng nguồn,2 vay,29 mục tiêu,33 quỹ; không tạo sales/attendance/stock. Báo cáo ignored output/entry-design/report.json, output/production-design/report.json và output/nhap-lieu-real-data-validation.json. Đây là PostgreSQL nhúng/fixture, chưa phải authenticated cloud UAT.

Còn lại: owner chạy output/CHIFAA_PATCH_NHAP_LIEU_GON_DEV.sql →033_READY, rồi output/CHIFAA_AP_DUNG_DU_LIEU_THAT_DEV.sql →033_DATA_READY. Chưa áp SQL cloud từ công cụ; chỉ phát hành chifaa-next-dev sau xác nhận033, giữ production/main. Dữ liệu có ngày gốc nên cần chọn đúng tháng để xem. Chưa xác nhận toàn bộ báo cáo ngoài phạm vi Nhập liệu.

Owner xác nhận hai gói SQL032 và nguồn đều READY; RPC DEV đã nhận diện và chặn anonymous. Phát hành nhánh DEV với cùng candidate đã kiểm thử, bằng chứng commit/Vercel/HTTP tại output/entry-release-status.json; UAT authenticated vẫn còn.

KH-01..10 trong phạm vi Nhập liệu: thay các màn khung bằng biểu mẫu và chứng từ PostgreSQL; nối bán–phải thu–thu tiền–quỹ, vay/trả vay và phải trả NCC, ca/phụ cấp–lương–chi quỹ; dùng lại Kho/SX/thu hồi hiện có. Thêm journal, quyền nguồn/lương, snapshot/token/chống trùng và khóa kỳ. Tạo gói DEV riêng từ HTML literal:132 dòng nguồn,2 khoản vay,29 mục tiêu,33 dòng quỹ lịch sử chỉ đọc; không bịa giao dịch từ bảng trống, không nhập chồng danh mục.104 tests +50 tổ hợp Chrome; chưa áp SQL cloud. Giới hạn điều chỉnh tài chính sau thu/chi và chi tiết trong docs/standalone/CONNECTED_ENTRY.md/HANDOFF.

## 2026-11-18 — Kế hoạch nối nhu cầu và kiểm kê chung031

KH-01/03/09/10: nhập kế hoạch xem ngay nguyên liệu từ BOM PostgreSQL, tổng theo vật tư/ĐVT, quy đổi đã xác minh và thiếu so tồn. Tách kế hoạch khỏi ghi sản xuất thực tế; kế hoạch không trừ kho. Kiểm kê Kho/Sản xuất dùng chung phiếu đếm, đối chiếu lấy lại chứng từ thay vì nhập lại tồn đầu/cuối. Giữ snapshot, quyền, token và retry. Owner xác nhận031_READY; verify97 tests, Chrome30 tổ hợp, types/lint/build đạt. Chi tiết và giới hạn tại docs/standalone/PLANNING_COUNT_FLOW.md, TEST_RESULTS.md.

## 2026-11-18 — Mặc định một kho nguyên liệu

KH-01/09/10: bỏ Danh mục kho khỏi UI, chuyển URL cũ sang Tồn kho. Tự dùng kho nguyên liệu hiện có cho Kho, Sản xuất và Kiểm kê, không cần chọn. Giữ nguyên ID/chứng từ/lịch sử; không gộp hoặc xóa kho cũ. Không cần SQL; trạng thái thiếu/nhiều kho nguyên liệu được báo rõ. Kiểm thử và phát hành theo TEST_RESULTS.md/`output/default-ingredient-release-status.json`.

## 2026-11-18 — Thu gọn bộ lọc và thao tác Kho

KH-01/09/10: bỏ điều hướng lặp, gom bộ lọc, dải thống kê nhỏ, dòng bảng gọn và số căn phải. Nút Nhập/Xuất/Kiểm kê bằng icon có tên truy cập, tooltip và chú giải; dialog vừa màn hình, focus lượng khi mở. Giữ luồng nghiệp vụ và bảo vệ ghi hiện có. Không cần SQL; bằng chứng kiểm tra và phát hành theo TEST_RESULTS.md/`output/inventory-compact-release-status.json`.

## 2026-11-18 — Gỡ mục Thu hồi & ki-ốt khỏi Kho và sửa lưu loại kho

Theo yêu cầu mới nhất: bỏ liên kết Thu hồi & ki-ốt trong menu Kho; giữ chứng từ/lịch sử nghiệp vụ. KH-04/10. Sửa select danh mục thiếu value làm gửi nhãn tiếng Việt thay mã enum, gây lỗi lưu kho thành phẩm/ki-ốt. Không đổi schema hoặc cần chạy SQL. Kiểm thử theo TEST_RESULTS.md; theo dõi deploy DEV tại `output/warehouse-menu-release-status.json`.

## 2026-11-18 — Bảng tồn kho và nhập/xuất030

KH-01/09/10: nối toàn bộ danh mục vật tư vào bảng tồn theo kho, nhập/xuất/kiểm kê từng dòng, lịch sử và đề xuất mua theo kế hoạch cùng ĐVT. Giữ unknown khác số0 đã kiểm kê; không tạo dữ liệu giả. Tự chọn kho duy nhất/hướng dẫn kho trống, làm mới cache liên thông, token kiểm kê và retry giữ payload/key. Regression kho5 trường hợp và Chrome25 tổ hợp đạt. Owner xác nhận SQL030_READY; RPC live chặn anonymous. Chi tiết `docs/standalone/INVENTORY_WORKSPACE.md`; phát hành DEV và kiểm thử cuối theo `output/inventory-release-status.json`/TEST_RESULTS.md. Chưa UAT authenticated hoặc thêm sửa/đảo riêng phiếu nhập/xuất.

## 2026-11-18 — Hoàn thiện đối soát sản xuất029

KH-01/03/09/10: ghép kiểm kê từ phiếu đếm cuối ngày và các luồng kho đã phân loại, lưu token/snapshot nguồn; giữ đường nhập thủ công có bằng chứng. Điều chỉnh SX sau giao/bán bằng journal và đảo định mức, giữ nguyên tài chính, đối chiếu lượng tốt đủ lượng giao và không đếm đôi phiếu bán liên kết giao. Hủy số lượng nhập sai về0 có xác nhận, lịch sử và số0 rõ nguồn. Sửa tuần qua tháng/năm/ngày trống.87 tests + types/lint/build,30 tổ hợp Chrome đạt. Patch029 tiến tiếp sau028, chủ sở hữu báo SQL Success; không nhập lại dữ liệu hoặc áp SQL cloud từ công cụ. Chuẩn bị phát hành nhánh DEV hiện có; bằng chứng deploy/API ở `output/production-release-status.json`.

## 2026-11-18 — Sản xuất và nguyên liệu028

KH-01/03/09/10: thay các màn khung bằng kế hoạch/SX, nhu cầu, kiểm kê và báo cáo thật. Phân kho đơn duyệt; kế hoạch bổ sung/thay thế có lịch sử; chính/thêm/lỗi và giờ SX/ngày giao/ngày nhập riêng; thay ngày bằng đảo phiếu và đợt mới. Gộp BOM, hiển thị thiếu/quy đổi, chỉ đối chiếu ngày đủ kiểm kê và giữ snapshot kỳ. Thêm quyền/token/idempotency/audit, CSV, khóa retry chưa xác nhận và responsive.81 tests + types/lint/build,30 tổ hợp giao diện đạt. Giao patch DEV028 sau027; chưa chạy cloud/deploy. Chứng từ vật lý đang nhập/dẫn chứng thủ công; điều chỉnh ngày có giao/bán posted và hủy cả ngày về0 còn chặn. Chi tiết `docs/standalone/PRODUCTION_MATERIALS.md`.

## 2026-11-17 — Danh mục công thức theo ảnh chuẩn và nhập sheet nguồn

Hoàn thiện năm mục công thức món, nhân/sốt, cơm chín, bao bì và tổng giá vốn: tìm/lọc/ngày xem, số liệu thật, chi tiết trực tiếp, mở công thức con, tạo/sao chép/sửa thành phiên bản mới, lịch sử, công bố/liên kết món bán và đơn vị riêng mỗi dòng. 027 giữ dòng nguồn chưa rõ, chặn BOM chính thức khi thiếu định lượng/quy đổi và bảo vệ nguồn/giá theo quyền. Chuẩn bị SQL riêng cho21 công thức nháp từ sheet được gửi, giữ dữ liệu gốc/cost tham khảo, không tạo bản sao thử nghiệm trong ảnh, không tự đổi giá danh mục hoặc ghi kho. Đã đối chiếu nguyên tử/replay nguồn cục bộ và kiểm tra responsive5 mục ×5 kích thước. KH-01/03/10/11; chi tiết docs/standalone/RECIPE_CATALOG.md. Chưa chạy SQL cloud; báo cáo nhu cầu/hao hụt theo kỳ vẫn là hạng mục riêng.

## 2026-11-17 — Lưu yêu cầu khách hàng và bắt buộc đọc trước khi code

Tổng hợp chat và ba ảnh vào `docs/standalone/CUSTOMER_REQUIREMENTS_2026-11-17.md` với mã KH-01..KH-10, tiêu chí nghiệm thu và ưu tiên nhu cầu nguyên liệu/đối chiếu kho. Ghi rõ phụ cấp ngày/ca bổ sung phụ cấp tháng; khác biệt doanh thu/thực thu và quy tắc hỗ trợ thu hồi cần đối chiếu quyết định cũ. Thêm AGENTS.md ở gốc và dẫn chiếu trong web/AGENTS.md để mỗi task phải đọc, chọn yêu cầu liên quan và kiểm chứng. Chỉ cập nhật tài liệu, không thay code nghiệp vụ, SQL hoặc dữ liệu cloud.

## 2026-11-17 — Phụ cấp riêng từng tháng, bỏ phụ cấp mặc định

Theo xác nhận chủ sở hữu: lương giờ không chứa phụ cấp; phụ cấp nhập tổng tiền riêng cho nhân viên/tháng, không kế thừa tháng trước. 026 thêm lịch sử điều chỉnh bất biến, quyền payroll riêng, chống gửi trùng/ghi đè và khóa tháng đã chốt. Bỏ trường/cột phụ cấp mặc định, ngừng sao chép mức cũ vào ca mới; dữ liệu ca/lương cũ giữ nguyên. Thu gọn thanh tìm/lọc/ngày xem trên bốn danh mục, tránh ép chữ trong bảng nhân viên. File cập nhật riêng CHIFAA_PATCH_PHU_CAP_THANG_DEV.sql, không nhập lại danh mục, chưa áp cloud.

## 2026-11-17 — Bốn danh mục kinh doanh và nhập nguồn

Điểm bán, món bán, nhân viên và CK có UI/RPC thật: thêm/sửa/ngừng dùng, tìm/lọc/phân trang/ngày xem, giá chung/giá riêng, lương/phụ cấp, liên kết công thức và ma trận CK theo món/ngày. Thêm025 với giá chung và chính sách CK, lịch sử/bằng chứng, khóa version/idempotency, RLS và quyền duyệt. Portal dùng giá/CK cùng nguồn và giữ snapshot đơn cũ. Cost nguồn chỉ tham khảo; thiếu bộ phận/phụ cấp không tự điền giả. Chuẩn bị SQL riêng cho11 điểm bán/11 món/5 nhân viên/121 ô CK;44 dòng trống tên giữ nguồn riêng. Không nhập cloud hoặc ghi phiếu kinh doanh; không sửa63 vật tư/workbook. Chi tiết docs/standalone/COMMERCIAL_CATALOGS.md.

## 2026-11-17 — Responsive điện thoại, tablet và desktop

Thêm bố cục chung cho màn hình nhỏ: tablet dùng menu trượt, khóa cuộn nền và giữ focus bàn phím; desktop 1024px thu gọn sidebar. Form chuyển một cột trên điện thoại, bảng cuộn trong vùng riêng, hộp thoại giới hạn theo chiều cao màn hình và vùng an toàn. Giữ cổng đặt hàng, vai trò và nút SVG trên mobile; bảng đơn hàng portal có vùng cuộn riêng. Không đổi SQL, quyền hoặc dữ liệu.

## 2026-11-17 — Căn giữa icon thẻ thống kê

Sửa CSS chung: kiểu span mô tả đã ghi đè display grid và thêm margin vào ô icon vật tư. Khôi phục grid, bỏ margin/padding và dùng SVG20px ở giữa ô nền. Kiểm tra trình duyệt đo tâm icon trên desktop và bốn thẻ vật tư mobile. Không đổi SQL hoặc dữ liệu.

## 2026-11-17 — Xác minh cơ sở giá, đơn vị và quy cách theo phiên bản

Tách đơn vị tính giá khỏi đơn vị mua/tiêu hao. Thêm phiên bản xác minh bất biến, nguồn gốc, bằng chứng, ngày hiệu lực/ghi nhận và form Admin xem quy đổi đã lưu/lịch sử. Giá suy luận/mâu thuẫn không vào tổng giá vốn; BOM/sản xuất/kho dùng nguồn xác minh theo ngày. Giữ nguyên giá cũ và số liệu đã ghi; chặn relabel đơn vị có lịch sử, đánh dấu cần chuyển đổi/đối chiếu. SQL điều chỉnh 63 dòng giữ ID, không tạo tồn và chạy lại không trùng; 23 mã cần xác minh được tổng hợp trong output/VAT_TU_CHO_XAC_MINH.md. DM/DH sửa về cơ sở giá/kg; TG/RCM/RCC/DAN chờ xác minh. Migration024: 79 bảng,30 RPC. Chưa chạy SQL cloud hoặc thay workbook gốc.

## 2026-11-17 — Việt hóa nhóm và trạng thái danh mục

Biểu mẫu danh mục chung dùng dropdown nhóm với nhãn tiếng Việt, giữ mã nội bộ cho API; trạng thái giá/loại đơn vị/kho/quỹ cũng dùng nhãn tiếng Việt. Bảng gốc 63 dòng mới được người dùng cung cấp có ghi chú Kg khác cơ sở giá đã chuẩn hóa trước đó ở sáu mã. Đang chờ xác nhận giá theo quả/vỉ, kg/túi/chai/can/lít trước khi tạo SQL sửa nguồn; chưa nhập lại hoặc sửa giá/đơn vị cloud.

## 2026-11-17 — Sửa SQL nhập vật tư trên SQL Editor

Người dùng gặp 42P01: bảng tạm chifaa_material_source không tồn tại. Bỏ phụ thuộc bảng tạm/phiên kết nối: JSON nguồn và toàn bộ thao tác nhập nằm trong một DO atomic, giữ hash replay và các guard cũ. Sinh lại CHIFAA_63_VAT_TU_DEV.sql; kiểm tra DO chạy độc lập, nhập đủ 63/41/2/19 và không tạo phiếu kho. Không đổi schema/UI, chưa chạy SQL cloud.

## 2026-11-17 — Danh mục 63 vật tư, quy đổi và tiền Việt

Thay màn vật tư bằng bốn chỉ số, tìm/lọc/phân trang, bảng giá/tồn/quy cách và hộp thoại sửa theo ảnh tham chiếu. Thêm cài đặt quy đổi theo vật tư và kiểm kê thật qua snapshot/version hiện có. Migration 023 bổ sung metadata nguồn, material_catalog và save_material; lưu vật tư/giá atomic, kiểm tra quyền hiện tại, chống gửi trùng, giữ lịch sử giá và chặn đổi đơn vị khi đã có lịch sử. Định dạng tiền Việt cho ô nhập giá/thu tiền, bảng vật tư và giá vốn công thức, giữ chính xác bigint/decimal.

Đã chuẩn bị hai SQL trong output ignored: CHIFAA_PATCH_MATERIALS_DEV.sql rồi CHIFAA_63_VAT_TU_DEV.sql. Nguồn 63 mã được giữ riêng; kiểm tra PostgreSQL cục bộ cho đúng 63/41/2/19, phân biệt giá 0 và NULL, không tạo phiếu kho từ tồn tham chiếu, ba tỷ lệ chưa xác nhận vẫn unverified và chạy lại không ghi trùng. Chưa thực thi SQL trên Supabase cloud. Không dùng bootstrap cài mới cho DEV hiện có.

## 2026-11-17 — Cấp Admin đầu tiên có kiểm soát

Sidebar refinement: aligned rows, softer group styling, readable section labels, fixed transparent branding/account area and independently scrolling navigation. Preserves menu order, SVG icons, permissions, portal and route targets.

Shared UI feedback: skeleton/orbit loaders and request activity, top-right deduplicated toasts, custom CHIFAA SVG icons, neutral stat tiles and consistent action dialogs. Removed redundant banners; preserved important field guidance, permissions, financial guards and all SQL workflows. Local verification passed; cloud authenticated UAT remains separate.

Login: replaced the previous compact design with the supplied navy/light split, official CHIFAA branding, capability list, white outlined Google sign-in card, security note and responsive mobile header. Added pending submit feedback while retaining OAuth action, errors and portal routing. Production build and 47 tests passed; actual Next login browser checks passed seven widths. No schema/data changes or authenticated cloud sign-in test.

Đối chiếu dự án cũ theo yêu cầu mới: runtime menu đúng src/client/navigation.js + src/shared/schema.js (7 nhóm/37 mục), bỏ nhóm tự thêm Quản trị & tiện ích, Ki-ốt trong Kho, Orders trong Khách hàng, Admin/Nhật ký trong Quản trị hệ thống, tài sản trong Nhập liệu. Cấu hình phụ chuyển thành context tabs; giữ Portal/font. Thêm ActivityLog đọc audit_logs qua RLS/phân trang. Port Ki-ốt migration021: lô từ sales_lines posted, approve/receive/reject/sell/undo, source/version/period guards, quantity locks, ghi sales/debt/receipt/allocation/cash atomic, hoàn tác chặn linked payments, COGS null. 022 sửa 5 probe audit (3 null version, null approval, aggregate plan capacity) và thêm save_catalog bank_accounts với khóa kind khi có lịch sử. 22 migrations/78 bảng/26 RPC. 47 tests + types/TS/lint/build đạt; Chrome fixture 37 menu + 4 configuration routes và 6 mobile/dialog Ki-ốt/quỹ đạt; 15 test tham chiếu legacy trên mock đạt. Không gọi Apps Script/Sheets runtime, không nhập dữ liệu lịch sử, KHÔNG áp SQL cloud từ công cụ. Chạy web npm run db:kiosk-update sinh output/CHIFAA_PATCH_KIOSK_DEV.sql (021+022, SHA256 aef329d3803ccbe5661d5c30b1e3617dd4f482618a759ac7fc660d1829aab3c8). Owner chạy file này trên DEV hiện có, không chạy lại bootstrap. Đã test giữ record hiện có, guard replay và rollback toàn bộ patch. Chưa UAT authenticated/concurrency cloud. Toàn bộ chức năng cũ CHƯA chuyển đủ, đặc biệt NEW/APPEND/CORRECT, nguồn sales UI, tài sản/lương/report/backup/session. Chi tiết docs/standalone/LEGACY_PARITY.md; bằng chứng output/legacy-kiosk-verify.txt, legacy-kiosk-design-check.txt, legacy-reference-workflows-tests.txt.


Nâng cấp trình bày theo yêu cầu mới: Be Vietnam Pro tự phục vụ (400/600/700, dấu tiếng Việt), navy–cam rõ hơn, thang chữ/khoảng cách/card/bảng/form đồng nhất, focus bàn phím, input mobile 16px. Giữ Cổng đặt hàng trên desktop và mobile. 37/37 tests + types/TS/lint/build đạt; Chrome fixture 32 route và 5 màn mobile đạt, xác nhận font thực sự tải. Đây là kiểm tra giao diện cô lập, không phải UAT cloud hoặc chứng nhận chất lượng. Không thay nghiệp vụ, schema hoặc dữ liệu. Chi tiết docs/standalone/UI_REFERENCE.md; log output/ui-polish-verify.txt và ui-polish-build-final.txt.


Giao diện phác thảo: đã áp style gốc có scope, sidebar 5 nhóm/32 mục, bố cục danh mục/tổng quan/công thức và bố cục chờ backend. 37/37 tests, types/TS/lint/build đạt; Chrome fixture kiểm tra 32 route desktop và 5 drawer mobile, không lỗi JavaScript/tràn ngang. Chưa nghiệm thu pixel 100%, chưa UAT authenticated cloud. Các editor kho/sản xuất/kiểm kê vẫn còn khác cấu trúc phác thảo; phân hệ chờ backend khóa thao tác. Chi tiết docs/standalone/UI_REFERENCE.md. Không đổi migration hoặc nhập dữ liệu thật.


Thêm công cụ tạo SQL cấp Admin theo email chủ sở hữu đã xác nhận; kiểm tra Auth duy nhất/đã xác minh, chỉ owner SQL Editor, giữ deny overrides, chặn khi đã có quản trị và ghi audit một lần. Không tạo endpoint tự nâng quyền. 35 tests + TypeScript/lint/build đạt; file SQL chưa chạy trên cloud. Xác minh Google đã bật, callback online không còn thiếu APP_URL.

## 2026-11-17 — Kiểm tra bản DEV online

Người dùng báo SQL khởi tạo thành công và Vercel Ready. Kiểm tra domain chính chifaa-combine.vercel.app mở trang login, chặn app/portal anonymous bằng redirect. Xác định APP_URL còn thiếu (callback503) và Google provider chưa bật; chưa xác nhận đăng nhập hoặc nghiệp vụ cloud. Không sửa runtime, chạy lại bootstrap hay nhập dữ liệu thật.

## 2026-11-17 — Chuẩn bị triển khai DEV online

Thêm cấu hình Vercel cho Next.js, loại file env khỏi CLI upload và công cụ đóng gói 20 migrations thành một SQL transaction cho Supabase SQL Editor. Test cài mới, chống chạy lại và rollback khi lỗi; 33 tests, TypeScript/lint/build đạt. Đã kiểm tra Auth Supabase DEV phản hồi 200, schema chưa có; chưa chạy migrations cloud hoặc deploy Vercel. Có hướng dẫn online không yêu cầu người dùng chạy localhost.

## 2026-11-17 — Kiểm kê có kiểm tra xung đột

Thêm bảng nhập kiểm kê theo trang, snapshot tồn/version và lưu điều chỉnh kho cùng giao dịch. Bắt buộc token phiên bản, từ chối số đếm không hữu hạn, kho không hợp lệ; giữ số 0 và chống ghi trùng khi thử lại. 31 tests, TypeScript/lint/build đạt. Thêm hướng dẫn Supabase DEV; chưa kết nối cloud.

## 2026-11-17 — Standalone P2 editor/version/giá

Thêm form giá/quy đổi, 7 danh mục và editor công thức với tạo phiên bản sửa, công bố và xem giá vốn. 23 RPC, 19 migrations, 30 tests; TypeScript/lint/build đạt. Quyền xác minh độc lập quyền tạo; chặn công bố món không phép và công thức con chưa có hiệu lực. Giữ giá/BOM lịch sử, giá chưa biết trả null, hiển thị VND bằng BigInt. Chưa deploy cloud hoặc nhập dữ liệu thật; phần còn thiếu ở FEATURE_MATRIX.

## 2026-11-17 — Standalone checkpoint bảo mật/hiệu năng/UX

13migrations/77tables/21RPC,22tests. Thêm UI sản xuất/nhập-xuất, dropdown tham chiếu, kiểm tra quyền khi focus, invalidation cache theo module, public-shell PWA/nháp whitelist và UUID staging CLI. Chặn lộ lương qua audit, ghi đè verified prices/quy đổi lịch sử. RLS InitPlan giảm p95 local10.000rows từ370,72 xuống13,47ms; chưa đo cloud/concurrent. Root scripts mặc định chạy Next. Chưa deploy/import thật; các workflow chưa xong được ghi riêng trong FEATURE_MATRIX.

## 2026-11-17 — Standalone workflows PostgreSQL

Thêm RPC/test BOM/yield/publish/cycle, sản xuất+snapshot+xuất kho, kiểm kêđiềuchỉnh, kỳclose/reopen với advisorylock, Portal scope/serversideprice/orderstatus/idempotency/linkplan không cộngtrùng. Thu nợcũ→allocation/cashkhôngrevenue; lãi nhập tay; chấm công qua ngày và pay snapshots riêng RLS payroll.16tests PostgreSQL đạt;77publictables,11migrations. UI Portal/duyệtđơn/Admincheckbox hoạt động quaRPC khi cấu hìnhDEV. Chưa có cloud, màn hình sản xuất/tài chính/công thức còn xây tiếp, không chốt completion.

## 2026-11-17 — Standalone P0/P1

Theo yêu cầu mới, tạo ứng dụng độc lập web/ (Next App Router/React/TypeScript/Tailwind/Supabase/TanStack Query), không thay runtime cũ hoặc ghi Google. PostgreSQL migrations từ DB trống:76bảng, RLS, permissions, idempotency/version/audit, catalog+recipe/BOM+admin RPC; official logo, /app /portal, catalogUI và Dashboard aggregate.6tests PGlite/TypeScript/lint/build đạt. Chưa có Supabase DEV nên cloudAuth/Storage/Realtime và nghiệp vụ còn lại chưa nghiệm thu. Không deploy/nhập dữ liệu thật.

## 2026-11-17 — Chuẩn hóa thông điệp ký RPC-v2

Đã lên haiDEV@36, readback5file khớp, giữ quyền/URL/schema; chờ người dùng xác nhận preview. Không nhập dữ liệu Google.

Sau khi người dùng xác nhận lỗi chữ ký còn trên35, chuẩn hóa nội dung HMAC thành ASCII với phiên bản có prefix, chọn UTF-8 rõ ràng ở backend. Bản34 chỉ bảo toàn wire JSON nên chưa chứng minh giải quyết lỗi. Thêm thông báo phân biệt checksum nội dung khớp/thay đổi, không tiết lộ dữ liệu/khóa và không thay thế HMAC.290localtests/syntax91/build; chưa nghiệm thu hosted, không nhập dữ liệu.

## 2026-11-17 — Tải thư viện Excel nguyên văn

Đã lên haiDEV@35; readback5file khớp, manifest/quyền không đổi. Không nhập hay sửa dữ liệu Google.

Sửa lỗi “HTML không đúng định dạng” khi tải mẫu/xuất/nhập Excel: publicAsset_ dùng HtmlTemplate.getRawContent thay vì HtmlOutput.getContent cho raw JavaScript. Không thay ExcelJS, nội dung thư viện, hash kiểm tra hoặc dữ liệu nghiệp vụ.288tests/syntax91/build đạt; kiểm thử thư viện thật qua endpoint tới tạo sheet mẫu, chưa xác nhận download Google browser.

## 2026-11-17 — Bảo toàn nội dung RPC đã ký

Đã triển khai hai DEV@34 và đọc lại đủ5file khớp. Chưa nhập dữ liệu Google và chưa nghiệm thu sửa lỗi trên trình duyệt thật.

Gửi yêu cầu có chữ ký dưới dạng JSON ASCII, tránh cầu nối RPC tuần tự hóa lại từng trường trước khi backend kiểm tra. Server nhận cả JSON và đối tượng client cũ, từ chối JSON sai cấu trúc/quá lớn. HMAC, phiên, nonce và phân quyền giữ nguyên. Thêm kiểm thử Unicode/CRLF/số thập phân/tamper/replay/RBAC;287tests/syntax91. Lô91bản ghi chỉ thử trong mock, chưa ghi Google; cần xác nhận lại lỗi thực tế sau rollout.

## 2026-11-17 — Hệ thống đơn vị và cơ sở giá

Đã lên haiDEV@33, source da46387, readback5file khớp;285tests/syntax90. Không import dữ liệu hoặc thay file gốc/quyền Google. Bàn giao docs/UNIT_SYSTEM.md.

Tách package, purchase unit, usage/standard unit, original price and price basis trong provenance journal. Dùng chung cho cost/demand/inventory/counts/reports, không giả định mật độ hoặc giá bao gói; min/conversion trống được giữ. Admin có màn hình xác minh và source; guard đổi đơn vị đã có lịch sử. Import ghi provenance cùng transaction. Đã đọc2Excel gốc hashkhôngđổi;285tests/syntax90/build đạt; candidate chuẩn bị rollout DEV, không import dữ liệu thật.

## 2026-11-17 — Chuẩn bị dữ liệu cũ, chưa ghi Google

Nhận thêm bảng vật tư: parser và mapping giữ mã Unicode phân biệt, min theo đơn vị mua đổi sang đơn vị dùng, giá trống khác0, ô lỗi tồn chỉ lưu nguồn. Chuẩn bị lô gộp57bản ghi;279tests/syntax87;30vật tư/16nhóm công thức chưa đủ thông tin giữ staging. Chưa đọc/ghi Google hoặc đổi DEV32.

Thêm công cụ chuẩn hóa TSV công thức/catalog JSON, ánh xạ mã importer và giữ riêng dữ liệu thiếu/mâu thuẫn. Không tự điền giá0, gộp mã vật tư hoặc sinh giao dịch lịch sử.276tests/syntax85 đạt; lô22bản ghi đã qua preview/apply mock, chưa đọc/ghi đích thật. Dữ liệu nguồn riêng nằm trong output ignored. DEV32 không đổi.

## 2026-11-17 — Master DEV32,273kiểm thử local

M09 bổ sung: giữ trạng thái Chưa đủ dữ liệu cho giá vốn/lợi nhuận thiếu nguồn hoặc giá vốn ki-ốt chưa chốt; đơn giá nhập tùy chọn để trống. Batch cấu hình theo RPC, poll60s/focus, giữ fresh phiên/nonce/version; Properties calls mẫu31→5/59→12/64→9 trong mock. Backup hiện rõ trạng thái kiểm chứng. Source7f3bf88, chưa Google UAT.

Thêm chuỗi thu hồi→thực nhận→bán/hoàn tác ki-ốt; nhập mới/bù/bổ sung/điều chỉnh có preview/diff và giao dịch nguyên tử; liên kết đơn duyệt với kế hoạch hiện có. Bổ sung bảo mật phiên bền qua cache eviction, cảnh báo/quản lý phiên, ngân sách OAuth, bỏ lock lúc Google HTTP; kiểm tra nguồn/schema và backup có dấu kiểm tra. Sửa năng suất tổng/đạt, cột báo cáo, tỷ lệ hao hụt, chính xác tồn nhỏ và phụ cấp/ca trùng từ Sheets. Tối ưu index/cache API mới và tổng hợp lương Dashboard. Hai deployment DEV32/readback5file khớp; Google/ACL/visual/concurrency UAT còn chờ. Chi tiết docs/MASTER_RESULT_2026-11-17.md; không thay workbook gốc hoặc dữ liệu nghiệp vụ.

## 2026-11-16 — Styled Excel downloads

- Replace CSV output with real .xlsx, Vietnamese headers, CHIFAA title/source, frozen headers, filters and typed dates/numbers.
- Excel import template + instructions, read-back through existing preview/validation; retain legacy CSV/JSON input.
- Local embedded ExcelJS4.4.0, loading feedback, no CDN/data upload; 185tests/syntax52/build pass. Hosted/desktop visual UAT pending.

## 2026-11-16 ? Close verified login popup sooner

- Main window attempts popup.close immediately when oauthFinish issues a verified session, before session persistence and Sheets bootstrap.
- 177tests pass; popup test verifies close-before-bootstrap order. Browser sandbox/COOP may still block closing; hosted result not yet verified.

## 2026-11-16 ? G04 source validation

- Detect invalid permitted source rows beyond bootstrap page200; block reports and selected linked financial/stock writes without replacing raw errors with0.
- Validate checkbox/deletion cells before coercion; repeated scans retain invalid findings and record an unverified Sheet editor.
- 177 local/mock tests, syntax50/build pass; no schema change, Google UAT still pending. See docs/SOURCE_QUALITY.md.

## 2026-11-16 - Logic audit (no deployment)

- Reviewed current DEV14 logic; documented four locally reproduced data/payroll/report issues and a financial-page permission/display wiring issue.
- Added local-only audit reproducer and detailed completeness report; corrected outdated task/UAT/parity status.
- Existing121 tests still pass, syntax34 passes; these gaps are not proof of completed business acceptance. Live DEV remains14; no business rules or Google data changed.

## 2026-11-16 - DEV version 14

- Replace JSON account permissions with grouped sidebar-page/action checkboxes, group selection, existing-user editing and readable summaries.
- Add optional _routes metadata for explicit page visibility, source-read dependency disclosure and strict server validation; retain module/action authorization and legacy account compatibility.
- 121 tests pass and desktop/narrow layouts reviewed; both active DEV URLs updated to verified version14. No live account/workbook changes performed.

## 2026-11-16 - DEV version 13

- Polished responsive navy/orange login card and branding.
- Initial HTML now shows a dedicated branded loading screen; hide login during session restoration and bootstrap, with connection errors/Retry on the loading screen.
- 115 tests pass and local desktop/narrow Chrome layouts reviewed; both active DEV URLs updated to verified version13.

## 2026-11-16 - DEV version 12

- Request centered 520x680 Google OAuth popup on normal login click instead of default new tab.
- Preserve opener detachment, blocked-popup fallback, duplicate-click guard and best-effort close after signed bootstrap.
- 113 tests pass; both active DEV URLs updated to verified version12. Browser-controlled Google popup closure remains to confirm.

## 2026-11-16 - DEV version 11

- Restore unexpired signed application sessions after page reload using IndexedDB and non-exportable CryptoKey; keep business records in RAM.
- Recheck server session and current permissions before restoring workspace; clear on logout/revocation/expiry and preserve retry on network failure.
- 112 tests and real local Chrome reload/key persistence test passed; both active DEV URLs updated to version11. Hosted Google iframe reload confirmation remains pending.

## 2026-11-16 - DEV version 10

- Added 30-second per-user/permission bootstrap cache with forced fresh refresh and fail-safe Sheets fallback.
- Added contextual spinners and admin/audit skeletons; preserve displayed data during sync and reject stale route responses.
- Prevented overlapping sync; batch expired replay nonce cleanup and optimize duplicate-ID checks.
- 107 tests passed; both active DEV URLs updated to verified version10. Real Google latency/UAT remains pending.

# Changelog

## 0.2.0-dev — 2026-11-15

Thay GIS iframe + verifier Node bằng OAuth code/PKCE, callback `/exec`, back-channel Google UserInfo trong Apps Script. Giữ `_Users`, RBAC, audit, phiên Admin đơn; bổ sung HMAC với khóa RAM không export được và nonce ledger `_AuthRequests`, DEV workbook guard, thu hồi phiên khi đổi role/khóa tài khoản. Không đổi schema nghiệp vụ hoặc các route. Xóa service verifier khỏi source/package. Thêm hướng dẫn Cloud/OAuth/deploy và biên bản UAT hai tài khoản. Kiểm thử local không thay thế nghiệm thu Google DEV thật.

## 0.1.1-dev — 2026-11-15

Sửa cú pháp logical assignment `||=` trong payroll mà Apps Script editor của người dùng từ chối ở dòng 162. Thay bằng biểu thức tương đương, thêm kiểm thử chống tái xuất hiện trong backend. Cần chép lại dist/Code.gs và bật manifest V8 trong project Google; chưa kiểm thử trực tiếp runtime Google.

## 0.1.0-dev — 2026-11-15

Khởi tạo từ đầu vào được cung cấp, giữ phác thảo và logo gốc. Thêm logo navy chỉnh nét, nền tảng Apps Script/SPA, schemas, nghiệp vụ cơ bản, phân quyền/phiên, giao dịch/đồng bộ, portal riêng, importer, verifier, checks/tests và tài liệu. Chưa triển khai lên Google, chưa hoàn tất nghiệm thu nghiệp vụ hay tương đương toàn bộ phác thảo.
# DEV update — 2026-11-16

- Sidebar khôi phục nhóm đóng/mở, SVG, nhánh con, badge vật tư và trạng thái chọn theo phác thảo; vẫn lọc theo quyền.
- Phiếu mới tự điền snapshot giá/chiết khấu, lương/bộ phận/phụ cấp từ danh mục; loại công thức theo trang đang mở. Không sửa snapshot bản ghi cũ.
- Callback Google có giao diện xác nhận, nút đóng và hướng dẫn đóng thủ công; bỏ lời khẳng định chắc chắn auto-close sau phản hồi thực tế của người dùng.
- 95 kiểm thử đạt; đã kiểm tra ảnh local desktop/mobile. Đã triển khai version 6 lên hai URL DEV đang dùng; chưa nghiệm thu đầy đủ chức năng phác thảo hoặc hai tài khoản Google thật.

# DEV session fix — 2026-11-16

- Version 7: Admin xác minh Google lại có thể thay phiên cũ của chính tài khoản đó sau khi đóng tab; khóa ký cũ bị xóa và phiên cũ bị thu hồi. Không cho Admin khác chiếm phiên.
- Mở lại/tải lại vẫn cần xác minh Google vì khóa phiên chỉ lưu trong RAM. Không lưu token vào browser storage.
- 98 kiểm thử đạt; đã triển khai lên hai URL DEV hiện dùng. Kiểm thử đăng nhập lại trên trình duyệt thật đang chờ người dùng xác nhận.

# DEV logo update — 2026-11-16

- Version 8: dùng logo gốc mới do người dùng cung cấp, tách nền thành PNG trong suốt; bỏ logo bạc/nền navy cũ khỏi build.
- Thay tại đăng nhập, sidebar, Portal và bản xem trước; generator workbook dùng asset mới cho template tạo về sau. Không thay dữ liệu Sheets đang dùng.
- Đã kiểm tra alpha, ảnh trên nền xanh/trắng, build và 28 file JavaScript; triển khai hai URL DEV hiện dùng.

## 2026-11-16 — Chiến lược kinh doanh theo phác thảo (DEV v15)

- Làm lại màn hình riêng: tiêu đề xanh đậm, chọn ngày/tuần/tháng/quý/năm, 4 KPI, ưu tiên điều hành, 8 khối phân tích và bảng điểm bán/món.
- Dùng dữ liệu Sheets đã cấp quyền; biểu đồ xu hướng, hòa vốn, xếp hạng, phân bổ doanh thu, 12 tháng và kịch bản 30 ngày. Không dùng số mẫu hoặc coi hàng trả là hàng hủy.
- 127 test đạt; kiểm tra desktop/điện thoại 390px. Đã cập nhật hai URL DEV hiện có lên v15, không đổi dữ liệu hoặc backend. Hướng dẫn và giới hạn tại docs/CHIEN_LUOC.md; Google UAT còn chờ.

## 2026-11-16 — Rà soát kết nối và toast góc phải (DEV v16)

- Thêm toast thành công/lỗi/cảnh báo/thông tin, nút đóng, gộp trùng, tối đa 4 thông báo; tự ẩn và tạm dừng khi hover/focus. Hiển thị và tương tác được trên dialog bằng popover.
- Nối vào lưu/đảo/duyệt/xóa, cập nhật quyền/thu hồi phiên, đồng bộ, CSV, đăng nhập/đăng xuất, mất/kết nối lại và đơn Portal. Giữ lỗi tại chỗ; TIMEOUT/NETWORK là cảnh báo. Không spam thành công khi sync nền.
- Rà soát 36 route/RPC/hàm bảo trì; thêm docs/KET_NOI_CHUC_NANG.md. Chạy lại audit tái hiện các lỗi nghiệp vụ còn mở, không thay quy tắc kế toán hoặc dữ liệu.
- 132 test đạt, syntax39 và build đạt; Chrome desktop/390px xác nhận toast trên dialog có thể tương tác, không tràn ngang.

## 2026-11-16 — Nối 7 nhóm nghiệp vụ — DEV phiên bản 19

- Hai link DEV hiện có cùng chạy phiên bản 19; đã đọc lại bốn file từ Google và đối chiếu với bản build đã kiểm thử. Chưa khởi tạo bảng mới/chạy UAT Google thay người dùng.

- Sản xuất tự xuất nguyên liệu và snapshot giá vốn, kiểm kê tự điều chỉnh tồn; đảo nguồn hoàn tác theo lô, chặn hồi tố qua kiểm kê. Khóa/mở kỳ có lý do và kiểm tra backend.
- Portal có lịch publish/import/trả trạng thái, tạo workbook/thư mời và khách tra cứu đúng thư mời; dự án/URL Portal và lịch Google thật cần cấu hình.
- Phân bổ thanh toán theo nợ và thu nợ cũ không cộng quỹ hai lần; chặn trả vượt. Lãi vay tự nhập số tiền theo kỳ theo yêu cầu người dùng, xem trước/lập chi/chống trùng kỳ; không tự tính theo lãi suất. Lương–thưởng chốt tạo chi, snapshot/in lại/hoàn tác, chặn sửa chấm công đã chi.
- Màn hình Admin backup riêng tư/restore bản mới/CSV–JSON import có mẫu/xem trước/recovery; journal chunk có hash cho lô lớn. Phân trang server, lazy chunk cho báo cáo và CSV đầy đủ, mẫu in phiếu/lương/báo cáo.
- Ô Phiếu liên kết cấp ghi-only, không tự mở sổ quỹ/kho; backend chặn ghi trực tiếp sổ không được chọn. Giữ OAuth/RBAC/chữ ký/replay và DEV-only, không đổi cột nghiệp vụ hoặc ACL workbook.
- 164 test đạt; thử 5.101 dòng, Portal hai workbook mock, lương snapshot lớn/chunk và Chrome desktop/390px/mẫu in. Lãi nhập tay kiểm tra bằng DOM/API. Google UAT hai tài khoản, kích hoạt thực tế và dữ liệu legacy còn chờ. Hướng dẫn: docs/NGHIEP_VU_LIEN_KET.md.

## 2026-11-16 — Sửa timeout khi khởi động

- Tách thông báo tải/xác thực khỏi trạng thái ghi chưa rõ; giữ khóa phiên khi lỗi mạng để thử lại, không tự ghi lại phiếu.
- Bootstrap chờ tối đa 90 giây thay vì 25 giây; xác thực/kết nối thông thường 60 giây, thao tác bảo trì 180 giây. Spinner vẫn hiển thị khi chờ.
- Backend dùng lại một handle workbook trong từng RPC, giải phóng ở cả nhánh thành công/lỗi; không cache danh tính hay bỏ kiểm tra quyền.
- 166 kiểm thử đạt, syntax47 và build đạt. Chưa đo độ trễ trên Google bằng trình duyệt thật.

## 2026-11-16 — Giao diện quản trị đồng bộ — DEV phiên bản 21

- Hai link DEV hiện có đã cập nhật phiên bản 21; bốn file đọc lại từ Google khớp bản build đã kiểm thử.

- Thiết kế lại đăng nhập với nhận diện gọn, ô tài khoản rõ, nút Google nền trắng và biểu tượng bốn màu. Giữ nguyên xác thực và lưu phiên.
- Thêm theme dùng chung cho ứng dụng và Portal: chữ dễ đọc, cam có tương phản tốt hơn, sidebar/header gọn, form/dialog/bảng/báo cáo/thông báo nhất quán; số liệu căn phải và tabular.
- Có breakpoint desktop/tablet/mobile và focus bàn phím; không tải font/CDN ngoài, không thay đổi mẫu in. Chi tiết tại docs/GIAO_DIEN.md.
- 166 test, syntax47 và build đạt, CSS parse đạt. Không có trình duyệt kết nối để review hình ảnh mới; nghiệm thu thiết kế thực tế còn chờ.

## 2026-11-16 — Audit bộ yêu cầu đầy đủ, T00/T01

- Lưu nguyên ba tài liệu và SHA256, tách13chuyên đề. Tạo matrix78REQ, gapsP0/P1/P2,28quyết định, kiểm kê36route và báo cáo93ca acceptance.
- Baseline166test đạt, syntax47/build đạt; fresh remote HEAD đọc lại khớp DEV21. Không thay Google data/ACL/trigger/deployment trong audit.
- Auth owner/code/PKCE có code/mock, gate hai Gmail/ACL vẫn BLOCKED_GOOGLE_UAT; không báo Done vì chỉ có giao diện/mock.
- Người dùng xác nhận base net revenue trước chi phí cho Food cost32,2%/SX15%, hỗ trợ thu hồi là chi phí riêng, phần điểm chịu phải trả sau chiết khấu. Task kế tiếp sửa shared formula và tests.

## 2026-11-16 — D01/D02/D03: thống nhất doanh thu thuần và trần lương SX

- Net = bán + phần điểm chịu sau chiết khấu, trước chi phí; thu hồi/chi khác hạch toán riêng một lần. Tiền thu/thu nợ cũ không đổi net; thiếu/invalid không ra0.
- Food cost32,2% và SX15% dùng chung net trên report/targets/Strategy. Dư địa labor không trừ COGS, cần đủ nguồn/kỳ và đạt kế hoạch. Giữ cột dữ liệu cũ, không migration khi chỉ đổi read-model/label.
- Thêm4test cross-model, tổng170đạt; syntax49/build đạt. Returns/kiosk/AR và Google UAT còn mở; xem matrix/gap/decisions, không bật báo cáo chính thức.

## 2026-11-16 — Checkpoint yêu cầu / DEV22

- T00commitba0ad6c; source3896256 build/test170đạt từ gitarchive. File yêu cầu byte gốc khớp hash trong archive.
- Hai link DEV22 đã đọc lại4file và đối chiếu; giữURL, không data/schema/ACL/trigger writes. Không cần chạy setup cho thay đổi công thức read-model này.
- Auth haiGmail/ACL và legacy import vẫn blocked theo gate; checkpoint, matrix và93caacceptance không được đánh dấu nghiệm thu bằng testmock.


## 2026-11-17 — Performance final local validation

- 210tests, syntax58/build và bundle/runtime hash/logo/offline preview checks đạt. Thêm benchmark client40lượt/cỡ, trạng thái lưu/ACK và cách ly8tài khoản; sửa invalidation cache khi chỉ thay workflow.
- Mock lớn: lưu vật tư59→11getValues; sửa ô trực tiếp95→3; Index3,58→1,03MB. Không coi thời gian mock là Google SLA. Báo cáo đầy đủ, rủi ro đồng bộ và hướng dẫn deploy5file tại docs/PERFORMANCE_2026-11-17.md.
- Google/browser/concurrent UAT và cài trigger mới chưa thực hiện. Theo dõi phiên bản DEV cuối tại HANDOFF.md.

## 2026-11-17 - Performance PERF01/02 (local)

Scoped mutation dependencies, request-only reads, batch effects/audit/journal, module versions and safe read guard. 190tests pass; measured mock evidence and next phases in docs/PERFORMANCE_2026-11-17.md. Not deployed.

## 2026-11-17 - Performance PERF03-05 (local)

Lazy shell, scoped cache, aggregate dashboards/strategy, windowed exports, incremental onEdit/reconciliation, RAM router/read dedupe and pending/ACK handling. Shared logo and on-demand verified public Excel runtime reduce initial HTML. 206tests pass, Google/browser UAT pending.


## Performance DEV27 verified rollout - 2026-11-17

Source checkpoints7e93fa9/662ec7d/d3e45e8/7cff3c6. Fresh remote-before-performance backup matched26. Google initially rejected shared Strategy logical assignment; changed to equivalent conditional, added Apps Script syntax guard and reran210tests/syntax58/build successfully. Push5files succeeded; exact version27 readback matches Code/Index/Portal/ExcelRuntime bytes and manifest semantics. BOTH existing DEV app/callback deployments confirmed@27, historical@2 unchanged. No schema/setup/business data/ACL/trigger writes. Admin still needs to click "Cai lich scan, backup va Portal" in Nhat ky & dong bo to install incremental schedule. Real Google/browser/OAuth/concurrent-user latency unverified because no connected browser; do not mark PERF06 fully accepted. Full before/after metrics, changed files, risks and UAT steps: docs/PERFORMANCE_2026-11-17.md. Preserve unrelated pre-existing dirty files.


## Data loading follow-up Task1/2 - 2026-11-17

New pasted user task read fully. Baseline per-module and three-year period fixtures captured output/data-loading-before.json. Implemented chunked module index and bounded period/page reads, lookup/record APIs, optional versioned protected DEV-only report snapshots;216tests pass. Details docs/DATA_LOADING_2026-11-17.md. No Google/browser measurements (CUA inventory empty), no deployment yet (DEV27 remains live). Next frontend lazy lookups/recipe details, payroll/stock aggregates, queue/SWR, final benchmarks and DEV readback. No original workbooks edited.


## Data loading follow-up Task3-8 local checkpoint - 2026-11-17

223tests/syntax63/build/bundle/runtime hash/offline preview pass. Connected compact lookup + deferred recipe details, monthly/department payroll and paged inventory summaries, explicit RAM SWR/as-of status, read queue2 total/1 background with foreground priority and writes bypass. Task3/5 intermediate216tests passed; task7 regression222 and final index5000 test223 pass. Versioned report snapshots are owner-protected, optional DEV-only auto-create,128slots; no business history changes. Index uses compact tuples, Unicode-safe chunks, same-request cells reuse and fresh selected rows. PERFDIAGNOSTICS opt-in separates open/getValues/decode/JSON/server/transport-queue timings. Mock week-next read110085->855cells; Dashboard cache-eviction405241->205cells/41->5getValues. Cold source reads remain; exact limits and all-module evidence docs/DATA_LOADING_2026-11-17.md. Google/browser/2-5-8 concurrent accounts UAT still unavailable, not accepted. Fresh remote-before-data-loading backup matches verified27; deployment pending this entry. Preserve unrelated dirty files.


## Data loading report coverage completion - 2026-11-17

Added aggregate/snapshot/pagination for cost, demand and variance too, using shared domain functions and preserving source gates; no history download to browser to render these reports. Added parity regression;224tests/syntax63/build and final bundle syntax pass. Final metrics refreshed in docs/DATA_LOADING_2026-11-17.md with all five period-summary endpoints. Cold source dependencies remain complete for accuracy. Source HEAD uploaded once as candidate only, deployments still27 until final readback.


## Data loading DEV28 verified rollout - 2026-11-17

Source28604a7/ef30f54. Fresh backup matched27; exact28 readback matches5files (manifest semantic). BOTH existing DEV callback/app deployments confirmed@28; historical@2 unchanged.224local tests,syntax63/build/bundle/runtime hash/offline preview pass. No original workbook/business data/ACL/trigger/setup writes. DEV-only _ReportSnapshots may auto-create as a protected disposable cache after first authorized Admin report; no setup rerun. Rollback both IDs to27 if needed. Real Google/browser/2-5-8user UAT still pending (empty CUA inventory), not accepted from mocks. See docs/DATA_LOADING_2026-11-17.md for actual bottlenecks, per-module before/after, cold-read limits and next tests. Preserve pre-existing unrelated files.


## MASTER M00 audit checkpoint - 2026-11-17

Full new master request preserved docs/MASTER_REQUEST_2026-11-17.md. Baseline224tests pass; repository document inventory/hashes output/master-repository-inventory.json. Existing auth/performance DEV28 not restarted. Created required DECISIONS_REQUIRED.md, TEST_RESULTS.md, PERFORMANCE_REPORT.md, DEPLOYMENT_GUIDE.md and docs/MASTER_AUDIT_2026-11-17.md, with M01-08 backlog. M01 next: OAuth rate guard/no network under global lock, session metadata and alert UI. Google/legacy/policy blockers remain explicit. Existing unrelated dirty files retained; no source workbook/ACL/Google data writes.


## MASTER M01 - 2026-11-17

Implemented persistent global OAuth-start budget (default30/minute; config10..120), short callback state locks with Google HTTP outside the global lock, optional client-declared device hints/server lastSeen, Admin security alerts and idempotent acknowledgement. Session revocation/role disable clears signing cache and device metadata; metadata never authorizes access. Files: src/server/security.js,auth.js,oauth.js; src/client/app.js; scripts/build.mjs; tests/gas-mock.mjs,security-center.test.mjs; rebuilt dist. Validation:228/228 local tests,syntax65/build pass (output/master-m01-tests.txt). Google OAuth/browser/concurrency UAT remains pending; live DEV28 unchanged. Global budget is a quota guard, not IP identification; no secret/token shown in security UI. Next M02 return/kiosk physical lifecycle.


## MASTER M02 - 2026-11-17

Added authenticated Thu hoi & ki-ot screen/API using existing _Workflows journal (no business-schema rewrite). Approval -> physical receipt -> bounded sale from remaining lot quantity; rejected returns never enter stock. Sale creates one sales voucher and one linked consumption marker atomically; Admin undo reverses linked sale before receipt/approval, preserves original history. Source hashes/direct-edit checks, closed periods, scoped grants, durable idempotency, rollback and unknown-outcome retry retained. No return approval/receipt creates revenue or treats returned goods as spoilage. Store-borne revenue/D03 expense remain in original sales calculation.233/233 local tests pass including100/80/10/10, replay, overdraw, rollback, undo and UI double-click;syntax68/build passed before final UI test. New src/server/kiosk.js,src/client/kiosk-view.js; integrations schema/access/navigation/app/api/storage/workflows/build/test loaders. Quantity only: valuation/batch/expiry D16 not decided, explicitly pending. Source reads are scoped sales/stores/dishes plus workflow ledger; cold scan of these remains, response pages100. No Google deployment or source workbook edits. Next M03 entry commands and M04 productivity.


## MASTER M03 - 2026-11-17

Added entry API and Nhap co kiem tra UI for immutable operational vouchers: NEW/BACKFILL/APPEND/CORRECT. Mandatory server preview digest includes relevant source hashes and workflow state. Correction prepares reversal+replacement+linked stock effects in one existing journal transaction; no intermediate committed reversal. Scope is explicitly one selected voucher:100base+30append,correct base to90 ->120; correcting that replacement to60 ->90 total. Existing append remains intact. Preview diff, reason, closed periods, grants, stale-source refusal, rollback, retry same request and logout/permission-change private-dialog cleanup covered. Extracted mutationEffects_/mutationAccess_ without changing ordinary mutate behavior.237/237 local tests;syntax71/build pass before final UI regression. Files: src/server/entry.js,api.js,workflows.js; src/client/entry-view.js,app.js,kiosk-view.js; build/test loaders; tests/entry.test.mjs. Existing simple create remains for compatibility; checked flow is additional. Cold correction intentionally validates all dependencies; no claim of Google latency. No Google deployment/data writes. Next M04 shared productivity and variance percentage.


## MASTER M04 shared KPI correction - 2026-11-17

Primary productivity now total produced+extra / SX hours; achieved output/hour remains goodProductivity, separate total/rejected/good fields. Missing SX attendance on any production date returns unknown, not inflated ratio. Shared report drives targets and strategy. Variance adds signed difference/theoretical percentage (100actual/90norm=11.11%; denominator0 ->null). Fixed remote cost/demand/variance headers incorrectly inherited from inventory and repaired mangled price labels. Bumped READ_MODEL_VERSION to invalidate old report snapshots.240/240 local tests,syntax72/build pass. Files shared/domain.js,strategy.js,server/read-model.js,client/app.js and KPI/domain tests. Configurable thresholds/bonus policies and Google daily/monthly UAT remain pending; no invented defaults. DEV28 unchanged.


## MASTER M05 inspection/backup - 2026-11-17

Added Admin read-only source issue workbench (module filter,100issues/page, row/ID/reason, route link). Native private backups now compare canonical hashes/row/column counts for known business/system tables before copy, copied workbook, and source after copy. Manifest stored in main audit; LAST_BACKUP updated only after successful comparison. Registered-copy verification UI; modified or legacy-manifestless backup is refused by restore API. Restore still creates a review workbook and never switches SPREADSHEET_ID. Scope explicitly excludes disposable cache, unknown schema tabs and Script Properties; native copy preserves other workbook content but does not claim independent verification of it. Verification bounded2.5million cells/pass; large data needs separate batch verification.243/243 local tests,syntax74/build pass; Google Drive ACL/restore-drill remains external UAT. Files server/inspection.js,operations.js,maintenance.js; client/operations-view.js; build/mock loader;tests/inspection.test.mjs. No original workbook edits/Google deployment.


## MASTER M06 explicit order-plan link - 2026-11-17

Added authenticated orderPlans/linkOrderPlan API and approved-order row dialog. Authorized orders+production approver explicitly maps one approved order into an existing same-dish plan with remaining planned capacity; quantity is not added to planned/stock/revenue/demand. Duplicate/replay/over-allocation/stale source/closed-day controls; unlink reason and append-only audit. Linked plan reversal/correction blocked until unlink. Source edits flag stale links instead of silently recomputing; private contact/customer omitted from planning response. New read endpoints use global read/write stamp guards.247/247 local tests;syntax77/build passed before final read-guard/UI regressions. Files server/order-planning.js,api.js,workflows.js,storage.js,inspection.js; client/order-planning-view.js,app.js; loaders;tests/order-planning.test.mjs. Existing Portal separate-workbook lifecycle remains; actual Portal project/ACL/invites/status UAT blocked by Google resources, no automatic merge D22 chosen. No Google data or deployment changes.


## MASTER M07 safe units/schema checkpoint - 2026-11-17

Added shared mass/volume unit ratio validation and editor hints:kg->g1000,l/lit->ml1000; incompatible mass/volume refuses implicit density. Custom bags/cans/bottles retain explicit user-supplied conversion; cooking yield remains separate recipe yield. Exact fixture114g cooked x100 /2.5 =4.56kg raw and91200 at20000/kg tested;2.5 is never a default. Centralized unchanged schema definitions; read-only Admin schema diff, and initialize still preflights every table before writing any header. No columns added/reordered or source data auto-converted.250/250 local tests,syntax78/build pass. Files domain.js,inspection.js,maintenance.js,operations.js,client/app.js,operations-view.js;tests/units-schema.test.mjs. Normalized recipe-line database migration/effective price schema remains blocked by source/UOM/policy approval; existing JSON recipe and dated receipts/snapshots preserved. Google UAT still pending. Next M08 cross-feature performance/index review, matrix refresh, DEV-only readback rollout if authorized environment permits.


## MASTER M08 integration checkpoint - 2026-11-17

258/258 local tests;syntax80/build pass. Indexed return/order/production marker joins remove quadratic scans; new scoped20second report caches retain fresh auth, version/stamp guards, force refresh and read queue. Reproducible benchmark scripts/benchmark-master.mjs100/1000/5000:5000cold kiosk3069.21->374.87ms (28reads/275085cells unchanged),orderPlans3164.73->442.69ms (33reads/310075cells unchanged apart from nonce3cells); hot3authreads15/21cells. Node/mock single runs, NOT Google latency. Backup now short claim/final locks, Drive/hash reads outside global lock, core consistency + app-stamp verification; failed creation consistency cannot later be promoted merely by checksum equality. Quantity precision preserves .001kg stock/count adjustments, variance excludes stocktake adjustments from physical incoming. Direct Sheets duplicate allowance and overlapping overnight shifts now block payroll; fixed old benchmark employee fixture to avoid duplicate overlapping shifts (historical performance fixtures not directly comparable). Server app-session signing credentials now also owner-only Script Properties with TTL/fingerprint, bounded80index, cleanup on revoke/disable/recovery; cache eviction no longer forces re-login and signatures/durable nonce replay checks remain. Google tokens/Client Secret never copied to UI or business sheets; Script Properties credentials are NOT included in workbook backups. CUA rechecked apps:[],browsers:[]; real Google/ACL/concurrent/visual UAT blocked. Live DEV28 until verified new rollout.


## MASTER final Dashboard payload follow-up - 2026-11-17

Removed unused employee-level payroll array from Dashboard RPC; now at most three department aggregates, while payroll details stay behind paged payroll API. Backend shared report/targets/strategy calculations unchanged. Bumped read-model version.260/260tests,syntax80/build pass. Final valid distinct-employee fixtures output/data-loading-master-final.json:5000cold Dashboard42reads405246cells/8877bytes; durable snapshot5reads205cells/8879bytes. Cold payroll18reads150255cells/10875bytes,hot3reads84cells. Single Node/mock run, not Google SLA; old overlapping-worker benchmark fixture is historical and not a valid payroll-comparison baseline. Intermediate DEV29 deployed/readback verified; final small code change pending versioned rollout.


## MASTER recovery QA follow-up - 2026-11-17

Added authenticated owner-scoped requestStatus returning only journal state (no effects/records). Unknown kiosk key now survives SPA navigation; retries keep same operation/key. Entry/kiosk/order-link and legacy editor only unlock a replacement after confirmed ROLLED_BACK, never from NOT_FOUND/PREPARED/timeout. Late responses fenced by session/grant scope; logout/permission change clears private pending dialogs. Pending state is RAM, not a durable business outbox: hard reload/closing an unconfirmed write still requires checking source/journal before starting a new voucher.267/267 tests,syntax81/build pass, including cross-account/grant-change callback races. Live DEV30 until verified rollout of this source.


## MASTER M09 checkpoint - 2026-11-17

273/273 local tests; syntax83/build pass. Financial completeness guards, request-local static configuration batching, visible-page sync60s/focus refresh and backup verification feedback. See docs/MASTER_M09_2026-11-17.md. Candidate built; verified DEV31 remains live until final source readback and rollout.

## 20/11/2026 — Giá vốn món bán theo công thức thực tế (KH-01/KH-11)

Danh mục món bán bỏ cost lấy từ dữ liệu nguồn cũ; hiển thị giá vốn tính từ công thức liên kết và giá vật tư đã xác minh theo ngày chọn. Chưa liên kết công thức hoặc thiếu giá thì không thay bằng số cũ. Bỏ hai nút thao tác công thức/công bố liên kết theo yêu cầu; RPC backend giữ nguyên.

Đã xác nhận bằng 132/132 test, typecheck, lint, build, kiểm tra responsive danh mục thương mại và công thức ở 320–1440px. Migration 047 chưa áp dụng DEV/Supabase; chưa deploy.

## 20/11/2026 — Danh sách chấm công theo nhân viên (KH-02/KH-09/KH-10)

Bỏ nút “Thêm mới” ở trang chấm công. Trang hiển thị danh sách nhân viên theo ngày; chọn giờ vào/ra và nghỉ giữa ca, sau đó tích “Đã làm” để ghi ca. Giờ kết thúc sớm hơn giờ bắt đầu được lưu sang ngày kế tiếp. Có thể chọn ngày cũ để sửa giờ; sửa và bỏ chấm công đều đi qua RPC chứng từ hiện có để giữ liên kết kiểm toán. Mức lương và phụ cấp tiếp tục chỉ hiển thị theo quyền lương. Điện thoại dùng thẻ nhân viên, desktop dùng bảng.

Đã kiểm tra bằng 132/132 test, typecheck, lint, build và fixture responsive 50 bố cục ở 320–1440px; fixture kiểm tra sửa ca, giữ nguyên idempotency khi retry và ca qua đêm. Không sửa schema, không áp SQL lên Supabase/DEV và chưa deploy.

## 20/11/2026 — Định dạng số file Excel tồn kho (KH-01/KH-09)

Các cột tồn hiện tại, tối thiểu và giá trung bình trong workbook được ghi thành ô số, áp dụng định dạng `#,##0.######`. Excel hiển thị số nguyên không có sáu số 0 dư, vẫn giữ phần thập phân khi có; mã vật tư vẫn là văn bản để bảo toàn số 0 đầu mã.

Đã xác nhận bằng 137/137 test, typecheck, lint và build. Lần chạy test đầu bị Windows chặn tiến trình esbuild trong sandbox; chạy lại với quyền khởi chạy tiến trình và toàn bộ test đạt. Không thay đổi dữ liệu/schema, không áp migration lên Supabase/DEV và chưa deploy.

## 21/11/2026 — Hoàn thiện xem trước và xác nhận nhập Excel kho (KH-01/KH-09/KH-10)

Làm lại hộp thoại rà soát file với tổng mã vật tư, số dòng cộng tồn, dòng chỉ cập nhật danh mục, dòng chưa có giá và tổng lượng theo từng ĐVT. Bảng cuộn xem đủ các dòng, phân biệt dòng cộng tồn với dòng danh mục; cảnh báo rõ giá trống không phải 0đ. Nút xác nhận nêu đúng tác động của file; bố cục hỗ trợ mobile và desktop.

Đã xác nhận bằng 137/137 test, typecheck, lint, build và fixture Chromium kho tại 320–1440px; modal kiểm thử ở 320px/1440px, không tràn trang, payload giữ riêng giá 0, giá chưa rõ và dòng không nhập thêm. Không thay đổi schema/dữ liệu, không áp migration lên Supabase/DEV và chưa deploy.

## 21/11/2026 — Nhập số lẻ tồn kho bằng Excel (KH-01/KH-09/KH-10)

Chỉnh định dạng số trong workbook để số nguyên không hiện dấu chấm dư; hướng dẫn cột nhập tồn nêu rõ số lẻ tối đa 6 chữ số (ví dụ `1.2`, `3.32`). Kiểm tra parser, preview và RPC giữ đúng lượng nhập lẻ, cộng tồn và ghi lịch sử.

Đã đạt 138/138 test, typecheck, lint, build, kiểm tra kho riêng và fixture giao diện responsive. Không đổi schema/dữ liệu, không áp migration Supabase/DEV và chưa deploy.

## 21/11/2026 — Phân quyền tài khoản lấy trực tiếp từ database (KH-10)

Bỏ phụ thuộc vào việc liệt kê Supabase Auth khi mở trang Tài khoản & phân quyền. Danh sách, số liệu bật/tắt, role và quyền lấy từ database; thao tác lưu role/quyền tiếp tục qua RPC `admin_assign_user`. Chức năng gửi lời mời email vẫn dùng Edge Function.

Đã đạt 138/138 test, typecheck, lint, build và fixture Chromium `--accounts`, gồm trường hợp Auth list lỗi nhưng trang vẫn tải, xem và lưu role/quyền được. Không đổi schema, chưa áp dụng cloud hay deploy.

## 2026-11-22 — Nhập xuất Excel danh mục vật tư (KH-01/KH-09/KH-10)

- Thêm nút xuất/nhập Excel ở Danh mục vật tư. File xuất có 10 dòng trống để thêm mã; nhập có xem trước, nhận diện bản ghi bằng ID/phiên bản ẩn, và không chứa tồn kho hay thao tác xóa vật tư.
- Migration `202611220050_material_catalog_excel.sql` thêm export theo quyền và import 200 dòng/giao dịch, có kiểm tra phiên bản, audit, idempotency; giá sửa chuyển sang chờ xác minh, không tạo phiếu kho.
- Typecheck, lint, 141/141 test, build và fixture Chromium tại 320/390/1440px đạt. Chưa áp SQL lên Supabase/DEV, chưa deploy hoặc UAT cloud.

## 2026-11-22 — Sắp xếp danh mục vật tư (KH-01/KH-10)

- Bổ sung bộ chọn thứ tự mặc định, tên A–Z, tên Z–A, mới nhất và cũ nhất. Truy vấn PostgreSQL sắp xếp trước phân trang; đổi thứ tự sẽ quay về trang đầu. “Mới nhất/cũ nhất” dùng thời điểm tạo vật tư, với mã và ID làm tiêu chí ổn định khi trùng.
- Migration `202611220051_material_catalog_sort.sql` giữ RPC cũ cho client hiện tại và tạo `material_catalog_sorted` với cùng quyền, bộ lọc và dữ liệu danh mục. Không thay đổi giá, tồn hoặc lịch sử nghiệp vụ.
- Typecheck, lint, 142/142 test, build và fixture Chromium danh mục tại 320–1920px đạt; fixture xác nhận 4 lựa chọn gửi đúng tham số RPC. Chưa áp SQL lên Supabase/DEV, chưa deploy hoặc UAT cloud.

## 2026-11-22 — Chấm công luân phiên bộ phận, lương theo vị trí (KH-02/KH-07/KH-10)

- Thêm chọn bộ phận thực tế theo từng ca và mức lương hiệu lực riêng theo nhân viên/bộ phận. Chặn lưu khi bộ phận đó chưa có mức lương.
- Giữ snapshot bộ phận chính, bộ phận thực tế và lương đã áp dụng trên ca; bảng lương hiển thị bộ phận, mức lương theo ca, và nhãn “Đổi vị trí trong ca” cùng vị trí chính trong chi tiết.
- Kiểm tra local: 144/144 test, typecheck, lint, production build và browser fixture attendance/payroll. Migration 053 chưa áp cloud/DEV; chưa deploy.
## 2026-11-22 — Gọn bảng tổng hợp giá vốn (KH-01/KH-10/KH-11)

- Bỏ cột cost nguồn tham khảo và nhãn trạng thái bản nháp khỏi bảng `/app/cost`; giữ giá vốn tính từ BOM, trạng thái đủ/thiếu cost và lý do thiếu.
- Chỉ đổi cách trình bày. Không đổi trạng thái phiên bản, dữ liệu nguồn, lịch sử hay database. `npm run check`, `npm run lint`, `npm run build` và `git diff --check` đạt; không chạy test/fixture.
## 2026-11-22 — Điều chỉnh cột cost nguồn theo xác nhận (KH-01/KH-10/KH-11)

- Giữ lại cột cost nguồn và giá trị tương ứng; tiêu đề chỉ là `Cost nguồn`, không còn chữ `tham khảo`. Nhãn `Bản nháp` vẫn được ẩn khỏi bảng.
- Không đổi trạng thái phiên bản hay dữ liệu nguồn. `npm run check`, `npm run lint`, `npm run build` và `git diff --check` đạt; không chạy test/fixture.

## 2026-11-22 — Hiển thị số tối đa hai chữ số thập phân (KH-01/KH-09/KH-10/KH-11)

- Dùng một formatter dựa trên Decimal để làm tròn hiển thị theo quy tắc half-up, tối đa hai chữ số thập phân, bỏ số 0 cuối và dùng dấu phân cách tiếng Việt. Đã áp dụng cho tồn/kiểm kê, nhập xuất kho, sản xuất, quy đổi, công thức, cost, chấm công, payroll, ki-ốt, danh mục số thập phân và dashboard.
- Không sửa phiên bản công thức hay chứng từ đã lưu. Khi lưu phiên bản công thức mới, sản lượng/mẻ được làm tròn tối đa 2 chữ số như định lượng thành phần. Các phép tính khác tiếp tục dùng dữ liệu chính xác đã lưu; formatter chỉ đổi cách hiển thị. Tiền VND dùng formatter nguyên đồng khi phù hợp; phần tiền đơn vị lẻ hiển thị tối đa hai chữ số.
- Bằng chứng local: `npm run typecheck`, `npm run lint`, `npm run build` và `git diff --check` đạt. Không chạy test suite theo phạm vi checkpoint. Không sửa schema, áp SQL cloud, deploy hay UAT thật.


## 2026-11-23 ? T?ng h?p ??n h?ng v? n?i giao h?ng (KH-12/01/03/04/05/10)

- Th?m b?ng t?ng h?p ??t h?ng theo ng?y/?i?m b?n, xem chi ti?t m?n, t?i Excel hai sheet v? in ngang c? logo.
- Th?m ?nh m?n v?o danh m?c v? c?ng ??t h?ng; th?m d? b?o nhu c?u nguy?n li?u t? ??n ?? duy?t/?ang giao c?ng c?nh b?o t?n.
- Giao th?nh c?ng ghi m?t ch?ng t? b?n h?ng v? kho?n ph?i thu; kh?ng t? ??nh d?u ti?n ?? thu. Nguy?n li?u kh?ng b? tr? l?n hai khi giao.
- H?ng h?y, h? tr?, h?ng nh?n l?i v?o kiosk v? b? tr? kho?n n? c? v?n ch? ch?t D04/D16; ch?a t? s?a t?n/ti?n cho c?c t?nh hu?ng ??. Migrations ch?a ?p cloud/deploy.


## 2026-11-23 — Chốt giao, cấn trả hàng và ghi nhận hủy/lỗ (KH-12/01/03/04/05/10)

- Giao đơn kiểm tra đủ thành phẩm, ghi chứng từ bán + công nợ; chọn thu tiền mặt/chuyển khoản theo khoản thực nhận hoặc để công nợ. Nguyên liệu chỉ trừ ở sản xuất.
- Hàng trả đã nhận được vào kho kiosk, lưu giá mua lại/chiết khấu làm giá vốn và tự cấn đơn kế tiếp cùng điểm bán. Hàng hủy giảm doanh thu/công nợ, được thể hiện thành khoản lỗ riêng và không nhập tồn/cấn đơn sau.
- Bảng tổng hợp đơn có chi tiết món, ma trận theo điểm bán, Excel hai sheet có logo và bản in ngang; kèm dự báo nhu cầu nguyên liệu từ đơn đã duyệt, BOM và tồn. Báo cáo kiosk có doanh thu, giá vốn và lãi gộp; thiếu giá vốn cũ tiếp tục để trống.
- Local verification: `npm run verify` (153/153 tests, DB types 99 tables/87 RPCs, TypeScript, lint, production build), `npm run test:orders` (fixture responsive UI), `git diff --check` passed. Supabase migration and live UAT are not run.

## 2026-11-23 — Chỉnh giao diện popup bảng tổng hợp khách đặt hàng (KH-12/KH-10)

- Làm popup rộng và gọn hơn trên desktop, sắp xếp lại bộ lọc ngày/Excel/in, thêm số đếm và chia nội dung thành các khối dễ đọc.
- Rút ngắn trạng thái rỗng, báo cuộn ngang cho bảng nhiều cột, giữ popup gọn ở màn 320px/390px. Logo được giữ cho bản in và ẩn khỏi nội dung trên màn hình.
- Chỉ đổi giao diện; dữ liệu và phép tính đơn hàng không đổi. `npm run verify` đạt (156/156 tests, typecheck, lint, build); `npm run test:orders` đạt tại 320px/390px/1280px và kiểm tra phần đầu trang khi in. Không áp SQL cloud hoặc deploy.

## 2026-11-23 — POS-style ordering catalog (KH-12/KH-10)

- Changed the public order menu from full-width product rows to compact product tiles with four columns on wide screens and responsive three/two/one-column layouts. Quantity controls, published prices/images, cart totals, and submit behavior remain connected to the existing order flow.
- Production build and `npm run test:orders` passed. Isolated public catalog fixture passed grid-column assertions, quantity/cart behavior, and no horizontal overflow from 320px to 1920px. No schema or live data was changed.

## 2026-11-23 - Fix public guest order rejection (KH-12/KH-10)

- Added migration 062 to restore the customer_id guard around notification creation after the order-kiosk repair bundle reapplies legacy migration 022. Public orders can now be reviewed without violating notifications.user_id NOT NULL.
- Added migration 062 to the generated order-kiosk update package. Current Supabase still needs the standalone migration 062 run in SQL Editor; no cloud SQL or deployment performed here.

## 2026-11-23 — Fix product image Storage RLS (KH-12/KH-10)

- Added migration `202611230063_product_image_storage_rls_fix.sql`. It moves product-ID existence validation into a narrowly scoped `SECURITY DEFINER` helper, avoiding the nested `public.products` RLS check from the Storage insert policy while retaining `products.edit`, path validation, and product existence checks.
- Updated the upload error message to identify the exact migration needed when the Storage policy rejects the insert.
- No production SQL or frontend deployment performed. Apply migration 063 to the connected Supabase project and deploy the frontend before retrying upload.

## 2026-11-23 — Material package conversions for recipes (KH-01/KH-11/KH-10)

- The material verification form now always exposes package contents, including when the purchase and stock units are the same. It explains that inventory may stay in bags while recipes use pieces.
- Migration `202611230064_material_formula_unit_conversion.sql` lets a newly verified package ratio validate a same-transaction stock-unit change. Recipe quantities continue to convert to the material stock unit using the effective verified ratio.
- Updated recipe and material error guidance. Existing posted stock and saved recipe revisions remain intact.
- `npm run typecheck`, `npm run lint`, and `git diff --check` passed. The `npm run test:recipes` fixture could not start because the environment blocked the esbuild child process (`spawn EPERM`). Migration 064 has not been applied to Supabase and the frontend has not been deployed. UAT is still needed for `1 bì = 100 cái` with stock kept in bì and a recipe using cái.

## 2026-11-23 — Separate formula-unit conversion from stock conversion (KH-01/KH-10/KH-11)

- Clarified the 064 checkpoint: its package ratio did not cover the case where both purchasing and inventory stay in `bì` while a recipe uses `cái`. Added a dedicated formula conversion field to material verification and corrected the material-entry guidance.
- Migration `202611230065_material_formula_specific_unit_conversion.sql` stores the formula ratio as a dated immutable resolution and applies it only to recipe validation, BOM quantities, recipe detail, demand, and costing. Stock receipts, counts, and balances continue to use the stock unit. A catalog/price update preserves the formula ratio; changing the stock unit requires a new verification.
- Verification: the local PGlite case `1 bì = 100 cái` passed, including 100 recipe pieces → 1 stock bag, 12,000 VND cost, and a balance of 2 bags remaining 2 bags. All 159 tests passed. The recipe UI fixture passed at 320–1440px; the material fixture passed at 320–1920px and captured a payload that keeps stock in bags while sending 100 pieces to formula conversion. Typecheck, lint, production build, and `git diff --check` passed.
- Migration 065 has not been applied to Supabase; frontend has not been deployed. Apply 065 after 064 in the intended project, then UAT the chopsticks recipe. Historical documents and snapshots were not rewritten.

## 2026-11-23 — Show stock migration ratio when existing and new stock units differ (KH-01/KH-10/KH-11)

- The material review form now detects when the persisted stock unit differs from the selected one. It keeps the inventory conversion visible even when purchase and new stock units are both `bì`, defaults the other side to the old stock unit (`cái`), and requires the stock ratio before saving. Formula conversion remains separate.
- Added regression coverage for 100 old pieces migrating to 1 bag while the recipe ratio is independently saved as 1 bag = 100 pieces. Verified old inventory balance and recipe quantity conversion.
- Verification: 160/160 tests passed, material UI fixture passed at 320–1920px, typecheck/lint and `git diff --check` passed. Production SQL and frontend are not updated yet.

## 2026-11-23 — Fix formula conversion quantity input width (KH-01/KH-10/KH-11)

- Fixed the formula conversion input: its four controls were using the five-column package grid, placing the quantity input in the 20px separator column. The formula row now has a dedicated responsive grid.
- Added a browser-fixture regression check for a usable input width. `npm run typecheck`, `npm run lint`, `npm run build`, all 162 tests, the material UI fixture at 320–1920px, and `git diff --check` passed. No cloud writes or deployment.


## 2026-11-23 - Calculate revenue after all recorded costs (KH-05/KH-06/KH-07/KH-08/KH-09/KH-10)

- Added `202611230072_dashboard_revenue_after_costs.sql`: net sales less production material issues, estimated wages for posted SX/VP/BH shifts, posted expense categories including recovery support, loan interest actually paid, and recorded depreciation. Loan principal and cash receipts are excluded. Missing or unauthorized source coverage keeps the after-cost amount unavailable.
- Updated the executive, operations, and strategy dashboards to show sales after reductions separately from revenue after all recorded costs. Period and history totals use server-side SQL results.
- Verification: dashboard PGlite tests 2/2; full web suite 173/173; typecheck, lint, build, and `git diff --check` passed.
- Migration is not applied to Supabase and the frontend is not deployed. Wages are estimated from posted shifts; interest uses payment date. Live DEV UAT remains.

## 2026-11-24 ? Optional topping recipes and order snapshots (KH-01/KH-10/KH-12)

- Added an independently costed Topping recipe category and per-dish topping options. Base recipe cost remains the dish-only cost; topping costs are visible by output unit and batch.
- Public ordering now offers configured, published toppings and snapshots selected topping identity/version, quantity and internal cost on each order. Order review displays selected toppings separately. No topping surcharge is applied to customer payment because no sale-price rule was specified.
- Migration and frontend are not applied/deployed. Checks have not been run yet.

## 2026-11-24 — Khắc phục lỗi chi tiết công thức topping

Sửa lỗi SQLSTATE 42702 do bí danh truy vấn topping trùng biến trong `recipe_detail`; bổ sung migration sửa cho môi trường đã chạy 073, thông báo lỗi cụ thể trên màn công thức và sửa các nhãn tiếng Việt của topping. Cần áp migration 074 và cập nhật frontend để mục Topping xuất hiện trên ứng dụng đang dùng.

## 2026-11-24 - Automatic order-to-production planning (KH-01/KH-05/KH-10/KH-12)

- Added migration `202611240080_auto_order_production_plan.sql`. Approving a customer order now validates published product recipes and sale-unit ratios, creates or reuses the matching delivery-date/shift production plan, adds the ordered quantities, assigns the sole active ingredient warehouse, and marks the order scheduled. Topping BOM requirements follow the assigned plan warehouse.
- Approval creates planning demand only. It does not post production, inventory movements, delivery, sales, cash or receivables. Actual production and delivery RPCs remain the posting points. Orders without an effective recipe/ratio fail atomically. Multiple active ingredient warehouses without an already assigned matching plan also fail clearly; no arbitrary warehouse is chosen.
- Planning date assumption: when creating a new plan, production_date equals the order delivery_date because the app has no separate portal production-date rule. Existing matching plans retain their configured production date.
- Evidence: all migrations loaded in local PGlite; an end-to-end PGlite check approved a seven-unit order, created/linked a plan to the single active ingredient warehouse, reserved quantity 7, and confirmed zero inventory movements. `npm run typecheck` and `npm run lint` passed. Targeted TypeScript test execution was blocked by Windows `spawn EPERM` from esbuild; full tests/build were not verified.
- Remaining: resolve the production-date policy if production must precede delivery; configure a default or plan assignment rule if multiple ingredient warehouses are active; run the full web test/build suite in an environment that permits child process spawning; apply migration to intended DEV and perform live UAT. No cloud SQL or deployment performed.
## 2026-11-24 — Tự công bố topping cùng công thức món (KH-01/KH-10/KH-11/KH-12)

- Công thức món lưu phiên bản topping đã chọn; topping nháp được kiểm tra và công bố cùng giao dịch khi công bố công thức món. Bỏ nút công bố topping riêng và hướng dẫn rõ ngay tại nơi chọn topping.
- Catalog khách chỉ nhận phiên bản topping đã công bố gắn với phiên bản công thức món đang bán; giữ ngày hiệu lực và không trả giá vốn ra portal.
- Kiểm chứng: PGlite `recipe-catalog.test.ts` 12/12, gồm rollback khi topping lỗi; `npm run typecheck`, `npm run lint` và `git diff --check` chạy cho checkpoint này. Chưa áp migration lên Supabase hoặc deploy frontend.
## 2026-11-24 — Đồng bộ database types cho CI topping

- Cập nhật `web/lib/database/generated.ts` từ migrations sau khi migration 081 thêm `recipe_topping_options.topping_version_id`; CI trước đó thất bại ở bước kiểm tra diff của file types được sinh tự động.
- Cập nhật fixture/test duyệt đơn để kiểm tra việc tự tạo kế hoạch sản xuất, không ghi doanh thu/kho; chuẩn hóa ngày đọc từ PGlite.
- Kiểm tra: full suite 175/175, `db:types`, typecheck, lint, production build và `git diff --check` đạt. Chưa xác minh GitHub Actions sau khi push.

## 2026-11-25
- Added exact material/unit details to recipe publication conversion errors and a Vietnamese editor message to guide the verified fix.
- Added migration `202611250088_order_demand_uses_formula_units.sql`: approved-order material demand now uses each material's saved, verified formula unit (e.g. `cái`) and compares stock/minimum after conversion to that same unit. Recipe costing and inventory posting continue to use stock units. Added a regression for 1 bag = 100 pieces.
- KH-01/KH-10/KH-11/KH-12: added migration 089 and connected recipe detail/form units to the saved formula specification; verified formula conversion now supports compatible physical units and price bases. Added explicit draft validation/publication, date-specific dependency errors, and refresh of dependent reports. Fixed scheduled/cancelled order scope, formula-unit stock/minimum comparison and isolation of incomplete topping/recipe data. Existing inventory postings and production snapshots retain their history. All 196 local tests (including six new PostgreSQL integration cases), typecheck, lint, build and 5-route/5-width browser fixtures pass; cloud migration/frontend release remains pending.
## 2026-11-26 — Xác nhận mẫu hóa đơn A5 đã duyệt (KH-05/KH-10/KH-12)

- Đối chiếu PDF owner duyệt với hóa đơn in hiện có: cùng component/CSS trong `c7922b3`, không cần thay đổi runtime thêm. Bản sửa vẫn local; automatic approval review chặn push do cần quyền push rõ ràng trong lượt hiện tại. Chưa xác nhận phát hành.

## 2026-11-26 — Phát hành mẫu hóa đơn A5 (KH-05/KH-10/KH-12)

- Đã push `c7922b3` lên `chifaa-next-dev` theo quyền trực tiếp của owner. Vercel xác nhận triển khai hoàn tất; bằng chứng `output/checks/sales-invoice-a5-deploy.json` (ignored). Còn UAT phiên đăng nhập/máy in thật; không thay SQL hoặc dữ liệu nghiệp vụ.

## 2026-11-28

- **QR trên hóa đơn:** Tự tạo QR VietQR từ tài khoản ngân hàng nhận tiền đã lưu cho mọi hóa đơn; ưu tiên tài khoản đang chọn ở bước chuyển khoản, nếu chưa chọn thì dùng tài khoản hợp lệ đầu tiên. QR lấy số tiền chuyển khoản đã nhập hoặc tổng hóa đơn nếu chưa vào bước thu tiền. Test hóa đơn/VietQR 6/6, typecheck, lint và build đạt.

- **Sản xuất theo điểm bán:** Cho phép ghi 0 khi tồn thành phẩm hiện có đủ; bỏ dòng 0 khỏi phiếu sản xuất, và chỉ xác nhận tồn để sẵn sàng giao khi tất cả dòng bằng 0. Thiếu thành phẩm vẫn bị server chặn. Test tập trung 3/3, typecheck, lint và build đạt; full suite chưa xác minh.

## 2026-11-27
- Đơn giản hóa trang 04 thành bảng chuẩn bị sản xuất theo điểm bán và ngày giao (mặc định ngày mai); nhập chính/thêm/lỗi tạo phiếu qua RPC sản xuất hiện có.
- Thêm xác nhận sẵn sàng theo điểm bán/toàn bộ, có audit và kiểm tra tồn thành phẩm; trang giao hàng tiếp tục chốt doanh thu và giảm tồn qua luồng hiện có.
- `/app/production` chuyển hướng sang trang 04; ẩn mục menu cũ. Migration 095 chỉ tạo local, chưa áp Supabase.
## 2026-11-27 — Giữ món cuộn dạng phần và thêm dòng tổng nguyên cây trong ma trận khách đặt

- Đính chính commit `886961d`: giữ nguyên hàng `CC`/`CCC` và tổng số lượng ban đầu; thêm hai hàng riêng sau tổng. Hai hàng tính `CC × 12/14 + CC-NC` và `CCC × 10/16 + CCC-NC` theo từng điểm bán. Không cộng hàng phụ vào tổng số món.
- Chi tiết và trạng thái kiểm tra ghi tại `HANDOFF.md`.
## 2026-11-27 — Đồng bộ thứ tự sản phẩm theo ảnh trên các màn hình, bản in và Excel

- Dùng một menu chung cho danh mục, thực đơn, giỏ/chi tiết đơn, hóa đơn, tổng hợp web/Excel, bán hàng, sản xuất và công thức món; sắp xếp đủ dữ liệu trước khi phân trang.
- Bảng tổng hợp giữ 9 món chính ở trên dòng tổng; hai dòng tổng nguyên cây đứng riêng phía dưới và không lặp trong các hàng chính. Món khác vẫn được giữ.
- Thêm migration 098 bổ sung mã món trong danh sách chọn sản xuất cũ; chưa áp cloud. Database types, typecheck, lint, build và 242/242 test đạt; bằng chứng kiểm tra và phạm vi còn lại ghi trong `HANDOFF.md`.
## 2026-11-27 — Khôi phục trang công thức và kiểm tra đồng bộ đơn/bản in

- Sửa lỗi `INVALID_QUERY`: giới hạn mỗi lần tải công thức là 50 theo RPC, vẫn sắp xếp toàn bộ trước phân trang.
- Chi tiết đơn luôn theo thứ tự menu cả khi nhận dữ liệu cache; đồng bộ kiểm tra tổng hợp 9 món + tổng + 2 dòng cây và hóa đơn in.
- Bổ sung test PostgreSQL cho 56 công thức và browser kiểm tra phân trang, thứ tự màn hình/print, PDF A4 ngang và A5 dọc. Không sửa dữ liệu hoặc áp SQL cloud.

## 2026-11-27 - VietQR bank receiving settings and transfer invoice QR (KH-05/KH-10)

- Added an administrator-only page under System Administration to configure BIN, account number and account holder for an existing bank account. The database RPC validates the fields, checks admin permission, uses an idempotency key and records changes through the existing audit trigger.
- At delivery settlement, selecting bank transfer and a configured account lets the operator print the invoice with a VietQR Quick Link image. The QR carries the entered payment amount and `THANH TOAN DON HANG <first 8 order ID characters>`; QR is omitted if required details or a valid amount are missing. No transfer is recorded merely by printing.
- VietQR's current documentation says the legacy `POST /v2/generate` endpoint stops on 2027-01-01; this implementation uses the documented Quick Link image endpoint instead. Account/payment changes remain local until the migration and frontend are released; no cloud SQL or production deployment was performed.
- Evidence: `npm run db:types`, typecheck, lint and production build passed; invoice/VietQR tests 4/4 and database tests 13/13 passed. Full browser print QA was not run.


## 2026-11-27 - Choose a receiving bank from VietQR

- Replaced manual BIN entry with a selector backed by VietQR bank directory, showing bank name/logo and persisting the selected BIN. Added a server API route with daily caching.
- Verified: typecheck, lint, build and targeted tests (5/5). No cloud SQL or deployment.

## 2026-11-27 - Compact bank receiving form

- Reduced card spacing and field heights; bank and account number share one row on desktop, with responsive single-column layout on small screens.
- Verified typecheck, lint, production build, and `git diff --check`.

## 2026-11-27 - Choose ingredient rows to print

- Added per-material print checkboxes and a select-all control. Unchecked rows remain on screen but are omitted from paper; all rows are selected by default. Demand calculations and Excel export are unchanged.
- Verified order summary tests (7/7), typecheck, lint, production build, and `git diff --check`.

## 2026-11-27 - Show subtotal quantity times price on invoice

- The invoice subtotal row now shows total quantity × unit price; different prices or sale units are shown as separate terms. Monetary totals and discounts are unchanged.
- Verified invoice tests (5/5), typecheck, lint, build, and `git diff --check`.

## 2026-11-30 - Make public cart quantities and discounts explicit (KH-05/KH-12)

- Cart rows show quantity × unit price, gross amount, per-item discount rate and amount, and net line total. Overall discount and payable total use the existing rounding behavior.
- No schema or payment behavior changed.

## 2026-11-30 - Show public cart quantity and total discount (KH-12)

- Added explicit total quantity and total discount rows below cart items; payable total remains visible beneath them.

## 2026-11-30 - Public order slips and customer order history (KH-12)

- Added a printable customer order slip based on stored order snapshots and local-browser order history with status timeline. Public order access uses a random saved request key; payment QR uses saved bank settings and is excluded from rejected/cancelled orders.
## 2026-11-30 - Đổi ngày giao đơn chờ duyệt

- Nhân viên có quyền duyệt có thể đổi ngày giao của đơn đang chờ duyệt, nhập lý do và xem dấu vết trong lịch sử đơn. Đơn đã duyệt bị khóa khỏi thao tác này; giá và chiết khấu đã chụp của món được giữ nguyên.
- Thêm RPC/migration có kiểm tra version, idempotency, quyền và audit.

## 2026-11-30 - Xác nhận ngày giao trên cổng đặt hàng

- Hộp thoại xác nhận xuất hiện trước khi gửi đơn. Khách sửa được ngày tại đó; thực đơn, giá và topping nạp lại theo ngày giao mới trong khi giữ giỏ hàng. Món không được mở bán ngày mới sẽ chặn gửi.
## 2026-12-01 — Ki-ốt: lối tắt tới tồn hàng (KH-04/KH-10/KH-12)

- Thêm nút đầu trang `Xem tồn ki-ốt` trỏ tới bảng tồn theo lô; làm rõ ngày chốt số tồn và phân biệt hàng nhận về với doanh thu bán.
- Chỉ thay đổi cách tìm và diễn giải màn hình hiện có; không đổi nghiệp vụ ghi tồn hoặc SQL.
## 2026-12-01 — Thêm lối vào Ki-ốt trong sidebar (KH-04/KH-10/KH-12)

- Thêm `Thu hồi & ki-ốt` vào nhóm `Kho & tồn kho` để người dùng mở được trang và tới bảng tồn theo lô.

## 2026-12-01 - Gọn bố cục trang Thu hồi & ki-ốt (KH-04/KH-10/KH-12)

- Đưa tồn kho lên trước hàng đợi, tinh gọn bộ lọc và phân trang, làm nổi bật số dư và phân biệt trạng thái bằng màu; thêm bố cục thích ứng màn hình nhỏ.
- Không thay đổi xử lý tồn kho, dữ liệu, schema hoặc SQL. Kiểm tra typecheck/lint/build và 9 test kiosk/design-contract đã qua; kiểm tra trình duyệt đã qua các kiểm tra kiosk nhưng suite dừng tại bước vật tư do timeout chờ `Đơn vị tính giá`.

## 2026-12-01 - Bổ sung phiếu xuất cho kho ki-ốt (KH-04/KH-10/KH-12)

- Thêm phiếu xuất riêng theo lô thực nhận; nhập số lượng và lý do, kiểm tra tồn trong database, giữ lịch sử/audit và cho phép quản trị hoàn tác có ngày hiệu lực. Số xuất tách với số bán, không ghi doanh thu; bán hàng bị chặn nếu vượt tồn sau xuất.
- Migration mới `202612010110_kiosk_stock_issues.sql`; đã kiểm thử bằng PGlite, chưa áp dụng Supabase cloud hoặc production.

## 2026-12-01 - Nhập hàng giao vào tồn ki-ốt và bán theo giá điểm bán (KH-04/KH-05/KH-10/KH-12)

- Thêm xác nhận nhận hàng từ đơn giao đã hoàn tất, lưu lượng thực nhận theo từng dòng vào lô tồn ki-ốt, liên kết đơn giao/dòng nguồn, chọn kho ki-ốt, chống nhận trùng và giữ lịch sử hoàn tác. Bổ sung danh sách đơn giao chưa nhập tồn trong trang `Thu hồi & ki-ốt`.
- Bán từ tồn ki-ốt lấy giá và chiết khấu hiệu lực theo điểm bán từ danh mục thương mại; số bán tạo chứng từ bán/công nợ và trừ lô tồn. Không cho nhập giá tùy ý ở biểu mẫu.
- Bằng chứng: `npm run db:types`, `npm run typecheck`, `npm run lint`, `npm run build`, kiosk workflow/PGlite 6/6 và `git diff --check` đạt. Test/build cần quyền tạo tiến trình local vì sandbox trả `spawn EPERM`; chạy lại đã thành công.
- Còn cần chốt hạch toán đơn giao dùng để bổ sung ki-ốt: luồng giao đơn hiện tại đã tạo hóa đơn/công nợ bán cho `store_id`; nhận hàng vào ki-ốt không sửa chứng từ đó. Cần gắn rõ điểm bán nào là ki-ốt và quyết định luồng bổ sung kho có loại trừ doanh thu/công nợ giao hàng hay không để tránh ghi nhận cả doanh thu giao hàng lẫn doanh thu bán ra tại ki-ốt. Migration chỉ nằm trong repo, chưa áp Supabase cloud hoặc deploy.
# 2026-12-01 · Dashboard vận hành theo mẫu Excel (KH-05/KH-06/KH-07/KH-08/KH-10)

- Thêm bảng P&L tháng lũy kế tới ngày đang xem, gồm doanh thu thuần, cost nguyên liệu, lợi nhuận gộp, nhân công, các nhóm chi phí, lợi nhuận hoạt động trước lãi vay/khấu hao và lợi nhuận trước thuế.
- Tỷ trọng dùng doanh thu thuần cùng kỳ; dự phóng dùng công thức thực tế lũy kế ÷ ngày đã qua × số ngày trong tháng và được ghi rõ là ước tính tuyến tính, không phải ngân sách.
- Thực thu và số dư tiền được trình bày riêng với doanh thu/lợi nhuận. Giữ D01 (doanh thu sau giảm trừ) và D03 (hỗ trợ thu hồi là chi phí riêng) để không trừ trùng.
- Nguồn chi phí thiếu hoặc không đủ giá vốn vẫn hiển thị “Chưa đủ dữ liệu”; không dùng số trong workbook làm dữ liệu thật.
- Chưa có nguồn đủ tin cậy trong schema hiện tại để tái tạo định giá tồn kho theo nhóm, cost/lãi gộp theo món/điểm bán theo snapshot, phân loại đầy đủ luồng tiền kinh doanh/đầu tư/tài chính, và forecast theo ngân sách từng dòng. Các phần này còn lại để nối khi có ledger/snapshot hoặc phân loại nguồn phù hợp.
- Kiểm tra: `npm run typecheck`, `npm run lint`, `npm run build` và `git diff --check` đạt. Build lần đầu bị sandbox `spawn EPERM`, chạy lại với quyền tạo worker thành công. Chưa chạy test; chưa áp migration/cloud hoặc deploy.
## 2026-12-01 — Chi tiết Food cost theo món (KH-05/KH-06/KH-08)

- Bảng Food cost trên Dashboard hiện có chi tiết theo món, doanh thu và lượng bán tháng, giá vốn ước tính theo định mức hiện hành, lợi nhuận gộp, tỷ trọng doanh thu, tổng cộng và đánh giá theo mục tiêu cấu hình.
- Hiển thị rõ dữ liệu chưa đủ; giá vốn tháng là ước tính theo công thức tại ngày xem, không phải giá vốn snapshot từng phiếu.
## 2026-12-01 — Sửa cost món và phân biệt Food cost với lãi gộp (KH-05/KH-06/KH-08)

- Food cost theo món đọc thêm cost từ catalog công thức khi cost danh mục sản phẩm chưa có; chuẩn hóa theo sản lượng đầu ra và lượng dùng cho một phần.
- Trạng thái thiếu dữ liệu cụ thể hóa theo quyền, công thức chưa liên kết/chưa công bố, quy đổi chưa xác minh hoặc thiếu dữ liệu cost. Tách rõ tỷ lệ Food cost với phần trăm lãi gộp còn lại.
## 2026-12-01 — Chỉnh tràn bảng Food cost trên Dashboard vận hành (KH-05/KH-06/KH-08)

- Bật cuộn ngang/dọc trong khung bảng để các cột cuối không tràn ra ngoài và dòng tổng không chồng lên ghi chú.

## 2026-12-01 — Kiểm tra nguồn tồn thực nhận ki-ốt (KH-04/KH-10)

- UI không còn tự coi lô thiếu nguồn là hàng trả; yêu cầu báo cáo RPC có nguồn `return`/`delivery`, lượng xuất và danh sách đơn giao. Schema cũ hiện thông báo cần cập nhật migration 110–112.
- PGlite kiosk workflow và contract tests: 9/9 đạt. Chưa kiểm tra dữ liệu Supabase đang phục vụ ảnh.
## 2026-12-01 — Hiện lịch sử hàng thu hồi đã nhận tại Ki-ốt (KH-04/KH-10)

- Nối các dòng trả hàng từ `order_return_supports` vào báo cáo ki-ốt theo ngày trả; bảng xử lý phiếu hiện thêm lịch sử đã nhận cùng kho nhận, không tạo thao tác nhận lại hoặc cộng tồn lần nữa.
- Thêm migration `202612010114_kiosk_return_history_report.sql` và cập nhật hợp đồng RPC/UI.
- Kiểm tra: typecheck/lint và kiosk contract/workflow 9/9 đạt. `workflows.test.ts` còn một lỗi trước đó: kỳ vọng 9.000 nhưng nhận 8.500. Chưa áp migration lên Supabase hoặc deploy web.
- Đơn giao đã hoàn tất tới điểm DB09 tự tạo lô tồn `delivery` theo số lượng trên phiếu giao; lô được đưa vào kho Ki-Ốt đã cấu hình. Đơn hủy không nhập tồn; các phiếu nhận đã có được giữ nguyên và không cộng trùng. Backfill các phiếu giao hoàn tất chưa có lô, đồng thời nâng phiên bản hợp đồng báo cáo tồn lên 2.

## 2026-12-01 — Cho phép tiếp tục migration tự nhận tồn ki-ốt (KH-04/KH-10/KH-12)

- Làm migration `202612010116_kiosk_auto_receive_completed_deliveries.sql` chạy tiếp an toàn khi cột `kiosk_stock_warehouse_id` đã tồn tại: giữ nguyên kho đã cấu hình, tạo/bật trigger không trùng, backfill có kiểm tra lô theo delivery item và chấp nhận report contract đã ở version 2.
- SQL Editor cho thấy 12 dòng giao của hai đơn `383bf737`/`cfd31169` chưa có lô nhận. Chưa xác minh cấu hình DB09, trigger hoặc lý do backfill trước đó không chạy; chưa áp dụng SQL sửa chữa lên Supabase.

## 2026-12-01 — Sửa nhận diện điểm đến trong migration tự nhận tồn (KH-04/KH-10/KH-12)

- Dùng cờ `kiosk_stock_destination` thay vì mã `DB09` trong migration 116; dữ liệu live do người dùng kiểm tra có mã `ĐB09`, cờ đã bật và kho Ki-Ốt đã gán.
- Chưa áp dụng migration lên Supabase; cần chạy migration 116 đã sửa và đối chiếu lại 12 dòng giao.

## 2026-12-01 — Thu gọn nút thao tác tồn ki-ốt (KH-04/KH-10)

- Thay nút chữ Xuất hàng khỏi ki-ốt, Ghi nhận bán tại ki-ốt và Hoàn tất thực nhận trong bảng tồn bằng icon SVG; giữ tên truy cập và tooltip đầy đủ.
- Chưa chạy typecheck/lint hoặc kiểm tra trình duyệt.

## 2026-12-01 — Dùng giá gốc danh mục cho giá trị tồn ki-ốt (KH-04/KH-10)

- Báo cáo tồn lấy giá từ `product_prices` có hiệu lực vào ngày nhận lô; giá trị tồn tính trên lượng còn lại, sau khi trừ bán và xuất. `unit_cost_vnd`/giá vốn vẫn là trường riêng.
- Bổ sung version cho payload để UI không hiển thị giá từ schema cũ. Chưa áp migration lên Supabase.
- Sửa patch projection sau lỗi SQL Editor `KIOSK_ORIGINAL_PRICE_PROJECTION_MISMATCH`: không còn phụ thuộc chuỗi biểu thức `unit_cost_vnd` của schema live. Chưa chạy lại.

## 2026-12-01 — Dashboard vận hành: chi tiết tab 02 Sản xuất

- Thêm bảng sản xuất theo món cho ngày tham chiếu và lũy kế tháng; nguồn sản xuất, lỗi, hao hụt, bán điểm bán/ki-ốt, tồn thành phẩm tách biệt và báo cáo theo quyền.
- Thêm RPC đọc `operations_production_detail` trong migration 117. Tỷ lệ lỗi = lượng lỗi / tổng sản xuất; các tổng phụ được nhóm theo đơn vị để không cộng hộp với phần.
- Đã chạy typecheck, lint và diff check. Chưa chạy migration cloud hoặc xác nhận trên dữ liệu thật. Cột hủy cần luồng ghi dữ liệu vào `production_waste`.

## 2026-12-01 — Làm rõ KPI sản lượng nhiều đơn vị (KH-07/KH-08)

- Thẻ sản lượng dashboard hiện “Xem theo đơn vị” khi dữ liệu kỳ có nhiều đơn vị món; thẻ năng suất ghi “Không tính chung”. Hướng dẫn trỏ tới bảng chi tiết theo món để không tạo ấn tượng thiếu dữ liệu; giữ nguyên phép tính không cộng khác đơn vị.
- Kiểm tra typecheck, lint và `git diff --check` đạt. Chưa xác minh dữ liệu live/browser.

## 2026-12-01 — KPI sản xuất đếm tổng sản phẩm

- Theo xác nhận mới nhất, KPI Sản lượng cộng số lượng sản phẩm sản xuất; Năng suất = tổng sản phẩm ÷ giờ sản xuất. Bảng chi tiết vẫn tách theo món và đơn vị gốc.
- Typecheck/lint và diff check sẽ được cập nhật sau kiểm tra; chưa xác minh Supabase live/browser.

## 2026-12-01 — Dashboard vận hành: tab 03 Kho (KH-01/KH-03/KH-07/KH-08/KH-10)

- Thêm bảng nhóm Nguyên liệu/Bao bì/Thành phẩm/Tổng trong tab Kho với số món, giá trị tồn, tỷ trọng, cảnh báo dưới tối thiểu và ngày kiểm kho gần nhất.
- Thêm RPC `operations_inventory_overview` trong migration 118. Vật tư được định giá bằng giá danh mục đã xác minh; thành phẩm bằng giá vốn công thức hiệu lực. Báo cáo để trống giá trị/tỷ trọng nếu dữ liệu cần thiết chưa đầy đủ, và lấy snapshot theo ngày đang chọn.
- Sửa migration 116 để fresh install chưa có cửa hàng không lỗi; vẫn báo lỗi khi đích ki-ốt đã bật mà kho không cấu hình đúng. Cập nhật fixture contract phiên bản giá ki-ốt.
- Typecheck/lint, DB types, production build và test bootstrap/contract đạt. Full test ban đầu 262/265; targeted tests xác nhận hai lỗi bootstrap/contract đã sửa, còn một test workflow độc lập lệch kỳ vọng 9.000/giá trị thực tế 8.500 như ghi trong HANDOFF. Chưa xác nhận cloud/live/browser.

## 2026-12-01 — Dashboard vận hành: tab 05 Hiệu quả điểm bán (KH-05/KH-06/KH-10)

- Thay placeholder bằng bảng hiệu quả tháng cho toàn bộ điểm bán đang hoạt động; gồm doanh thu thuần hôm nay/tháng, sản lượng bán/hủy, tỷ lệ hủy, giá vốn, giá trị hủy, lợi nhuận gộp, biên lợi nhuận và hạng theo doanh thu thuần.
- Thêm RPC `operations_store_performance` trong migration 119. Ghép phiếu bán, POS ki-ốt gắn kho đích và điều chỉnh doanh thu; định giá theo phiên bản công thức và giá vật tư đã xác minh tại ngày bán. Chỉ lấy hủy từ chứng từ sự kiện hủy đã ghi nhận, không suy từ phần giao trừ bán.
- DB types, typecheck/lint, test tích hợp RPC và production build đạt. Full test 265/266; một test workflow độc lập còn lệch kỳ vọng 9.000/8.500 như ghi trong HANDOFF. Chưa áp SQL/deploy hoặc xác nhận dữ liệu production.
## 2026-12-01 — Dashboard vận hành: tổng tiền đơn hàng đã thu (KH-05/KH-06/KH-10)

- Thẻ trước đây ghi “Tiền mặt + ngân hàng cuối kỳ” nay cộng các khoản tiền mặt/chuyển khoản đã thu, được phân bổ vào chứng từ bán hàng đã chốt trong tháng đến ngày xem. Số dư thực tế trên sổ quỹ vẫn là chỉ tiêu riêng.
- Thêm `order_cash_bank_vnd` vào RPC `dashboard_summary`; yêu cầu quyền đọc thanh toán, công nợ, bán hàng và kiosk để tránh trả tổng một phần. Chưa áp SQL cloud hoặc deploy.

## 2026-12-02 — Kiosk report source guard for completed delivery lots (KH-04/KH-05/KH-10)

- Fixed `KIOSK_SOURCE_CHANGED` on the kiosk page when an auto-received delivery lot references a sales line whose version later changes. Return-origin lots keep the existing snapshot conflict guard; delivery-origin lots rely on their posted delivery/order linkage.
- Added migration `202612010122_kiosk_delivery_lot_source_guard.sql` to update report, kiosk sale/receipt actions, and stock issue guards. No cloud SQL or live business data was changed.
- Verified kiosk workflow tests 8/8, typecheck, lint, and production build. Migration remains unapplied to Supabase/cloud and the site has not been deployed.

## 2026-12-02 — Remove the kiosk received-stock card (KH-04/KH-10)

- Removed the “Tồn thực nhận tại ki-ốt” card shown in the user screenshot. Daily product summary, delivery receipt actions, and return processing remain on the page. Removed the card's separate pagination state.
- The issue/sell/undo-receipt buttons that were inside that card are no longer shown on this page. No database or live data changes.

## 2026-12-02 ? T?ch m?c ?i?m b?n ki-?t kh?i Kho & t?n kho (KH-04/KH-10)

- ??i t?n m?c sidebar v? ti?u ?? trang th?nh ??i?m b?n ki-?t?, ??a l?n ?i?u h??ng ch?nh. Gi? nguy?n route v? quy?n truy c?p hi?n h?nh.
- Ki?m th? menu x?c nh?n kiosk ch? n?m ? khu v?c ?i?u h??ng ch?nh, kh?ng c?n trong nh?m kho.


## 2026-12-02 ? B?ng t?ng h?p ng?y ki-?t g?n h?n (KH-04/KH-10)

- B? c?t ghi ch? d?i, b?ng d?ng chi?u ngang kh? d?ng; s?p m?n theo th? t? ?nh, gi? c?c m?n kh?c ? sau danh s?ch chu?n.
- Test th? t? s?n ph?m, typecheck, lint v? build ??t.

## 2026-12-03
- Dashboard vận hành: định dạng mục tiêu cùng quy ước số VND và phần trăm; giữ actual KPI theo nguồn PostgreSQL sẵn có, để N/A khi thiếu phép đối chiếu. Xem chi tiết và trạng thái kiểm tra tại `HANDOFF.md`.

## 2026-12-03
- Fix truy vấn Dashboard loại các mục tiêu đã xóa (inactive) khỏi ngưỡng đang hiệu lực, đồng thời giữ lịch sử. Migration 132 và test hồi quy; xem `HANDOFF.md`. Chưa áp migration lên cloud.
# 2026-12-03 — Đối chiếu tự động mục tiêu Dashboard vận hành (KH-05/KH-06/KH-07/KH-08)

- Dashboard tính giá trị thực tế và trạng thái theo nguồn đã lưu: tỷ lệ Food cost/lương/chi phí, doanh thu và lợi nhuận lũy kế, số dư, lượng giao/thu hồi/hủy, lỗi sản xuất và tồn dưới mức tối thiểu. Tỷ lệ nhóm theo đơn vị tương thích; thiếu quyền, dữ liệu hoặc mẫu số thì giải thích lý do thay vì giả định 0.
- Thêm RPC `operations_target_actuals` cho lượng giao/thu hồi/hủy theo đơn vị, migration đưa lương VP vào dashboard, và SQL chẩn đoán chỉ xuất tổng hợp. Sửa tổng ca trong diagnostic, thêm lượng theo từng đơn vị; mục tùy chỉnh chưa có công thức không tự so sánh.
- Kiểm tra: DB types/migration parse, typecheck, lint, diff check đạt. Test PGlite mới bị chặn trước khi chạy do `spawn EPERM` của esbuild trên Windows. Người dùng gửi aggregate kỳ 1–3/12/2026; xem chi tiết và rủi ro nguồn tại `HANDOFF.md`. Chưa áp migration cloud, deploy hoặc UAT.
## 2026-12-03

- Sổ quỹ: thêm diễn giải chi tiết bắt buộc cho phiếu chi, hướng dẫn ngắn cho phiếu thu/chi và khả năng tạo nhóm chi phí có phân dòng báo cáo. Nhóm tùy chỉnh lưu trong PostgreSQL, có kiểm quyền, chống tên trùng, audit và được tính vào dashboard theo bucket đã chọn. (KH-05/KH-08; migration `202612030135_cash_expense_categories.sql`)

## 2026-12-03
- Điểm bán ki-ốt: số lượng bán đối chiếu theo từng món từ nhận + nhận thêm theo ca + cơm thu hồi thực nhận − xuất ki-ốt − hủy tại điểm bán; giữ riêng số POS/chứng từ và không thay doanh thu đã ghi nhận. (KH-04/KH-05; migration `202612030136_kiosk_sales_quantity_reconciliation.sql`)

## 2026-12-03 — Điểm bán ki-ốt con (KH-04/KH-05/KH-10)

- Thêm thao tác tạo cửa hàng con từ danh mục điểm bán; mỗi cửa hàng có kho ki-ốt riêng, mục sidebar và trang ki-ốt cùng các luồng báo cáo/đơn hàng/nhập kho/POS đã có. Dashboard tổng hợp theo điểm bán. Ngừng hoạt động giữ nguyên lịch sử.
- Migration `202612030137_store_kiosk_instances.sql`. Chưa áp dụng cloud/deploy.
## 2026-12-03 — Cửa hàng con: dữ liệu riêng và nhận hàng trả (KH-04/KH-05/KH-10)

- Ẩn món chưa phát sinh khỏi bảng tổng hợp của cửa hàng con; hiển thị lịch sử theo kho nhận. Khi ghi nhận hàng trả từ đơn đã giao, chọn cửa hàng và nhập số lượng thực nhận theo món; database ghi vào kho riêng của cửa hàng đã chọn.
- Migration cập nhật `202612030137_store_kiosk_instances.sql`; chưa áp dụng cloud/deploy.

## 2026-12-04
- Operations Dashboard Food cost/portion now shows recipe cost for one sellable unit at the selected date. Period totals and rates remain historical per-sale-date calculations; migration `202612040141_food_cost_per_portion.sql`. See `HANDOFF.md` for verification and pending UAT.

## 2026-12-04
- Cash entry can create a primary named expense group directly; the bucket-mapping control is removed. Migration `202612040142_cash_primary_expense_groups.sql`. See `HANDOFF.md` for validation and pending UAT.

## 2026-12-04
- Newly created primary expense groups are inserted into the active picker immediately and selected on the voucher; the list is revalidated from PostgreSQL.

## 2026-12-04
- Cash opening balances can be dated before later account activity; earlier activity still requires reconciliation. Added migration `202612040143_cash_opening_balance_date_guard.sql` and a database regression case. See `HANDOFF.md` for verification and pending runtime test / approved-environment rollout. (KH-05/KH-08/KH-10)

## 2026-12-04
- A verified cash opening amount now anchors the balance at its date, so earlier ledger movements remain in history without being counted again after the opening. Same-day and later cash movements continue to count in the cash workspace and Operations Dashboard. Migration `202612040144_cash_opening_balance_anchor.sql`; see `HANDOFF.md` for test evidence and rollout status. (KH-05/KH-08/KH-10)

## 2026-12-04
- Fixed custom target revision matching, enabled changing a custom target's name, and restored a soft-deleted target when deliberately recreated. The UI refreshes the target list after a version conflict. Migration `202612040145_custom_target_revision_identity.sql`; see `HANDOFF.md` for verification and rollout status. (KH-06/KH-08/KH-10)

- KH-06/KH-08/KH-10: Kh?i ph?c trang T?ng quan ?i?u h?nh v? d?ng th?, x?p KPI theo th? t? doanh thu ? chi ph? ? l?i nhu?n ? thu? ? s? d? ti?n m?t/ng?n h?ng; v?n c? ch?n k? ng?y/tu?n/th?ng/qu?/n?m. B?o c?o chi ti?t v? Excel ???c gi? t?i `/app/reports`.

- KH-08/KH-10: X?a thanh Dashboard/B?o c?o b? render tr?ng tr?n trang B?o c?o ?i?u h?nh; d?ng thanh tab chung c?a ?ng d?ng.


## 2026-12-05

- KH-02: ch?m c?ng h? tr? nh?p ?ng l??ng theo nh?n vi?n, ghi d?ng chi li?n k?t v?o S? qu? theo t?i kho?n ?? ch?n; ch?nh ca ??o kho?n ?ng tr??c v? gi? audit.
- B?ng l??ng ghi r? ?? ?ng v? c?n ph?i tr?; chi ph? l??ng kh?ng c?ng kho?n ?ng l?n hai. Migration `202612050148_attendance_payroll_advances.sql`.
- Ki?m tra: DB types, typecheck, lint, diff check v? ghi nh?n tr?c ti?p trong PGlite; test runner v? Next.js build tr?n Windows v??ng `spawn EPERM`, UAT/cloud/deploy c?n ch?.
- KH-02/KH-06/KH-07/KH-08/KH-10: Hiển thị khoản ứng lương trong Tổng quan điều hành, Dashboard vận hành và Báo cáo điều hành dưới chi phí nhân sự, là phần đã trả trước và không cộng lặp. Migration `202612050149_payroll_advance_reporting.sql` đồng bộ nguồn/kỳ báo cáo.
- KH-02/KH-07/KH-08/KH-10: Điều chỉnh chi phí nhân sự có phụ cấp tháng cho kỳ trọn tháng; kỳ lẻ có phụ cấp tháng báo thiếu dữ liệu, không chia giả định. Thêm nút xem dẫn chứng ca ứng và đối chiếu Sổ chi, hiển thị số còn lại sau ứng/trừ. Migration `202612050150_payroll_advance_evidence.sql`.
- Theo ảnh Supabase: migration 150 chạy thành công; migration 149 dừng ở `ADVANCE_REPORT_DECLARATION_MISMATCH` trên database Production. Đã làm phần khai báo biến của 149 tolerant với khác biệt whitespace và xác nhận toàn chuỗi trên PGlite; chưa chạy lại SQL Production. Migration 148 chưa rõ trạng thái.
- KH-06/KH-07/KH-08/KH-10: Tối ưu `/app/strategy`: gom lịch sử 12 tháng vào RPC tổng hợp theo tháng thay cho tối đa hàng trăm lần tổng hợp theo ngày; tách các nguồn dữ liệu, thêm báo lỗi bền vững và thử lại. Migration `202612050151_strategy_finance_history.sql`.

- 2026-12-05: Thẻ #9 Tổng quan điều hành hiển thị riêng giá trị hỗ trợ trên chứng từ hàng hủy tại điểm bán, drill-down sang Dashboard vận hành; không cộng vào chi phí Sổ quỹ để tránh tính trùng. KH-01/KH-07/KH-08/KH-10.
- 2026-12-05: Hoàn thiện #9 đủ hao hụt sản xuất, lượng hủy điểm bán và hỗ trợ theo phiếu; số lượng giữ theo đơn vị, chi phí đã ghi Sổ quỹ giữ riêng. Thêm RPC `dashboard_waste_support_evidence` migration 152. KH-01/KH-03/KH-04/KH-07/KH-08/KH-10.
- 2026-12-05: Theo yêu cầu người dùng, #9 cộng giá trị `support_amount_vnd` của phiếu hủy posted vào số hiển thị cùng recovery đã ghi Sổ quỹ; không đưa phiếu chưa xác nhận chi vào tổng P&L. KH-04/KH-07/KH-08/KH-10.
- 2026-12-05: Sửa drill-down mục #9 từ route không tồn tại `/app/operations` sang route Dashboard vận hành `/app/opsdashboard`. KH-07/KH-08.
- 2026-12-05: Rút ghi chú các thẻ Tổng quan điều hành còn một dòng, bỏ “Xem dẫn chứng” riêng ở thẻ #4; thêm lọc drill-down theo kỳ/nhóm chi cho Sổ chi, phiếu bán, khoản vay, tiền mặt/ngân hàng, phiếu xuất sản xuất và khấu hao; chỉ tiêu dẫn xuất mở đúng dòng báo cáo. Thêm RPC hao hụt/hủy theo khoảng ngày (migration 153). KH-06/KH-07/KH-08/KH-10.
- 2026-12-05: Dashboard vận hành bỏ nhãn phụ “Báo cáo vận hành · dữ liệu PostgreSQL”; tỷ lệ hủy/thu hồi và lỗi sản xuất chỉ còn % theo từng đơn vị, không kèm tử số/mẫu số. Không đổi công thức hoặc trạng thái ngưỡng. KH-03/KH-04/KH-07/KH-08/KH-10.
- 2026-12-05: Tab Kho trên Dashboard vận hành định giá nguyên liệu/bao bì từ lần kiểm gần nhất của từng mặt hàng và đơn giá đã xác minh; thêm dẫn chứng số đếm/phiếu/nguồn giá. Dữ liệu thiếu không thành 0 hay tổng giá trị một phần. Thêm chẩn đoán lỗi RPC và nút thử lại. Migration `202612050154_operations_inventory_latest_count.sql`. KH-01/KH-07/KH-08/KH-10.
