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

# 2026-12-23 — Chạy lại gói báo cáo khi đã có cost_on (KH-05/07/08/09/10)

- Tái hiện lỗi 42701 khi chạy lại SQL 172 cũ. Bản 172 và 173 mới cùng khóa cài đặt, kiểm tra cột, hàm và đối tượng đã có, bỏ qua phiên bản đã đủ và dừng nếu cấu trúc không tương thích. Không ghi đè công thức 173 khi chạy lại 172.
- Trong web chạy `node --import tsx scripts/package-finance-update.ts` để tạo `output/chifaa-finance-172-173.sql`. Gói cài trong một giao dịch trên nền 171, tự bỏ qua bước đã có, kiểm tra công thức giá vốn và trả `FINANCE_173_READY` sau commit. Khi thấy INCOMPLETE hoặc COLUMN_MISMATCH cần đối chiếu schema, không xóa cột hay chứng từ.
- PGlite đạt 16/16 trong 5 tệp và chạy lại 3/3 ca cài đặt. Thử trực tiếp file gộp hai lần trên cấu trúc 172 cũ đều thành công. Giả lập xung đột khi cài 173 xác nhận rollback cả phần 172 và giữ nguyên hàm có sẵn. Typecheck, lint, build và git diff --check đạt. Chưa áp cloud hay xác định phiên bản đang có trên Supabase thật.

# 2026-12-23 — Áp dụng mô hình lãi lỗ khách gửi (KH-01/02/04/05/06/07/08/09/10)

- Thứ tự migration 171 → 172 → 173. Mốc 173 thay quy tắc nhập mua ở 172. Lấy giá vốn từ xuất sản xuất đã ghi sổ, tách nhập kho và trả nợ. Thống nhất Tổng quan, Dashboard vận hành, Báo cáo kết quả kinh doanh, nguồn truy chứng từ và phần xuất báo cáo.
- Khi ghi chi có thể phân loại ngay hoặc phân loại lại theo ngày chi ở phần Lợi nhuận và dòng tiền. Lưu phiên bản có tham chiếu, lý do, quyền, chống ghi trùng và khóa kỳ. Phân biệt hủy đã giảm doanh thu, khoản cá nhân, tiền trả lương, trả nguyên liệu, trả trước, chi một lần, lãi đã tách và nợ chờ tách. Không suy diễn nội dung từ ghi chú cũ.
- Ở chế độ tháng, nhập phần tiền thuê của từng tháng, điện nước và chi định kỳ. Ưu tiên phiếu khớp khoản và tháng, rồi số thật, rồi tạm tính. Với khoản trả gộp phải chọn đã phân bổ riêng và ghi từng tháng. Thuế quản trị theo doanh thu và phần vượt ngưỡng, làm tròn từng tháng. Khi kỳ lẻ thiếu doanh thu năm hoặc mô hình chưa có tỷ lệ thì để trống TNCN. Cần kế toán xác nhận.
- Bổ sung đối chiếu quỹ, chi phí và số dư, bộ phận theo dữ liệu chấm công, so sánh vận hành theo 6 khoảng thời gian, mô phỏng tỷ lệ, chi một lần, chi cố định/biến đổi, hòa vốn và doanh thu mục tiêu. Giả định dự báo chỉnh trong phiên, không ghi thành chỉ tiêu chính thức. Dữ liệu gốc chỉ có ba nhóm SX/BH/VP, chưa suy ra đủ năm nhóm theo mẫu.
- Kiểm chứng cục bộ với 17 tệp kiểm thử, 64/64 đạt, thêm lần kiểm tra lại 5/5 công thức sau chỉnh độ chính xác. Đã chạy db:types, typecheck, lint, build và git diff --check. Đọc workbook ở chế độ chỉ đọc, đối chiếu 66 dòng chi, 7 kết quả lãi lỗ, 14 mốc hòa vốn/mục tiêu và 16 kịch bản doanh thu bằng đầu vào mẫu. Kết quả khớp trong 0,01 đồng cho mô phỏng. Không lưu workbook hoặc chứng từ riêng vào Git.
- Chưa áp cloud, triển khai, kiểm tra giao diện với tài khoản thật hoặc sửa dữ liệu thật. Cần rà soát phiếu cũ, khoản vay chưa tách, hóa đơn thực tế, lệch danh sách xuất sản xuất L05 và ngày bắt đầu theo dõi quỹ. Thiếu đơn giá hoặc nguồn cần đối chiếu theo chứng từ. Các tỷ lệ trong file là mô hình quản trị.

# 2026-12-23 — Tách chi phí thuộc kỳ và dòng tiền thực tế (KH-01/02/05/07/08/09/10)

- Migration 172 sau 171 dùng chung cách tính cho Tổng quan điều hành, Dashboard vận hành và Báo cáo kết quả kinh doanh. Sáu số liệu tách doanh thu, chi phí, lợi nhuận trước thuế khỏi thực thu, thực chi và chênh lệch thu chi. Có danh sách chứng từ phân trang và các dòng đối chiếu trong tệp xuất.
- Theo yêu cầu quản trị ngày 23/12, chi phí nguyên liệu dùng ngày nhập mua đã ghi sổ, gồm mua chịu. Quy tắc này thay cách tính trước ở 168. Xuất sản xuất vẫn dùng để đối chiếu tiêu hao. Thanh toán nhà cung cấp chỉ tác động dòng tiền. Chi phí nhân sự theo kỳ làm việc, dùng bảng lương chốt khi xem trọn kỳ. Ứng lương và trả lương không cộng chi phí lần nữa.
- Phiếu chi và lãi vay có ngày ghi nhận riêng. Kiểm tra khóa kỳ giao dịch và kỳ chi phí khi ghi hoặc điều chỉnh. Sổ quỹ giữ ngày thực thu chi, diễn giải và kỳ nguồn theo quyền. Loại số dư đầu kỳ, kiểm quỹ và giao dịch đã đảo khỏi tổng thu chi.
- Kiểm tra cục bộ đạt 51/51 trong 11 tệp kiểm thử, gồm PGlite nâng cấp 171 → 172, điện 05/12, lương 10/12, mua chịu tháng 11 trả tháng 12, chi trả trước, hai kỳ trái dấu, 100 phiếu, phân quyền, khóa kỳ, điều chỉnh và gửi trùng. Đã tạo lại kiểu dữ liệu, chạy typecheck, lint và build thành công.
- Chưa áp SQL cloud, triển khai hay đối soát dữ liệu thật. Phiếu chi và lãi vay cũ thiếu kỳ dùng ngày thanh toán. Có cảnh báo số phiếu chi chưa tách kỳ và phiếu nhập thiếu liên kết. Chỉ liên kết nhập mua cũ khi có mã chứng từ trong kết quả giao dịch gốc. Cần đối chiếu các ngoại lệ và bản mô phỏng khi khách cung cấp. Giữ nguyên chứng từ đã chốt.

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

# 2026-12-20 — Đối chiếu lợi nhuận tháng 12 (KH-02/04/05/07/08/10)

- Kiểm tra chỉ đọc mục 2, 9, 10, 12, 13. Truy vấn cục bộ output/doi-chieu-loi-nhuan-2026-12.sql trả 9 nhóm trên PGlite. Dữ liệu giả tái hiện lãi 200 cộng phiếu tài chính 200, mua tài sản 1.200 cộng khấu hao 100, loại purchase và giữ other. Không kết luận phiếu thật trùng chỉ vì trùng tiền.
- Chưa đọc được chứng từ production do thiếu kết nối. Cần đối chiếu kết quả với kỳ của ảnh trước khi đề xuất điều chỉnh. Không thay đổi ứng dụng, schema hoặc dữ liệu.

# 2026-12-20 — Tránh trừ tiền nhập nguyên liệu hai lần (KH-05/KH-07/KH-08/KH-10)

- Migration 202612200168 lọc đúng mã purchase trong executive_finance_summary và dashboard_summary. dashboard_period_summary lấy tổng theo ngày. Không sửa chứng từ, tồn kho, giá xuất, dòng tiền hoặc công nợ. Khi mở mục 13 từ Tổng quan, bộ lọc riêng pnl=1 bỏ purchase. Sổ quỹ thông thường vẫn có đầy đủ phiếu.
- Trên Tổng quan, Dashboard vận hành và Báo cáo điều hành, mục 9 chỉ lấy recovery_vnd như PBT. Hỗ trợ phiếu hủy hiển thị riêng để đối chiếu. Theo xác nhận ngày 20/12, giữ công thức GTGT và TNCN có thể âm khi lỗ, dùng chung hàm tính thuế quản trị.
- PGlite và kiểm thử công thức đạt 8/8. Mua 10 × 500 rồi xuất 4 ghi giá vốn 2.000, chi phí khác 0. Trộn purchase 700.000 và other 20.000 chỉ tính 20.000 vào mục 13. Đã kiểm tra nhập ngân hàng, tiền mặt, mua chịu, gửi lại và quyền. Typecheck, lint, build đạt.
- Lượt toàn bộ trước khi sửa kiểm thử đọc expense_id và thêm ca xuất một phần đạt 310/321. Ca đọc sai ID đã đạt khi chạy lại. Cả 10 lỗi khác tái hiện trên schema đến 167 ở commercial-catalogs, connected-entry, database, deploy-package, recipe-formula-flow và workflows. Chưa chạy lại toàn bộ sau chỉnh test. Log cục bộ output/pnl168-*.log.
- Chưa áp SQL cloud, triển khai web hoặc UAT. Khi được phép, áp 168 sau 167 trước khi cập nhật web. Đối chiếu mục 13 với phiếu chi thực tế cùng kỳ. Phiếu nhập ghi thủ công sai mã chưa thể tự nhận diện. Chưa xác minh số lãi/lỗ thực tế.

# 2026-12-18 — Tương thích gửi đơn ki-ốt (KH-04/05/10/12)

- Tái hiện trên PGlite sau 166, gọi 6 tham số từ web cũ báo 42883. Ảnh chỉ có thông báo chung, chưa xác minh mã lỗi cloud. Migration 167 sau 166 dùng một RPC với p_warehouse tùy chọn. Chỉ suy ra kho nếu đúng một kho ki-ốt hoạt động. Nếu có nhiều kho cần tải web mới và chọn kho. Giữ quyền, khóa chống trùng và xuất tồn khi duyệt.
- Hộp xác nhận hiển thị kho xuất và điểm nhận. Lỗi máy chủ từ chối cho phép sửa giỏ, lỗi mạng chưa rõ kết quả giữ yêu cầu và mã cũ để thử lại.
- 11/11 kiosk-workflow đạt, gồm gửi 6 và 7 tham số, thiếu kho, nhiều kho, quyền, gửi lại và kiểm tra xuất tồn. db:types, typecheck, lint và build đạt. Chưa chạy toàn bộ suite, chưa kiểm tra trình duyệt thực tế hoặc áp SQL cloud, chưa triển khai.

# 2026-12-18 — Xuất kho khi duyệt đơn POS ki-ốt (KH-01/03/04/05/09/10/12)

- Theo yêu cầu mới, migration 202612180166_kiosk_order_stock.sql lưu kho nguồn tách khỏi điểm nhận. Duyệt tại Khách hàng xuất các lô theo ngày nhận rồi UUID, ngày xuất là ngày duyệt tại Việt Nam. Thiếu tồn thì rollback toàn đơn. Hủy trước giao đảo phiếu liên kết, muốn sửa lượng sau duyệt cần hủy và đặt lại. Giữ bước giao và thanh toán/công nợ, không tự nhập ngược vào cùng kho. Loại đơn này khỏi kế hoạch, bàn sản xuất, nhu cầu nguyên liệu và trừ tồn thành phẩm.
- Không chuyển đơn đã duyệt theo luồng cũ. Đơn POS cũ chờ duyệt thiếu kho chỉ tự chọn nếu có một kho ki-ốt hoạt động, nếu nhiều kho cần từ chối và tạo lại đúng nguồn. Đơn portal thường giữ luồng cũ.
- Đạt 29/29 ca trong kiosk-workflow, approved-order-management, store-production, order-requirements, production-planning-sources và order-summary trên môi trường cục bộ. Có ca PGlite kiểm tra thiếu tồn, từ chối, quyền, duyệt lặp, xuất nhiều lô, hủy, chặn đảo rời, giao ghi nợ không giảm thành phẩm hoặc tự nhập lại. Sửa ca tổng trả cũ để gọi đúng vai trò và đọc kết quả dạng bảng. Đã tạo lại DB types, typecheck, lint và build đạt. Sau chỉnh cache chi tiết đơn đã kiểm tra lại tsc và ESLint tệp liên quan.
- Chưa chạy toàn bộ suite hoặc UAT trình duyệt, chưa áp SQL cloud hay deploy. Khi được phép cần áp 166 sau 165 và triển khai web đồng bộ vì RPC tạo đơn thêm p_warehouse.

# 2026-12-16 — Xóa điểm bán khỏi danh mục, giữ chứng từ và tên cũ (KH-04/KH-05/KH-09/KH-10)

- Owner chốt xóa vĩnh viễn bản ghi danh mục, giữ chứng từ/số tiền/tên cũ trong lịch sử. Luồng này thay phương án chỉ ngừng hoạt động của checkpoint 15/12 bên dưới.
- Migration `supabase/migrations/202612160165_delete_store_preserve_history.sql`: tạo danh tính lịch sử trong schema private, backfill dưới khóa bảng rồi chuyển 17 FK sang danh tính này. Xóa vật lý `public.stores`; chứng từ và tham chiếu UUID gốc không bị viết lại, nên số tiền/version/snapshot vẫn giữ nguyên. Danh tính đã xóa không thể được dùng lại làm bản ghi danh mục; dùng lại mã sinh UUID mới. Vô hiệu hóa store_users, thu hồi link đặt hàng kèm audit, giữ cửa hàng con và kho để bảo toàn hàng tồn.
- Sửa các RPC đọc lịch sử đơn, giao hàng, doanh thu/công nợ, ki-ốt, Dashboard và chiến lược để lấy tên/mã lịch sử; các danh sách lựa chọn và kiểm quyền vẫn dùng danh mục hiện hành. Thu công nợ cũ vẫn theo UUID gốc qua RPC có quyền và chứng từ. Private snapshot/view không cấp đọc trực tiếp cho API roles. Không đổi chữ ký RPC hoặc public schema; db:types đã chạy và generated types không có thay đổi nội dung.
- Frontend thay hộp thoại thành “Xóa vĩnh viễn”, nêu rõ giữ lịch sử/công nợ/tồn kho, thu hồi truy cập/link, giữ cửa hàng con; bỏ lối ngừng hoạt động trong hộp thoại và mở lại thao tác xóa theo yêu cầu mới. Invalidate danh mục, link đặt hàng, options, workspace và lịch sử đơn sau thành công.
- Bằng chứng: 3/3 kiểm thử tích hợp xóa/ki-ốt/quyền đạt; 6/6 hồi quy tài chính và hiệu quả điểm bán đạt; 3/3 hồi quy danh mục/giá/xóa đạt; typecheck, lint, production build và generator DB types đạt. Các ca mới kiểm tra migration trên DB đã có chứng từ, so nguyên dòng dữ liệu trước/sau, báo cáo giữ tên/số tiền, thu nợ sau xóa, rollback toàn bộ khi lỗi sau thu hồi link, idempotency/version/quyền bị thu hồi, chặn đơn mới/duyệt đơn sau xóa, private access và mã tái sử dụng. Chưa chạy lại toàn bộ suite; lỗi INVALID_ORDER do test discount ngày cũ ở checkpoint trước không thuộc phạm vi sửa này.
- Chưa áp SQL cloud, chưa deploy/UAT trình duyệt, chưa xóa ĐB10 trên hệ thống thật; chưa commit/push. Phát hành cần áp migration 165 sau 164 trên DB đã backup và triển khai frontend tương ứng. SQL không chứa mã/UUID điểm bán thật và không tự xóa điểm nào khi áp migration; thao tác xóa diễn ra khi người dùng bấm xác nhận trên app.
- Hoàn tác: lỗi migration tự rollback toàn transaction. Sau commit, giữ private identities/FK và dùng forward fix; không drop registry/CASCADE hoặc tái tạo danh mục từ lịch sử trên DB đang chạy. Rollback schema/history chỉ từ backup đã thử restore trên DB riêng theo DEPLOYMENT_GUIDE.md.

# 2026-12-15 — Lối ngừng hoạt động khi không thể xóa điểm bán (KH-04/KH-09/KH-10)

- Ảnh báo `STORE_REFERENCED`: RPC 138 cố ý từ chối xóa vật lý khi có khóa ngoại; chưa truy vấn dữ liệu thật để xác định liên kết cụ thể của ĐB10. Giữ nguyên bảo vệ lịch sử, không xóa dây chuyền hay áp SQL cloud.
- Hộp thoại xóa bổ sung nút “Ngừng hoạt động…” mở form danh mục với active=false để người dùng kiểm tra rồi lưu qua RPC hiện có (quyền/version/idempotency/audit). Sau lỗi có liên kết, hướng dẫn rõ cách xử lý và vô hiệu hóa xóa lại; điểm đã ngừng có thông báo riêng. Không cho chuyển luồng khi lần xóa chưa được xác nhận. Làm mới cache store-kiosks sau lưu danh mục.
- PGlite danh mục: 7/8 đạt, gồm xóa điểm chưa liên kết, chặn xóa điểm có liên kết, ngừng hoạt động giữ liên kết tài khoản/giá riêng/audit, kiểm quyền, idempotency và chặn version cũ. Ca discount matrix không đạt do submit_order ngày 03/12/2026 báo INVALID_ORDER; chưa sửa trong phạm vi này. Typecheck/lint/diff check đạt; build đang được kiểm tra, kết quả ghi bổ sung bên dưới.
- Kết quả cuối: production build đạt; typecheck/lint/diff check đạt. Còn lại: chưa UAT trình duyệt, chưa xác định FK cụ thể trên dữ liệu thật, chưa commit/push/deploy; ĐB10 trên hệ thống đang chạy chưa bị thay đổi. Không cần migration mới.

# 2026-12-14 — Không hiển thị khoản thu dư trong danh sách thu nợ (KH-05/KH-10)

- Form Thu tiền / thu nợ chỉ liệt kê khoản phải thu có số dư dương, loại khoản đã tất toán, âm hoặc chưa rõ số dư; kiểm tra lại điều kiện trước khi gửi RPC. Bảng Công nợ giữ dòng âm để đối soát nhưng đổi loại thành “Thu dư / cần đối soát”, hiển thị giá trị tuyệt đối cùng nhãn rõ ràng. Không thay đổi chứng từ/số dư PostgreSQL, không tự tạo hoàn tiền hoặc điều chỉnh tiền mặt.
- Thêm helper Decimal dùng chung cho bộ lọc/nhãn và kiểm thử số âm -195000, số dương 84250, 0, null, sai định dạng và số vượt giới hạn integer chính xác của JavaScript. Typecheck, lint, production build, git diff --check và 2/2 kiểm thử đạt. Chưa UAT trình duyệt, chưa commit/push/deploy; thay đổi này không cần migration mới.

# 2026-12-13 — Hỗ trợ hủy tại điểm cấn đơn kế tiếp (KH-04/KH-05/KH-09/KH-10)

- Người dùng chốt hai chính sách: hủy hỗ trợ tại điểm dùng giá thu hồi riêng, cấn đơn tiếp; hủy ki-ốt dùng giá bán, giảm doanh thu ngày hủy. Ghi quy tắc vào tài liệu yêu cầu.
- Migration 164 thêm loại `destroyed_credit`: dùng cơ chế snapshot giá thu hồi trên từng dòng và cấn trừ có liên kết hiện có; không nhập kho, không điều chỉnh công nợ/doanh thu đơn gốc. Bổ sung nguồn credit trong chi tiết đơn và RPC giao hàng; số lượng hủy vào đối chiếu mục tiêu. Giao diện Đơn hàng có hai nút hủy với mô tả chính sách. Giá hỗ trợ hiện được người dùng nhập/xác nhận cho từng phiếu, chưa có danh mục giá hỗ trợ riêng tự điền.
- Kiểm tra: typecheck, lint, production build, git diff --check đạt. PGlite hồi quy chọn lọc đạt 2/2 (gồm setup công thức và kiểm tra hỗ trợ 5 × 12.000, không nhập kho/giảm đơn gốc, idempotency, cấn 60.000 vào đơn kế tiếp, chặn đảo khoản đã cấn; hủy ki-ốt giảm doanh thu đúng ngày). Suite workflows đầy đủ đạt 15/17; còn assertion kiosk_return_quantity_totals và FINISHED_GOODS_VERSION_CONFLICT ngoài kịch bản mới.
- Chưa áp SQL cloud, chưa deploy/UAT, chưa commit/push. Không tự chuyển phiếu hủy cũ sang chính sách mới. Các công nợ âm/phiếu thu đã ghi trước lúc hủy trong ảnh vẫn cần đối chiếu tiền thực thu và điều chỉnh có tham chiếu; tính năng này không tự sửa tiền mặt của các phiếu cũ.

# 2026-12-11 — Sửa nhãn tài khoản và lỗi chữ trong kiểm quỹ (KH-05/KH-09/KH-10)

- Ảnh người dùng cho thấy nhãn `undefined · Tiền mặt` do UI đọc `row.code` trong khi `cash_count_workspace` chỉ trả trường `id/name/balance_vnd/kind`; nhãn nay chỉ hiện mã nếu có, nếu không hiển thị tên tài khoản. Sửa phần hướng dẫn Sổ quỹ bị lưu thành dấu `?`, và thay HTML entity/chuỗi mất dấu trong nút, lịch sử và hộp thoại hoàn tác bằng tiếng Việt Unicode.
- Kiểm tra: `npm run typecheck` đạt; `npm run lint` đạt; `npx tsx --test --test-isolation=none tests/cash-count.test.ts` đạt 3/3; `git diff --check` đạt. Chưa UAT trình duyệt, chưa commit/push/deploy.# 2026-12-10 — Đồng nhất duyệt hàng loạt với thao tác từng điểm (KH-03/KH-10)

- Phản hồi người dùng: duyệt từng điểm được nhưng duyệt tất cả không được. Tách chung hàm completeStore để cả nút từng điểm và hàng loạt dùng đúng cùng RPC, payload, khóa idempotency và xử lý trường hợp không cần sản xuất. Hàng loạt gọi từng điểm tuần tự; dùng số đã nhập nếu người dùng đã xác nhận điểm đó, nếu chưa thì áp dụng mặc định như checkbox hoàn tất của từng điểm; lỗi một điểm không dừng các điểm sau.
- Bằng chứng sau chỉnh: 5 kiểm thử store-production đạt; typecheck, lint và production build đạt. Chưa UAT trình duyệt.
# 2026-12-10 — Duyệt ghi sản xuất hàng loạt theo điểm bán (KH-03/KH-07/KH-09/KH-10)

- Phân biệt thao tác “xác nhận đủ tồn” cũ (chỉ sẵn sàng giao) với thao tác mới “Duyệt & sản xuất tất cả”. Chỉ hiện khi có quyền ghi sản xuất và duyệt.
- Tác vụ mới lấy các điểm bán có đơn đã duyệt và chưa sẵn sàng; mở bước xác nhận, ghi sản lượng chính theo lượng đơn, mặc định sản xuất thêm/lỗi bằng 0, sau đó gọi RPC hoàn tất theo từng điểm để giữ liên kết đơn, phiếu sản xuất, nguyên liệu và trạng thái sẵn sàng.
- Mỗi điểm bán là một giao dịch riêng. Thiếu công thức/nguyên liệu ở điểm nào thì điểm đó được báo lỗi; những điểm đã ghi thành công vẫn giữ nguyên và kết quả liệt kê phần chưa duyệt.
- Bằng chứng: 5 kiểm thử store-production đạt (gồm mặc định số lượng bulk và kiểm thử PGlite tồn kho/audit); typecheck, lint và production build đạt. Chưa UAT trên trình duyệt.
# 2026-12-10 — Kiểm quỹ thực tế và phiếu điều chỉnh có liên kết (KH-05/KH-09/KH-10)

- Thêm khu vực kiểm quỹ trong Sổ quỹ: chọn tài khoản có số dư đầu kỳ đã xác minh, nhập tiền đếm, xem chênh lệch `thực tế − sổ`; yêu cầu ghi chú và ngày kiểm là hôm nay.
- Khi xác nhận, RPC khóa theo tài khoản, kiểm lại số dư xem trước, kiểm tra quyền/kỳ mở, lưu bản ghi kiểm quỹ bất biến và cùng giao dịch tạo phiếu quỹ chiều Thu khác hoặc Chi khác bằng số dương. Phiếu liên kết trực tiếp với bản ghi kiểm; trường hợp khớp chỉ lưu kết quả, không tạo giao dịch. Không tạo expense nên không ảnh hưởng lợi nhuận. Lịch sử kiểm quỹ hôm nay hiển thị trong Sổ quỹ.
- Migration: `supabase/migrations/202612100160_cash_count_reconciliation.sql`; chưa áp lên Supabase cloud hay production. Cập nhật generated DB types và chọn overload public RPC có nhiều tham số nhất để tránh trùng khóa `save_custom_target`.
- Bằng chứng: chạy generator DB types đạt; typecheck đạt; lint đạt; 3 kiểm thử PGlite kiểm tra chênh lệch/phiếu liên kết/idempotency, phát hiện preview lỗi thời và kiểm quỹ khớp đều đạt. Production build bị môi trường chặn bởi `spawn EPERM`; chưa UAT trình duyệt.
# 2026-12-10 — Sửa placeholder phiếu chi bị hiện mã HTML (KH-05/KH-08/KH-10)

- Thay chuỗi entity HTML đặt trong biểu thức JavaScript của placeholder `<option>` bằng chuỗi Unicode escape để React hiển thị “Chọn...” / “Không cộng thêm” thay vì nguyên văn `&#...;`.
- Đối chiếu `submit_entry` và schema: số tiền được parse từ chữ số không dấu; khoản chi ghi `cash_ledger` theo chiều `out` với số tiền dương. Không cho nhập khoản chi âm để bù chênh lệch. Nhóm chi phí “tiền chênh lệch” chỉ dùng phân loại chi phí thực tế; chênh lệch kiểm quỹ cần dùng phiếu điều chỉnh/thu chi đúng chiều và diễn giải, không đảo dấu khoản chi.
- Bằng chứng: typecheck chạy riêng đạt; lint đạt; git diff --check đạt. Toàn bộ npm test không đạt: có nhiều test file không tải được do spawn EPERM, cùng một số assertion lỗi ngoài phạm vi (expense-category, receivable description, payroll advance, kiosk/production). Production build cũng dừng với spawn EPERM. Chưa thể xác nhận UAT trình duyệt; chưa thay đổi SQL/database hay triển khai.
# 2026-12-07 — Tự khai báo công thức cho mục tiêu tùy chỉnh (KH-06/KH-08/KH-10)

- Form Kế hoạch & mục tiêu cho phép tạo công thức tỷ lệ `(A ± B) ÷ C × hệ số`; A/B/C lấy từ danh sách nguồn tài chính được kiểm soát, kỳ hiện hỗ trợ lũy kế tháng. Nhập tên có thể gợi ý cấu hình cho mục tiêu bảo trì/thiết bị và vay/lãi; người dùng chọn/điều chỉnh nguồn và hệ số trước khi lưu.
- Lưu cấu hình ở `targets.formula_config`, ghi vào `entry_journal` qua RPC có kiểm quyền, version conflict, idempotency; `operations_target_formulas` chỉ trả cấu hình cho người có quyền dashboard + targets. Dashboard tự tính Decimal, hiện phép thế số, giữ N/A khi thiếu mẫu số/nguồn và so với trần phần trăm. SQL chỉ chấp nhận source keys allowlist; không nhận biểu thức SQL/tên cột tự do.
- Migration mới `supabase/migrations/202612070159_custom_target_formulas.sql`; chưa áp lên Supabase cloud, chưa deploy hoặc UAT.
- Kiểm tra: typecheck, lint, production build và `git diff --check` đạt; ba test chọn lọc về công thức/hệ số/RPC persistence/allowlist đạt 3/3. Toàn suite `connected-entry.test.ts` còn 2 lỗi có sẵn ngoài phạm vi (manual receivable note thiếu expected rejection; payroll test bị `PAYROLL_MONTH_POSTED`).
- Giới hạn còn lại: công thức tự tạo hiện là tỷ lệ có dạng `(A ± B) ÷ C × hệ số`; chưa hỗ trợ số học tổng quát, nhiều toán tử hoặc kỳ khác tháng.
- Sửa theo ảnh người dùng: thay chuỗi hướng dẫn bị lỗi mã hóa bằng HTML entities; khi sửa mục tiêu custom cũ chưa có `formula_config`, nạp gợi ý theo tên (gồm A/B/C, phép cộng và hệ số 100) để không mở form trống.
- Tinh gọn theo phản hồi giao diện: mặc định chọn khoản chi chính và khoản chi cộng thêm; mẫu số doanh thu thuần và hệ số 100% được áp tự động. Công thức tự chọn được chuyển vào chế độ “nâng cao”. Không đổi schema/RPC.

# 2026-12-07 — Công thức cho hai mục tiêu tùy chỉnh trên Dashboard vận hành (KH-06/KH-08/KH-10)

- Đăng ký alias mục tiêu “Bảo trì, tân trang, bổ sung trang thiết bị (%)” thành `(chi phí sửa chữa/bảo trì + khấu hao) ÷ doanh thu thuần × 100%`; “Vay nợ, lãi vay (%)” thành `(lãi vay đã trả + chi phí tài chính) ÷ doanh thu thuần × 100%`. Lũy kế tháng tới ngày xem; không tính tiền vay nhận về/trả gốc. Nguyên giá mua thiết bị mới không có trong công thức P&L này.
- Dashboard hiện công thức thay số thực tế dưới dòng tỷ lệ, sửa giới hạn thành `≤ x%` và đánh giá đạt/vượt trần. Custom target khác vẫn giữ “chưa có công thức/mẫu số”; thêm công thức mới cần đăng ký alias, nguồn tử số/mẫu số, kỳ và phép so sánh ở `custom-target-formulas.ts` và `operations-dashboard.tsx`. Không đổi schema/SQL.
- Bằng chứng: test công thức mục tiêu 3/3, typecheck, lint, production build và `git diff --check` đạt. Chưa UAT tài khoản thật; chưa áp SQL hay deploy.
# 2026-12-07 — Chi tiết thẻ chi phí nhân sự sang Bảng lương theo tháng (KH-02/KH-08/KH-10)

- Thẻ #4 `Chi phí nhân sự` trên Tổng quan điều hành mở `/app/payroll` và giữ ngày chọn để vào đúng tháng lương.
- Bảng lương thêm báo cáo gộp theo nhân viên: lương + phụ cấp, ứng lương, khấu trừ và còn phải trả; nhân viên có ca ở nhiều bộ phận được gộp một dòng, cộng tiền bằng Decimal. Thêm tổng kỳ cùng bốn chỉ tiêu trên.
- Giữ nguyên bảng chi tiết theo ca/bộ phận và danh sách phiếu ứng lương hiện có. Kiểm tra phép tính hồi quy trong `web/tests/payroll-summary.test.ts`.
- Bằng chứng tại checkpoint hiện tại: typecheck, lint, payroll summary test, executive card formula tests, production build và `git diff --check` đạt. Chưa có browser UAT trên ứng dụng thật.

# 2026-12-07 — Tính chi phí nhân sự khi ngày sản xuất chưa có ca chấm công (KH-02/KH-07/KH-08)

- Người dùng đã áp dụng migrations 156 và 157. Đối chiếu ảnh SQL Editor xác nhận tháng 12 có lô sản xuất ngày 07/12 nhưng không có ca chấm công đã chốt cùng ngày; truy vấn ca thiếu snapshot đơn giá trả về 0 dòng.
- Nguyên nhân: `executive_finance_summary` đặt `staff_cost = null` cho cả kỳ nếu tồn tại bất kỳ ngày sản xuất nào không có attendance shift. Điều này làm mất khoản lương/phụ cấp/ứng lương đã ghi nhận ở các ngày khác và chặn PBT cùng các dòng thuế/PAT.
- Thêm migration `supabase/migrations/202612070158_payroll_cost_survives_unattended_production_day.sql` để bỏ điều kiện xóa toàn bộ chi phí nhân sự; vẫn chỉ cộng lương, phụ cấp và ứng lương có chứng từ, không tự tạo lương cho ngày thiếu ca. Hai lần chạy trên cloud đều dừng an toàn trước khi cập nhật hàm vì cách khớp chuỗi/regex chưa phù hợp `pg_get_functiondef`; migration hiện định vị khối bằng mốc nguồn và câu gán `staff_cost=null` để tránh phụ thuộc khoảng trắng. Người dùng cần chạy lại toàn bộ file 158; chưa có bằng chứng cloud thành công.
- Thêm hồi quy vào `web/tests/executive-dashboard.test.ts` với một ngày sản xuất không có ca trong kỳ và lương tháng có chứng từ.
- Kiểm tra: `git diff --check` đạt. PGlite suite chưa chạy được ở checkpoint này do Windows `spawn EPERM` khi esbuild khởi chạy; cần chạy lại. Chưa áp migration 158 lên cloud hoặc deploy. Cần người dùng áp dụng migration 158 rồi refresh Báo cáo điều hành để xác nhận giá trị nguồn thực tế.

# 2026-12-07 — Ẩn khung nhóm phụ trên Tổng quan điều hành & đồng bộ 7 nhóm chi phí chính Sổ thu – chi với thẻ P&L (KH-05/KH-07/KH-08/KH-10)

- **Ẩn khung `Các nhóm chi phí chính · Sổ thu – chi` trên `/app`**: cập nhật `web/features/dashboard/dashboard.tsx` và `web/app/app/page.tsx` để bỏ phần hiển thị khối thẻ riêng bên dưới lưới 20 thẻ KPI chính; toàn bộ việc xem tổng & lọc chi tiết quay về 7 thẻ P&L chuẩn (5, 6, 7, 8, 10, 12, 13).
- **Đồng bộ `expense_categories` và bổ sung 3 nhóm chi phí mới trong Sổ quỹ (`supabase/migrations/202612070157_cash_expense_groups_pnl_alignment.sql`)**:
  - Mở rộng `report_bucket` hợp lệ lên 8 nhóm (`office`, `marketing`, `fixed`, `delivery`, `recovery`, `maintenance`, `financial`, `other`) và cập nhật hàm `public.create_expense_category`.
  - Đổi tên 4 nhóm sẵn có sang tên tiếng Việt đồng nhất (không kèm tiếng Anh): `fixed` → `Chi phí cố định`, `office` → `Chi phí văn phòng, quản lý`, `marketing` → `Chi phí marketing`, `other` → `Thu nhập/chi phí khác`.
  - Thêm 3 nhóm chính còn thiếu khớp thẻ P&L: `delivery` → `Chi phí vận chuyển, giao hàng`, `maintenance` → `Sửa chữa, bảo trì, khấu hao`, `financial` → `Chi phí lãi vay và tài chính`.
  - Cập nhật `executive_finance_summary`, `dashboard_summary` và `dashboard_period_summary` để cộng `delivery`, `maintenance`, `financial` vào `costs`, `cost_total_vnd` và `revenue_after_costs_vnd` (giữ `null` khi thiếu quyền `expenses:view`).
- **Liên kết đồng bộ Tổng quan điều hành / Báo cáo điều hành / Dashboard vận hành / Sổ quỹ (`dashboard.tsx`, `executive-report.tsx`, `operations-dashboard.tsx`, `entry-workspace.tsx`)**:
  - Mục `8` đọc từ nhóm `delivery`; mục `10` cộng `depreciation_vnd + maintenance_vnd`; mục `12` cộng `interest_paid_vnd + financial_vnd`; mục `11` dùng `PBT + tài chính + thu/chi khác`.
  - Bấm `Xem chi tiết →` trên tất cả 7 thẻ (5, 6, 7, 8, 10, 12, 13) đều nhảy sang `/app/cash?bucket=...&start=...&end=...`, hiển thị danh sách từng phiếu chi cấu thành nên tổng tiền nhóm và bảng Sổ quỹ tương ứng; mục `10` và `12` kèm thêm liên kết dẫn tới chi tiết khấu hao / lãi vay. Bộ lọc `Lọc nhóm chính` trên Sổ quỹ ghi đè được `?bucket=` nếu người dùng đổi nhóm lọc trực tiếp.
- **Kiểm thử & bằng chứng**: chạy `npm --prefix web run db:types` (107 bảng / 146 RPC); thêm test trong `web/tests/cash-expense-categories.test.ts`. Sau chỉnh sửa cuối cùng đã chạy đạt: `npx --prefix web tsx --test --test-name-pattern="aligned 7 P&L primary expense groups" tests/cash-expense-categories.test.ts` (1/1 đạt), `npx --prefix web tsx --test tests/expense-groups.test.ts tests/executive-dashboard.test.ts tests/domain.test.ts` (16/16 đạt), `npm --prefix web run typecheck`, `npm --prefix web run lint` (`--max-warnings=0`), `npm --prefix web run build` và `git diff --check`. Lưu ý test cũ dòng 6 trong `cash-expense-categories.test.ts` vẫn fail sẵn trước đó do `submit_entry('expense')` trả về `expense_id` thay vì `id`. Chưa áp SQL `202612070157` lên Supabase cloud và chưa commit/push/deploy.

# 2026-12-05 — Lọc & tổng tiền theo nhóm chính ở Sổ quỹ thu – chi và thẻ nhóm tự động trên Tổng quan điều hành (KH-05/KH-07/KH-08/KH-10)

- Không cần SQL migration mới: tái sử dụng trực tiếp bảng `public.expense_categories` và `public.expenses` với RLS `expenses:view`.
- **Helper dùng chung** (`web/features/cash/expense-groups.ts`): bổ sung `summarizeExpenseGroups` (giữ đủ toàn bộ nhóm chi phí chính đang hoạt động kể cả nhóm mới tạo chưa phát sinh phiếu để tự hiện thẻ trên Tổng quan), `sumExpenseItems` (cộng `Decimal` chính xác) và `cashRowGroupLabel` (gắn nhãn nhóm cho từng dòng Sổ quỹ).
- **Sổ quỹ thu – chi (`/app/cash`)** (`web/features/entry/entry-workspace.tsx`, `web/features/entry/entry-workspace.css`):
  - Thêm cột `Nhóm` trong bảng Sổ quỹ và bộ lọc `Lọc nhóm chính` trên thanh công cụ cho toàn bộ nhóm trong `expense_categories` (kể cả nhóm người dùng tự tạo như *Lương nhân sự*, *Nhập hàng*, *Tiền điện*).
  - Khi lọc theo nhóm chính: hiển thị dải tóm tắt `.cash-group-summary` với tên nhóm, số lượng phiếu và **Tổng số tiền** cộng chính xác theo nhóm, đồng thời hiển thị dòng tổng ở chân bảng (`<tfoot>`).
  - Hỗ trợ tham số URL `?category=<code>&start=...&end=...` từ Tổng quan điều hành để mở khung `Chi tiết nhóm chính: <Tên nhóm>` liệt kê đầy đủ từng phiếu chi tính nên con số tổng trong kỳ (kèm dòng tổng và nút `Bỏ lọc`).
- **Tổng quan điều hành (`/app`)** (`web/app/app/page.tsx`, `web/features/dashboard/dashboard.tsx`):
  - Bổ sung mục **Các nhóm chi phí chính · Sổ thu – chi** ngay dưới lưới 20 thẻ chỉ tiêu chính, tự động lấy tất cả nhóm `active=true` từ `expense_categories` và cộng `expenses` (`status='posted'`) trong kỳ đang xem (`Ngày` / `Tuần` / `Tháng` / `Quý` / `Năm`).
  - Mỗi thẻ hiển thị tên nhóm, tổng số tiền (tỉ lệ `%` trên doanh thu thuần), số phiếu chi trong kỳ và nút `Xem chi tiết →` dẫn thẳng tới `/app/cash` để xem đúng các phiếu chi cấu thành con số đó. Che nội dung khi tài khoản thiếu quyền `expenses:view`.
- **Kiểm thử & bằng chứng**: thêm `web/tests/expense-groups.test.ts`; sau chỉnh sửa cuối cùng đã chạy đạt `npx --prefix web tsx --test tests/expense-groups.test.ts tests/domain.test.ts` (9/9 đạt), `npm --prefix web run typecheck`, `npm --prefix web run lint` (`--max-warnings=0`), `npm --prefix web run build` và `git diff --check`. Chưa chạy browser UAT trực quan trên bản deploy; chưa commit/push.

# 2026-12-05 — Ứng lương trực tiếp tại Bảng lương tháng & đơn giá lương theo bộ phận (KH-02/KH-05/KH-08/KH-09/KH-10)

- **Ứng lương tại `09 · Bảng lương theo bộ phận`**:
  - **SQL migration** (`supabase/migrations/202612050156_payroll_advances_and_department_rates.sql`): tạo bảng `public.payroll_advances` (kèm RLS, audit trigger `payroll`, immutability trigger chỉ cho hoàn tác sang `'reversed'`), thêm cột `cash_ledger.payroll_advance_id` và chỉ mục duy nhất khi còn hiệu lực. Bổ sung action `'payroll_advance'` trong `private.entry_module`, `public.submit_entry`, `private.submit_entry` và `private.reverse_entry`: khi ghi ứng lương sẽ tự tạo phiếu chi `'out'` tương ứng trên `cash_ledger`; khi sửa/xóa sẽ tự hoàn tác bút toán chi cũ.
  - Cập nhật `private.entry_payroll` và `private.entry_payroll_version` để cộng cả ứng lương phát sinh theo phiếu tháng vào `advance_vnd` và trừ sẵn khỏi `payable_vnd` (`Còn phải trả (đ)`), đồng thời hiển thị nhân viên đã ứng kể cả khi chưa có ca công trong tháng.
  - Cập nhật `executive_finance_summary`, `dashboard_period_summary` và `payroll_advance_evidence` để phản ánh ngay khoản ứng lương vào `Chi phí nhân sự` (dòng 4 & 4a) theo nguyên tắc `greatest(earned_vnd, shift_adv + standalone_adv)` từng nhân viên — hiển thị sớm khi mới ứng và không cộng trùng khi đã chấm công vượt mức ứng.
  - **Giao diện** (`web/features/entry/entry-workspace.tsx`, `web/features/entry/entry-workspace.css`, `web/features/dashboard/payroll-advance-evidence.tsx`): thêm nút `+ Ứng lương` ở tiêu đề và từng dòng nhân viên trên `/app/payroll`, hỗ trợ chọn `Ngày chi ứng` thuộc tháng lương, xem trước `Còn phải trả` sau ứng, danh sách `Phiếu ứng lương trong tháng` có Sửa/Xóa (hoàn tác cả phiếu chi ở Sổ quỹ), và cập nhật hộp thoại dẫn chứng ứng lương trên Dashboard.
- **Đơn giá lương mặc định theo Bộ phận & hiển thị chi tiết khi Chấm công**:
  - **SQL migration 0156**: thêm cột `departments.hourly_rate_vnd`, cho phép chỉnh sửa qua `save_catalog('departments')` với kiểm tra quyền `payroll:create + payroll:approve` (`FORBIDDEN_PAYROLL`), và dùng `coalesce(pay.hourly_vnd, dept.hourly_rate_vnd)` trong `private.post_attendance`, `private.submit_entry('attendance')`, `private.commercial_catalog('employees')` và `private.entry_workspace('attendance')` (ẩn hoàn toàn khi tài khoản thiếu `payroll:view`).
  - **Giao diện** (`web/features/catalog/definition.ts`, `web/features/catalog/catalog-page.tsx`, `web/features/catalog/commercial-workspace.tsx`, `web/features/entry/entry-workspace.tsx`): thêm trường `Mức lương/giờ (đ)` ở `Danh mục → Bộ phận`, hiển thị kèm mức lương bộ phận ở `Danh mục nhân viên` cùng liên kết sang `/app/departments`; ở `03 · Chấm công` bổ sung hai cột `Đơn giá (đ/giờ)` (nêu rõ nguồn *Mức riêng theo NV* hay *Theo bộ phận*) và `Lương ca (đ)` cùng dòng tổng chân bảng và sửa hiển thị số lẻ `Giờ công`.
- **Kiểm thử & bằng chứng**: sinh lại kiểu DB (`npm --prefix web run db:types`: 107 bảng / 146 RPC); cập nhật `web/tests/domain.test.ts`, `web/tests/database.test.ts`, `web/tests/connected-entry.test.ts`, `web/tests/executive-dashboard.test.ts`. Sau chỉnh sửa cuối cùng đã chạy đạt: `npm --prefix web run typecheck`, `npm --prefix web run lint` (`--max-warnings=0`), `npm --prefix web run build`, `git diff --check`, toàn bộ `domain.test.ts` + `executive-dashboard.test.ts` (13/13 đạt) và 2 test mới có lọc tên `department hourly pay rate|standalone payroll advances` trong `database.test.ts` + `connected-entry.test.ts` (2/2 đạt). Lưu ý khi chạy không lọc toàn bộ 5 file test ở lượt trước đó, có 4 test có sẵn không thuộc phạm vi thay đổi 0156 bị lỗi (`commercial-catalogs.test.ts:45` `INVALID_ORDER`, `connected-entry.test.ts:22` thiếu `INVALID_DEBT_NOTE`, `connected-entry.test.ts:51` `PAYROLL_MONTH_POSTED` vì chạy sau case chốt lương tháng 11, `database.test.ts:47` `OPENING_RECONCILIATION_REQUIRED`). Chưa áp SQL `202612050156` lên Supabase cloud và chưa commit/push/deploy.

# 2026-12-05 — Tính lại Thành tiền và Tổng doanh thu theo số lượng bán đối chiếu tại Ki-ốt (KH-04/KH-05/KH-10)

- Theo xác nhận của owner từ ảnh bảng Tổng hợp bán hàng, thu hồi và hủy tại ki-ốt: sửa cột `Thành tiền` thành `Số lượng bán (đối chiếu) × Đơn giá` theo từng món và cộng lại đúng dòng `TỔNG DOANH THU` (ví dụ 114 × 15.000 = 1.710.000 thay vì giữ 1.500.000 theo chứng từ nhận ban đầu).
- **SQL migration** (`supabase/migrations/202612050155_kiosk_daily_summary_reconciled_revenue.sql`): cập nhật `kiosk_daily_product_summary` và `kiosk_store_daily_product_summary` để tính `revenue_vnd` theo `sold_quantity × đơn giá` của từng món (bổ sung fallback lấy giá danh mục hiệu lực nếu món phát sinh lượng bán đối chiếu mà chưa có chứng từ bán trong ngày; nếu cùng ngày có nhiều mức giá khác nhau thì giữ theo doanh thu đã ghi nhận), và cộng `totals.revenue_vnd` theo các dòng đã tính lại. Không thay đổi `sales_documents`, `cash_ledger` hay `receivables`.
- **Giao diện** (`web/features/operations/kiosk.tsx`): tính `summaryLineRevenue` bằng `Decimal` từ `row.sold × row.unit_price_vnd` (khi cùng đơn giá) và `summaryRevenueTotal` cho `TỔNG DOANH THU`, đồng thời cập nhật ghi chú chân bảng; đảm bảo đồng nhất giữa UI và RPC.
- **Kiểm thử & bằng chứng**: cập nhật `web/tests/kiosk-workflow.test.ts` (case `17 × 30 = 510` và case nhiều món khác đơn giá + fallback giá danh mục `30.000 + 50.000 = 80.000`); chạy `npm --prefix web run db:types` (106 bảng / 146 RPC), focused test `daily kiosk ledger` (1/1 đạt), `typecheck`, `lint`, `build` và `git diff --check` đạt. Chưa chạy full test suite; 1 test cũ không thuộc phạm vi (`legacy 100/80/10/10`) báo `FORBIDDEN` tại `kiosk_return_quantity_totals` khi chạy không kèm context user. Chưa áp SQL lên Supabase/cloud, chưa commit/push/deploy.

# 2026-12-05 — Làm gọn và nâng cấp giao diện Dashboard vận hành (KH-07/KH-08/KH-10)

- Gom gọn toàn bộ phần đầu Dashboard vận hành (`web/features/dashboard/operations-dashboard.tsx`, `web/features/design/upgrade.css`): thu gọn thanh chuyển tab `Dashboard vận hành | Báo cáo điều hành`, dồn nút `Kế hoạch & mục tiêu` và `Nhập liệu` lên cùng hàng tiêu đề, gom chọn kỳ dạng segmented + điều hướng mũi tên kỳ trước/sau + nút làm mới xoay tròn vào một thanh điều khiển duy nhất, và rút gọn dải nguồn dữ liệu thành 1 dòng.
- Tổ chức lại 8 thẻ KPI thành 2 nhóm rõ ràng (`Doanh thu & dòng tiền` 4 thẻ và `Sản xuất` 3 thẻ), gộp `Doanh thu kỳ trước` vào thẻ doanh thu kèm badge biến động `▲/▼ %` và hiển thị `%` đạt kế hoạch trên thẻ Kế hoạch doanh thu.
- Nâng cấp thanh tab (`01 · Doanh thu` → `06 · P&L & dòng tiền`) thành dạng tab gạch chân cam, cuộn ngang mượt trên mobile.
- Nâng cấp phần thân: đưa chú thích biểu đồ tuần lên cùng tiêu đề thẻ, thêm đường lưới ngang và cột rõ hơn; chuyển bảng so sánh cùng thứ sang dạng 3 thẻ dọc với chênh lệch xanh/đỏ kèm `%`; căn phải tiêu đề cột số và tô màu cột Biến động; sửa hiển thị dòng `18. Tỷ suất lợi nhuận sau thuế` ở Tab 06 P&L (trước đó bị gán cứng `Chưa đủ dữ liệu` kể cả khi đã tính được `netMargin`); gắn pill trạng thái màu ở bảng `Ngưỡng vận hành`. Giữ nguyên cấu trúc `.v14-dashpanel / .v14-section-head / .v14-dash-action` (`#df722f`) theo kiểm tra thiết kế.
- Bằng chứng: `npm --prefix web run typecheck`, `npm --prefix web run lint`, `npm --prefix web run build` và `git diff --check` đạt. Chưa chạy browser fixture `design-check.mjs` hoặc UAT trực quan trên bản deploy mới; chưa commit/push/deploy.

# 2026-12-05 — Tính toán và hiển thị các chỉ tiêu bị ẩn trên Chiến lược kinh doanh (KH-04/KH-07/KH-08/KH-10)

- Nối trang Chiến lược kinh doanh (`web/features/dashboard/strategy-dashboard.tsx`) với dữ liệu sẵn có từ `food_cost_report`, `operations_target_actuals` và `operations_store_performance`, không thêm migration mới và không cộng gộp các đơn vị bán khác nhau.
- **Số phần bán/ngày & Sản lượng bán bình quân/ngày**: tính trên tổng sản lượng bán chia số ngày có doanh thu khi các món bán trong kỳ dùng cùng một đơn vị chuẩn; nếu có nhiều đơn vị bán khác nhau thì hiển thị đơn vị chính và liệt kê riêng các đơn vị còn lại ở ghi chú thay vì cộng gộp hoặc để trống.
- **Điểm hòa vốn tính/ngày ("Bán đủ để có lãi chưa?")**: khi cùng một đơn vị bán và kỳ đã đủ toàn bộ 9 nhóm chi phí (`costs_complete`), tính `(Tổng chi phí - Nguyên liệu thực tế) / Lãi gộp bình quân mỗi đơn vị / Số ngày có bán`, kèm thanh so sánh trực quan giữa bán bình quân và hòa vốn. Khi thiếu chi phí hoặc khác đơn vị thì giữ trạng thái chưa đủ dữ liệu và nêu rõ lý do.
- **Tỷ lệ hủy tại điểm bán & "Điểm nào hủy nhiều?"**: lấy từ `operations_target_actuals` và `operations_store_performance` lũy kế tháng đến ngày tham chiếu (tách riêng hàng trả và hàng hủy `disposition='destroyed'`). Nếu tháng chưa phát sinh phiếu hủy nào trên các điểm có giao/bán thì hiển thị `0%` rõ ràng thay vì báo thiếu nguồn.
- Bằng chứng: `npm --prefix web run typecheck`, `npm --prefix web run lint`, `npm --prefix web run build` và `git diff --check` đạt. Chưa chạy test suite, chưa browser UAT trên tài khoản/dữ liệu live; chưa commit/push/deploy.

# 2026-12-05 — Nâng cấp giao diện còn sót và sửa chữ hỏng (KH-07/KH-08/KH-10/KH-12)

- Sửa chuỗi tiếng Việt bị hỏng: màn “Chưa được cấp quyền” và trang chờ phân hệ (`web/app/app/[module]/page.tsx`), lỗi tải topping và cảnh báo thiếu VietQR (`review-orders.tsx`), lỗi tên mục tiêu và tài khoản quỹ khi ứng lương (`entry-workspace.tsx`). Quét lại `app/components/features/lib`: không còn file lỗi mã hóa.
- Báo cáo điều hành: bỏ toàn bộ inline style của bảng P&L; tách nhãn Việt/Anh thành 2 dòng, làm nổi các dòng chỉ tiêu chính và PAT, hiện số âm màu đỏ, làm mờ ô thiếu dữ liệu; trên điện thoại (≤720px) mỗi dòng thành thẻ; có style in. Không đổi công thức, số liệu hay file Excel.
- Đồng bộ Dashboard vận hành (v14/v15), Chiến lược kinh doanh và Tổng quan (v16) với token của `polish.css`: bo góc/viền/bóng, nút/tab đang chọn cùng màu cam, số tabular, chữ tối thiểu 10–11px, hover dòng bảng.
- Nhật ký hoạt động: thay `window.confirm` bằng hộp thoại của app; thêm badge màu theo loại thao tác, nút Bỏ lọc và hiển thị “Trang x / y”. Không đổi RPC hay quyền.
- Dọn kỹ thuật: chuyển khối `<style jsx global>` của Đơn đặt hàng sang `web/features/orders/review-orders.css`; bỏ inline style ở ghi nợ điểm bán, dashboard, ki-ốt, công cụ đơn giá và cổng đặt hàng; bổ sung style cho các class trước đó chưa có CSS. Style mới nằm ở `web/features/design/upgrade.css` (import trong `globals.css` trước `responsive.css`).
- Bằng chứng: `npm run typecheck`, `npm run lint`, `npm run build` và `git diff --check` đạt. Chưa chạy test suite, chưa kiểm tra bằng trình duyệt với dữ liệu thật. Cần UAT trực quan các trang Báo cáo điều hành, Dashboard vận hành, Chiến lược, Đơn đặt hàng (đặc biệt bản in A4/A5 sau khi chuyển CSS) và Nhật ký. Không có SQL/migration, không deploy.

# 2026-12-04 — Trang Báo cáo điều hành đầy đủ (KH-08/KH-10)

- Thay route `/app/reports` đang là placeholder bằng báo cáo P&L theo mẫu người dùng, với bộ chọn ngày/tuần/tháng/quý/năm, khoảng kỳ, 18 dòng chỉ tiêu, tỷ lệ theo doanh thu thuần, ghi chú nguồn, số dư tiền mặt/ngân hàng và xuất Excel.
- Route giữ kiểm tra quyền module `reports`; liên kết tab cho Dashboard vận hành và Báo cáo điều hành.
- Bằng chứng: `npm --prefix web run typecheck`, `npm --prefix web run lint`, `git diff --check` đạt. Chưa browser UAT, chưa chạy test, chưa triển khai. RPC/migration 147 cần có trên Supabase để trang tải dữ liệu live.

## 2026-12-04 ? Editable target display names (KH-06/KH-08/KH-10)

- Shared target entry popup now reuses the same form for add/edit; edits prefill value and display name from the current target row. Standard metrics remain immutable keys so their calculations stay mapped correctly; their display label can be changed. Custom targets continue using the custom-name path.
- Added migration `202612040146_target_display_names.sql` to persist `targets.display_name`, expose it in target workspace rows, and return active display labels in `dashboard_summary.target_names`. Dashboard threshold labels use these saved names with existing labels as fallback.
- Evidence: `npm run db:types` applied all migrations locally and generated types from 106 tables / 141 RPCs; `npm run typecheck`, `npm run lint`, and `git diff --check` passed. Focused `connected-entry.test.ts` could not start because Windows denied esbuild child process (`spawn EPERM`); a regression test for renamed built-in target label/value plus Dashboard mapping was added but not runtime-verified.
- Not applied to cloud and not deployed. Requires applying migration 146 and releasing the matching frontend before UAT.

## 2026-12-04 — Đổi nút Xóa điểm bán sang xóa cứng có ràng buộc (KH-04/KH-05/KH-10/KH-12)

- Theo xác nhận của owner, nút **Xóa** nay xóa bản ghi điểm bán thật; chức năng “Ngừng hoạt động” vẫn dùng trường trạng thái riêng. Có hộp thoại xác nhận và thao tác chỉ hiện với quyền `stores:edit`.
- RPC `delete_store` kiểm tra quyền, phiên bản và idempotency; trigger chỉ cho phép luồng RPC này ghi audit snapshot rồi xóa. Khóa ngoại chặn bản ghi còn liên kết với đơn/chứng từ/kho ki-ốt/tài khoản; lỗi được hiển thị và dữ liệu được giữ nguyên. Không cascade hay xóa lịch sử.
- Migration: `202612040138_delete_unreferenced_store.sql`. DB types đã sinh từ toàn bộ migrations. PGlite smoke trực tiếp đạt: FK chặn bản ghi có tham chiếu; bản ghi không tham chiếu được xóa và có audit snapshot. `npm run typecheck`, `npm run lint`, `git diff --check` đạt.
- Test suite commercial và production build chưa chạy được do Windows trả `spawn EPERM` khi esbuild/webpack khởi chạy. Chưa áp migration lên Supabase/cloud hoặc deploy.

## 2026-12-03 — Xóa điểm bán khỏi danh mục hoạt động (KH-04/KH-05/KH-10/KH-12)

- Thêm nút **Xóa** trên danh mục điểm bán đang hoạt động. Hộp thoại nêu rõ điểm bán sẽ ngừng nhận đơn mới; đơn hàng, doanh thu, công nợ, giá và lịch sử ki-ốt vẫn được giữ. Có thể bật lại qua Sửa.
- Ghi bằng RPC `save_commercial_catalog` hiện có với version check, idempotency và audit; không xóa cứng bản ghi hay lịch sử. Yêu cầu quyền `stores:edit`.
- Kiểm tra: `npm run typecheck`, `npm run lint` và `git diff --check` đạt. Đã thêm test PGlite xác nhận ngừng hoạt động giữ đơn và idempotency; chạy test/build bị Windows chặn khởi tạo tiến trình esbuild/webpack (`spawn EPERM`). Bộ commercial test chạy trước khi thêm test mới đạt 7/7; chưa xác minh case mới bằng runtime.
- Chưa triển khai SQL/cloud hoặc deploy. Phạm vi chỉ là ngừng hoạt động điểm bán trên giao diện nội bộ.

## 2026-12-02 — Sửa phạm vi tính tổng thu hồi Ki-ốt (KH-04/KH-05/KH-10)

- Owner xác nhận cần tổng số thu hồi đúng theo lượng trên các dòng bảng, không phải lượng đã thực nhận. Sửa RPC lấy lượng `sales_lines.returned` theo ngày nguồn và lượng dòng hỗ trợ thu hồi theo ngày trả, nhóm theo đơn vị tính.
- Đổi nhãn thành “Tổng số thu hồi”; tổng không phụ thuộc phân trang, không lấy số theo ngày nhận tồn ki-ốt. Nút tải lại và các thao tác thu hồi làm mới tổng.
- Migration bổ sung: `202612020130_kiosk_returned_quantities_total.sql`; migration 129 được giữ nguyên lịch sử.
- Kiểm tra: typecheck, lint, diff check đạt. PGlite smoke với 10 lượng dòng nguồn chưa nhận + 3 lượng phiếu hỗ trợ đã hoàn tác trả tổng 13 theo đúng đơn vị. Test tổng: 257 đạt, 2 lỗi ngoài phạm vi (`INVALID_DEBT_NOTE`, `workflows.test.ts` bị `spawn EPERM`); build cũng bị `spawn EPERM`. Test hồi quy Ki-ốt mới đã thêm nhưng chưa chạy được riêng do giới hạn tiến trình. Chưa áp cloud/deploy/UAT.
## 2026-12-02 — Tổng số lượng hàng thu hồi trên trang Ki-ốt (KH-04/KH-05/KH-10)

- Thêm tổng lượng hàng đã thực nhận theo khoảng ngày đang lọc tại mục “Hàng thu hồi từ điểm bán”; truy vấn tổng bao gồm phiếu ki-ốt cũ và phiếu hỗ trợ thu hồi, tính trên toàn kỳ không phụ thuộc phân trang.
- Tổng được nhóm theo đơn vị bán của món; chỉ tính phiếu đã thực nhận/còn hiệu lực, loại phiếu hoàn tác để không cộng nhầm đơn vị hoặc số lượng.
- Kiểm tra: typecheck, lint và diff check đạt. Test suite tổng có lỗi sẵn ở luồng trả khoản vay/phải trả (`INVALID_DEBT_NOTE`); chạy riêng `workflows.test.ts` bị môi trường chặn `esbuild` (`spawn EPERM`). Build cũng bị `spawn EPERM`. Chưa áp migration cloud, deploy hoặc UAT.
## 2026-12-02 — Gộp công nợ cũ vào bill giao đơn kế tiếp (KH-05/KH-12)

- Chi tiết đơn đọc số dư phải thu còn mở của cùng điểm bán từ ledger, xét điều chỉnh và phân bổ thu tiền tới ngày giao. Số nợ chỉ hiển thị với quyền xem công nợ. Bill in dòng riêng “Nợ còn từ đơn trước”; tổng bill và QR gồm nợ cũ cộng khoản phải thu của đơn hiện tại sau hỗ trợ hàng trả.
- Tiền thu được phân bổ vào công nợ cũ theo ngày ghi trước, rồi mới tới khoản phải thu hiện tại. Nếu đơn hiện tại được chọn ghi nợ, tiền thu (nếu có) chỉ trả nợ cũ; doanh thu đơn mới vẫn ở công nợ.
- Files: migration `202612020128_carry_store_receivables_to_next_order.sql`, `web/features/orders/review-orders.tsx`, `web/features/orders/sales-invoice.tsx`, generated DB types, workflow and invoice tests.
- Kiểm tra: migration PGlite/db:types đạt; workflow và invoice tests 24/24; typecheck, lint, build và diff check đạt. Full suite trước đó có hai lỗi độc lập ở `entry-compact.test.ts` (`INVALID_DEBT_NOTE`) và kỳ vọng doanh thu kiosk cũ 9.000/8.500; fixture kiosk được cập nhật nhưng chưa chạy lại full suite.
- Chưa áp migration cloud, deploy hoặc UAT tài khoản thật.
## 2026-12-02 — Cho phép đổi lựa chọn công nợ trước khi giao đơn đã duyệt (KH-05/KH-12)

- Vì đơn trong ảnh đã ở trạng thái “Đã lên kế hoạch”, checkbox chỉ ở bước duyệt không còn xuất hiện. Bổ sung mục **Ghi nợ cho điểm bán khi giao** ngay đầu chi tiết đơn đã duyệt/đã lên kế hoạch, trước bảng món; lưu được khi chưa có chứng từ giao. Người dùng có thể bật hoặc bỏ ghi nợ ngay tại đơn đó.
- RPC `set_store_order_credit` kiểm tra quyền duyệt, version, trạng thái đơn, điểm bán và chưa có giao hàng; ghi thay đổi qua transaction/idempotency và trigger audit. Chốt giao tiếp tục ràng buộc đơn ghi nợ phải dùng công nợ.
- Files: migration `202612020127_store_order_credit_before_delivery.sql`, `web/features/orders/review-orders.tsx`, generated DB types, `web/tests/workflows.test.ts`.
- Bằng chứng: DB types, typecheck, lint, build đạt; test PGlite tập trung 1/1 xác nhận chọn khi duyệt, đổi trước giao, retry và chặn thu tiền. Chưa rerun full suite trong checkpoint này.
- Chưa áp migration 126/127 lên Supabase/cloud, chưa deploy hoặc UAT tài khoản thật. Cần phát hành các migration/frontend đồng thời để thấy lựa chọn trên đơn.

## 2026-12-02 — Chọn công nợ điểm bán khi duyệt đơn (KH-05/KH-12)

- Cửa sổ xem/duyệt đơn có lựa chọn “Ghi nợ cho điểm bán khi giao”. RPC `review_order_with_credit` lưu lựa chọn có quyền duyệt, khóa version và idempotency; với đơn khách công khai, điểm bán tiếp nhận phải được xác nhận trước.
- Bill in rõ “Tổng tiền ghi nợ / Công nợ điểm bán”, bỏ QR thu tiền. Khi chốt giao, RPC từ chối hình thức tiền mặt/chuyển khoản nếu đơn đã chọn ghi nợ. Bút toán phải thu chỉ được tạo theo doanh thu thực tế lúc giao; công nợ liên kết với điểm bán `customer_orders.store_id`. Lựa chọn không tạo số dư trước khi giao và không ghi đúp với bước chốt giao.
- Files: `supabase/migrations/202612020126_store_order_credit_choice.sql`, `web/features/orders/review-orders.tsx`, `web/features/orders/sales-invoice.tsx`, generated DB types, `web/tests/workflows.test.ts`.
- Bằng chứng: sinh DB types, typecheck, lint, production build đạt; test mới PGlite xác nhận chọn công nợ, retry idempotent, trả đúng điểm bán và chặn chốt thu tiền. Full suite 272/274; hai lỗi không thuộc task: `entry-compact.test.ts` gửi nội dung phải trả thiếu 3 ký tự theo validation migration 125; `workflows.test.ts` kỳ vọng 9.000, nhận 8.500 (đã có từ checkpoint trước).
- Chưa áp migration lên Supabase/cloud, chưa deploy hoặc UAT tài khoản thật. Cần phát hành migration và frontend cùng nhau để kích hoạt luồng.

## 2026-12-02 — Nội dung công nợ và đối chiếu đơn trả hàng (KH-04/KH-05/KH-09)

- Thêm ô nội dung bắt buộc khi lập phải thu hoặc phải trả; nội dung phải dài ít nhất 3 ký tự và được lưu cùng khoản công nợ để xem lại. Danh sách công nợ hiển thị nội dung này.
- Với khoản phải thu có liên kết chứng từ trả hàng, hiển thị `Trả hàng · Đơn <mã 8 ký tự> · ngày YYYY-MM-DD`; mã đơn dùng cùng quy ước mã trên hóa đơn. Ngày và đơn lấy từ order return đã liên kết với khoản điều chỉnh/áp dụng tín dụng, không suy diễn số tiền.
- Files: migration `202612020125_receivable_descriptions.sql`, `web/features/entry/entry-workspace.tsx`, generated DB types, `web/tests/connected-entry.test.ts`.
- Bằng chứng: test PGlite công nợ 11/11, `npm run typecheck`, `npm run lint`, `npm run build`, `git diff --check` đạt. Workflow suite vẫn có lỗi đã biết không thuộc task tại `workflows.test.ts:139` (kỳ vọng 9.000, nhận 8.500); test riêng mới cho công nợ/trả hàng đạt.
- Chưa áp migration lên Supabase/cloud hoặc deploy. Cần phát hành migration và frontend cùng nhau trong môi trường được phép để dùng nội dung mới.
## 2026-12-01 — Nhận đơn giao hoàn tất vào tồn đúng điểm ki-ốt (KH-04/KH-10/KH-12)

- Điều tra ảnh đơn ngày 01/12: trang tồn chỉ nhận phiếu giao đã posted cho đơn fulfilled. Đơn hủy phải bị loại; đơn hoàn tất 94 phần phải xuất hiện để người dùng nhập số thực nhận, không tự cộng tồn trước xác nhận.
- Sửa điều kiện cũ vốn chỉ nhận `order_source='kiosk_internal'`: thêm cờ `stores.kiosk_stock_destination`, đánh dấu cửa hàng DB09 theo mã hiển thị trong ảnh, và dùng thống nhất cờ + trạng thái `fulfilled` + phiếu giao `posted` ở báo cáo và RPC nhận kho. Đơn portal đến điểm DB09 cũng được đưa vào; đơn hủy/không khớp cửa hàng bị loại. Báo cáo có `kiosk_delivery_scope_version=1`; contract UI bắt buộc trường này để báo lỗi đồng bộ nếu migration mới chưa áp dụng.
- Test PGlite bổ sung kiểm tra đơn portal hoàn tất hiện trong danh sách, khi hủy thì bị ẩn và RPC từ chối nhận; kiosk workflow 7/7, typecheck, lint, production build và `git diff --check` đạt.
- Chưa chạy trên database live; chưa áp migration `202612010115_kiosk_store_delivery_scope.sql`, chưa xác minh trực tiếp order `383bf737`/94 phần hoặc số lượng dòng giao, và chưa deploy. Kiểm tra/đối soát hạch toán doanh thu-công nợ của giao ki-ốt vẫn là việc riêng; migration này không thay đổi hạch toán.

## 2026-12-01 — Chuẩn hóa Food cost định mức trên ba trang (KH-05/KH-06/KH-08)

- Tạo RPC `food_cost_report(start,end)` dùng chung cho Tổng quan điều hành, Dashboard vận hành và Chiến lược kinh doanh. Tính theo từng ngày bán bằng recipe version và giá vật tư hiệu lực ngày đó; chi phí tính trên `sold + store_borne` đã ghi doanh thu, hàng trả tách riêng, doanh thu lấy snapshot sau chiết khấu trên `sales_lines.net_revenue_vnd`.
- Giá vốn xuất kho sản xuất thực tế vẫn là chỉ tiêu riêng; không cộng/trộn với Food cost theo định mức. Tổng chỉ hiện khi đủ doanh thu, công thức, giá và quy đổi cho mọi món/ngày. Bảng vận hành dùng giá thu bình quân sau chiết khấu, Food cost trên lượng tính giá vốn và lãi gộp theo cùng cơ sở lượng.
- Đã đọc kết quả nguyên liệu gửi: 10 món có công thức gốc đã công bố; 183 dòng nguyên liệu, không thấy giá thiếu/chưa xác minh. Nước hiện lưu giá 0đ và verified; hệ thống giữ đúng số đã lưu, không tự gán giá khác. Chưa nhận bảng kết quả bán/link công thức đầu tiên.
- Bằng chứng local: typecheck, lint, `git diff --check` đạt. Chưa chạy test, chưa thực thi migration bằng PostgreSQL/PGlite, chưa áp lên Supabase/cloud hoặc deploy. Cần áp migration `202612010113_recipe_based_food_cost_report.sql` cùng frontend trước khi nghiệm thu số thật.

## 2026-12-01 — Kiểm kê nguồn dữ liệu Food cost (KH-05/KH-06/KH-08)

- Thêm `docs/standalone/FOOD_COST_DIAGNOSTIC.sql`, hai truy vấn chỉ đọc để kiểm tra doanh thu/số lượng phiếu đã chốt, link công thức theo ngày, công thức con, đơn giá vật tư hiệu lực và dữ liệu quy đổi.
- Script chưa chạy trên Supabase vì phiên làm việc không có kết nối DB; chưa xác nhận món nào đủ/thiếu và chưa chốt công thức kỳ thực tế. Cần người dùng chạy ở SQL Editor, chọn đúng tháng/ngày, gửi lại cả hai bảng kết quả để đối chiếu trước khi sửa logic Food cost.
- Bằng chứng local: đối chiếu schema/migrations hiện có và `git diff --check` đạt. Không chạy migration, không ghi dữ liệu.

## 2026-12-01 — POS đặt hàng nội bộ cho ki-ốt (KH-04/KH-05/KH-12)

- Thêm nút **Order nhập hàng** và POS dạng popup ngay dưới bảng tồn ki-ốt: chọn điểm nhận/ngày giao/ca, xem món và ảnh, nhập số lượng/topping, xem chiết khấu theo điểm bán và tổng tiền; có bước xác nhận ngày giao/số lượng.
- Đơn được tạo qua workflow đặt hàng hiện có, giữ giá/chiết khấu/topping snapshot, chờ duyệt và giao theo quy trình chuẩn. Lịch sử phân trang cho xem trạng thái, mở/in lại hóa đơn với địa chỉ/số điện thoại điểm nhận và QR theo cấu hình ngân hàng. Bill ghi rõ đơn đặt hàng chưa xác nhận đã thu tiền.
- Migration `202612010112_kiosk_internal_pos_orders.sql` thêm nguồn đơn (`portal` mặc định, `kiosk_internal` cho POS), catalog/history RPC có kiểm tra quyền, và chỉ cho phép nhận tồn ki-ốt từ đơn nội bộ. Tồn chỉ tăng sau khi hoàn tất giao và xác nhận số thực nhận; đặt đơn chưa tự cộng kho.
- Bằng chứng: typecheck, lint, production build đạt; PGlite kiosk workflow 7/7 và gói SQL Editor 2/2 đạt; diff check đạt. Lượt full suite gần nhất báo 259/262; hai lỗi tương ứng nguồn đơn kiosk và số bảng gói đã được sửa, kiểm tra riêng đều đạt. Còn một lỗi workflow cũ không thuộc POS (`workflows.test.ts:137`, kỳ vọng 9.000 nhưng nhận 8.500) chưa xử lý.
- Chưa áp migration lên Supabase/cloud, chưa deploy hoặc UAT. Cần chạy migration cùng frontend ở môi trường được phép; các điểm bán cần có địa chỉ và số điện thoại hợp lệ, và cần cấu hình tài khoản ngân hàng hợp lệ để bill có QR.

## 2026-11-30 — Hiện khoản cấn đơn trước trên hóa đơn (KH-05/KH-10/KH-12)

- Hóa đơn sau khi giao đọc khoản cấn đã lưu trong `delivery_old_deduction_vnd`, thêm dòng `Trừ tiền đơn cũ`, rồi tính lại tổng phải thanh toán, tiền bằng chữ và số tiền QR theo giá trị còn lại. Không suy số cấn từ dư công nợ, không tạo khoản thu hoặc thay đổi số dư chứng từ cũ; không thêm dòng Thu khác theo xác nhận của chủ.
- Migration `202611300109_order_invoice_prior_credit.sql` chỉ bổ sung số cấn đã ghi vào RPC chi tiết hóa đơn. Kiểm thử workflow xác nhận khoản cấn 12.000đ được trả về sau khi chốt giao.
- Bằng chứng: hóa đơn/workflow tập trung 23/23; toàn bộ `npm test` 260/260; `npm run typecheck`, `npm run lint`, `npm run build` và `git diff --check` đạt. SQL migration chạy trong PGlite; chưa áp lên Supabase/cloud, chưa deploy hoặc UAT tài khoản thật.
- Còn lại: phát hành migration và frontend cùng nhau theo quy trình môi trường được phép, sau đó kiểm tra bill thật có khoản cấn đã lưu.

## 2026-11-30 - Select stores for production readiness (KH-03/KH-10/KH-12)

- Kept the all-store approval action and added per-store checkboxes, select-all for pending stores, and approval for the selected stores. Only users with approval permission can select stores; already approved stores cannot be selected.
- The new RPC validates permissions and current orders, checks shared finished-goods stock for selected and already-ready stores, then records readiness in one transaction. A shortage rolls back the selection. Existing per-store RPCs preserve audit history and idempotency. No production batch, ingredient movement, or revenue is recorded.
- Files: migration 106, production screen, error messages, workflow/browser checks, generated DB types, and type generator.
- Evidence: store-production tests 4/4; browser fixture at 390/1440px confirms checkboxes, submitted store IDs, and shortage blocking; typecheck, lint, production route checks, database type generation, and diff checks passed. Migration ran only in PGlite; it has not been applied to Supabase/cloud or deployed.

## 2026-11-30 - Customer order topping summary (KH-01/KH-10/KH-12)

- Added a read-only, permission-checked daily aggregate of saved order topping snapshots. Only approved, scheduled, and fulfilled orders count; the overview shows topping name, unit, portions per store, and total portions, separate from base-dish quantities.
- The topping table is included in the order summary popup, A4 landscape print, and Excel export. The browser fixture verifies store-level quantities, mobile/desktop layout, and one-page print output.
- Verification: focused summary/topping tests 13/13; full `npm test` 257/257; `npm run db:types`, typecheck, lint, production build, `npm run test:orders` (desktop/mobile, one-page A4 landscape), and `git diff --check` passed. Migration is local only; no Supabase/cloud SQL or production deployment was applied.

## 2026-11-30 - Delivery invoice print fields and QR readiness (KH-05/KH-10/KH-12)

- The delivery invoice prints the captured customer phone. Print waits for saved bank-account data and the VietQR image to load; account access still requires `cash:view` and a valid saved VietQR account.
- Print CSS keeps the B?ng S?n date and both handoff signature blocks visible. Invoice content is compacted to fit one A5 portrait page.
- Evidence: invoice/VietQR tests 7/7; order browser print QA passed with one A5 page, loaded QR, phone, date and both signature blocks; typecheck, lint and production build passed. No SQL/cloud or production changes.

## 2026-11-28 — Điều chỉnh thành phẩm đồng thời cập nhật kho nguyên liệu (KH-01/KH-03/KH-10)

- Khi tăng tồn thành phẩm, RPC tính BOM theo công thức công bố có hiệu lực trong ngày và ghi phiếu xuất nguyên liệu; khi giảm tồn, ghi phiếu nhập trả nguyên liệu tương ứng. Ghi kho và phiếu điều chỉnh thành phẩm nằm trong cùng transaction, có tham chiếu movement, recipe version và dòng định lượng snapshot; không sửa phiếu sản xuất đã duyệt.
- Migration: `supabase/migrations/202611280104_finished_goods_adjustment_material_effect.sql`; generated database types, quyền route, thông báo giao diện và workflow test đã cập nhật.
- Chỉ thực hiện khi có đúng một kho nguyên liệu hoạt động; chặn nếu thiếu công thức/quy đổi, thiếu nguyên liệu, kỳ khóa hoặc số tồn đã cam kết. Yêu cầu quyền production:view/edit và inventory:create.
- Bằng chứng: workflow PGlite liên quan 15/15, toàn bộ suite 255/255, typecheck, lint và production build đạt; `npm run db:types` sinh đúng các cột mới. Chỉ chạy trong PGlite; chưa áp lên Supabase/cloud và chưa UAT tài khoản thật.

## 2026-11-28 — Chỉ cho điều chỉnh tồn thành phẩm bằng số nguyên (KH-03/KH-10)

- Ô `Số tồn đúng` dùng `step=1`, kiểm tra số nguyên không âm, khóa nút lưu khi nhập số lẻ và hiển thị lỗi ngay tại ô. Gợi ý tồn dùng định dạng số gọn.
- Migration `202611280103_finished_goods_whole_quantity_adjustments.sql` thêm CHECK constraint để PostgreSQL từ chối tồn sau điều chỉnh dạng lẻ, kể cả khi gọi RPC trực tiếp. Delta vẫn giữ chính xác để đưa số dư lịch sử có phần lẻ về số nguyên; không viết lại các phiếu sản xuất đã chốt.
- Kiểm tra: `npm run typecheck`, `npm run lint`, production build, full suite `npm test` (255/255), test tập trung (19/19) và `git diff --check` đạt. SQL chỉ chạy trong PGlite; chưa áp migration lên Supabase/cloud, chưa UAT bằng tài khoản thật.

## 2026-11-28 — Tab tồn thành phẩm và phiếu điều chỉnh có audit (KH-03/KH-10)

- Trang `04 · Sản xuất – Lỗi – Hủy` có tab `Tồn thành phẩm`; hiển thị tồn theo ngày và chỉ cho nhập số tồn đúng kèm lý do.
- Sửa tồn bằng phiếu delta bất biến có người tạo, lý do, idempotency, kiểm tra số dư cũ và quyền `production:edit`. Số dư được tính vào các lượt duyệt/giao sau ngày điều chỉnh; không viết lại phiếu sản xuất hoặc tiêu hao nguyên liệu.
- Migration `202611280102_finished_goods_stock_adjustments.sql` chưa áp lên Supabase/cloud.
- Files: migration 102, `store-production-desk.tsx`, `production-materials.css`, `store-production-errors.ts`, route permission, workflow test.
- Bằng chứng local: workflows 15/15, typecheck, lint và production build đạt. Full suite 254/254; deploy-package và design-contract assertion đều pass sau khi cập nhật bảng ledger mới và menu bank-settings. Chưa UAT trên tài khoản/DB thật.
## 2026-11-28 — Luôn in QR VietQR trên hóa đơn từ tài khoản đã lưu (KH-05/KH-10)

- Hóa đơn trong chi tiết đơn luôn nhận cấu hình từ tài khoản ngân hàng đang hoạt động có BIN, số tài khoản và chủ tài khoản hợp lệ. Khi đang chọn tài khoản chuyển khoản lúc chốt giao, tài khoản đó được ưu tiên; còn lại dùng tài khoản VietQR hợp lệ đầu tiên theo mã. QR có nội dung `THANH TOAN DON HANG <mã đơn>`; dùng số tiền chuyển khoản đã nhập ở bước chốt giao, nếu chưa chọn thì dùng tổng thanh toán in trên hóa đơn. Tài khoản đang chọn mà thiếu cấu hình sẽ không âm thầm chuyển QR sang ngân hàng khác.
- Danh sách tài khoản được tải khi mở chi tiết đơn nếu người dùng có quyền `cash:view` theo RLS hiện hành. Nếu chưa lưu cấu hình hợp lệ, giao diện báo để cài tài khoản trong Quản trị hệ thống; nếu chưa tải được danh sách thì báo tải lại trước khi in QR. Người thiếu quyền xem tài khoản sẽ được báo rõ và cần quản trị cấp quyền. In hóa đơn không tạo giao dịch thu tiền.
- Files: `web/features/orders/sales-invoice.tsx`, `web/features/orders/review-orders.tsx`, `web/tests/sales-invoice.test.ts`.
- Bằng chứng local: test hóa đơn/VietQR 6/6, typecheck, lint, production build và `git diff --check` đạt. Không sửa schema, migration, số dư hay dữ liệu cloud; chưa UAT tài khoản đăng nhập/máy in thật.

## 2026-11-28 — Cho phép duyệt khi tồn thành phẩm đã đủ, không ghi sản xuất (KH-03; liên thông KH-01/KH-10)

- Trang `04 · Sản xuất – Lỗi – Hủy` cho phép nhập 0 ở sản xuất chính/thêm khi thành phẩm còn tồn đủ cho đơn. Dòng có tổng sản xuất bằng 0 được bỏ khỏi phiếu; nếu mọi dòng bằng 0, giao diện gọi RPC xác nhận tồn sẵn có để duyệt chuẩn bị, không tạo lô sản xuất và không trừ nguyên liệu. RPC vẫn kiểm tra tồn theo đơn ở server; thiếu thành phẩm thì bị chặn.
- Dòng có sản lượng dương vẫn cần công thức hợp lệ và đi qua giao dịch ghi sản xuất + xác nhận chuẩn bị hiện tại. Đợt sản xuất riêng vẫn yêu cầu sản lượng dương. Không sửa migration hoặc dữ liệu cloud.
- Files: `web/features/operations/store-production-input.ts`, `web/features/operations/store-production-desk.tsx`, `web/tests/store-production.test.ts`.
- Bằng chứng local: test tập trung `store-production.test.ts` 3/3; `npm run typecheck`, `npm run lint` và `npm run build` đạt. Full suite chưa xác minh ở checkpoint này; lần gọi `npm test` đầu truyền sai option lọc, chạy rộng rồi bị dừng, với hai failure không thuộc test sản xuất (`database.test.ts`, menu group mapping). Chưa có UAT trên Supabase/cloud; không áp SQL, không tạo/sửa chứng từ live.

## 2026-11-27 — Xác nhận sản xuất và sẵn sàng giao trong một bước (KH-01/KH-03/KH-10/KH-12)

- Theo yêu cầu owner trên trang Sản xuất theo điểm bán: bỏ nhập giờ bắt đầu/kết thúc và lý do; thêm checkbox “Xác nhận đã làm xong”. Tick xác nhận điền sản xuất chính bằng số đơn đã duyệt, sản xuất thêm = 0, lỗi SX = 0; các lượng vẫn có thể sửa trước khi duyệt.
- Nút “Duyệt & sẵn sàng giao” gọi RPC mới `complete_store_production_for_delivery` trong migration 100. Một transaction kiểm tra quyền, ghi snapshot công thức/nguyên liệu và thành phẩm, rồi xác nhận tồn đủ theo đơn; nếu công thức, vật tư hoặc thành phẩm không đủ, cả đợt sản xuất và readiness đều rollback. Idempotency giữ nguyên khi request được gửi lại. Giờ chứng từ lưu thời điểm owner xác nhận hoàn tất, không suy ra thời lượng làm; không thay đổi chứng từ cũ. Vai trò chỉ có quyền duyệt vẫn có thể duyệt riêng khi tồn thành phẩm đã đủ; “Duyệt tất cả” giữ hành vi kiểm tra tồn hiện tại.
- Files: `web/features/operations/store-production-desk.tsx`, `web/features/operations/production-materials.css`, `web/scripts/store-production-check.mjs`, `web/tests/store-production.test.ts`, generated DB types, `supabase/migrations/202611270100_complete_store_production_for_delivery.sql`.
- Kiểm tra: `npm run db:types`, typecheck, lint, production build đạt; serial full suite 247/247; PGlite xác nhận giao dịch thành công, retry không tạo đợt thứ hai và thiếu thành phẩm rollback cả batch/stock/audit. Browser fixture đạt 390px/1440px, xác nhận checkbox tự điền đúng ba lượng, bỏ các trường thời gian/lý do, thiếu hàng chặn ghi và retry giữ request key. `git diff --check` đạt. Wrapper `npm run verify` bị Node fatal out-of-memory khi chạy suite song song; các bước riêng đã chạy lại và đạt, test full chạy tuần tự.
- Chưa áp migration lên Supabase, chưa commit/push/deploy hoặc UAT bằng phiên cloud. Cần phát hành migration 100 và frontend cùng nhau qua quy trình môi trường được phép. Điểm cần owner lưu ý: thao tác xác nhận ghi thời điểm hoàn tất chứ không ghi thời lượng bắt đầu/kết thúc như form cũ.
## 2026-11-27 — Đưa chi tiết sản xuất sát dòng điểm bán, thu gọn món thiếu (KH-03/KH-10/KH-12)

- Sửa theo phản hồi giao diện: bấm “Chi tiết” mở khối nhập sản xuất ngay dưới dòng điểm bán tương ứng trong bảng; chỉ một điểm bán mở tại một thời điểm. Không còn đẩy chi tiết xuống sau toàn bộ danh sách.
- Tóm tắt tồn thiếu bằng số món. Danh sách món thiếu toàn ngày và từng điểm bán được gấp mặc định, chỉ mở khi cần đối chiếu. Giữ nguyên dữ liệu kiểm tra tồn, trạng thái đủ/thiếu và luồng ghi sản xuất/duyệt; không đổi SQL hoặc chứng từ.
- Kiểm tra: `npm run typecheck`, `npm run lint`, toàn bộ 247/247 kiểm thử đạt; `npm run build` đạt khi chạy ngoài sandbox do `spawn EPERM` trong sandbox. Browser fixture `node scripts/design-check.mjs --store-production` đạt tại 390px và 1440px, xác nhận chi tiết nằm ngay sau đúng hàng được chọn, danh sách thiếu mặc định gấp và không tràn ngang. `git diff --check` đạt.
- Đã commit `ffe2143` và push lên `origin/chifaa-next-dev` theo yêu cầu owner. Chưa xác nhận CI/Vercel hoặc UAT phiên cloud; giao diện đang dùng sẽ nhận thay đổi sau khi deployment hoàn tất.
## 2026-11-27 — Sửa giao diện Chi tiết trang 04 Sản xuất theo điểm bán (KH-01/KH-03/KH-10/KH-12)

- Nguyên nhân: quy tắc dùng chung `.table-wrap` giữ `min-height: 250px`. Khi bấm `Chi tiết`, bảng điểm bán và bảng nhập sản xuất đều để khoảng trống lớn trước phần tiếp theo. Trên màn hình nhỏ, nút ở cột cuối còn kéo bảng điểm bán cuộn sang phải, làm khó đọc thông tin điểm bán.
- Sửa riêng trang `04 · Sản xuất – Lỗi – Hủy`: hai vùng bảng không còn chiều cao dự phòng; chi tiết mở ngay sau điểm bán. Ở màn hình nhỏ, bảng điểm bán hiển thị thành thẻ gồm điểm bán, số món, giá trị, trạng thái và nút thao tác; bảng nhập vẫn cuộn ngang để giữ đủ cột chính/thêm/lỗi, kèm hướng dẫn vuốt ngang.
- Bằng chứng: browser fixture `/app/store-production-check` đạt ở 390px và 1440px, không tràn ngang trang, kiểm tra chi tiết mở sát bảng và gợi ý cuộn ngang cho bảng nhập. `npm run verify` đạt: sinh types, typecheck, lint, 247/247 kiểm thử PostgreSQL/PGlite và production build. Ảnh/báo cáo local ở `output/store-production-design/` (ignored). Chưa UAT tài khoản và dữ liệu cloud; không áp SQL hoặc tạo/sửa chứng từ.

## 2026-11-27 — Mở nút lưu khi sửa số lượng đơn đã duyệt (KH-01/KH-03/KH-10/KH-12)

- Nguyên nhân: truy vấn danh mục món chỉ được bật cho đơn `submitted`, nhưng cờ `productOptions.isPending` vẫn được dùng để khóa nút `Lưu thay đổi` ở cả hộp thoại sửa/xóa của đơn `approved` và `scheduled`. React Query giữ trạng thái pending cho truy vấn bị tắt, nên nút không sáng dù số lượng và lý do đều hợp lệ.
- Chỉ dùng trạng thái đang tải danh mục để khóa luồng `Thêm món` của đơn chờ duyệt. Hộp thoại `Sửa số lượng món` và xóa món của đơn đã duyệt/lên kế hoạch nay chỉ khóa khi chính thao tác lưu đang gửi. Lưu vẫn dùng `revise_approved_order_item`, kiểm tra version/quyền/kế hoạch chưa sản xuất, cập nhật nhu cầu và giữ lịch sử/audit tại PostgreSQL.
- Bằng chứng: browser fixture `/app/orders` nhập số lượng 11 cùng lý do hợp lệ trên đơn đã duyệt và xác nhận nút `Lưu thay đổi` được bật; typecheck, lint, production build và full `npm test` 247/247 đạt. Chưa áp SQL cloud; cần UAT tài khoản thật với đơn approved/scheduled chưa giao sau khi phát hành frontend.

## 2026-11-27 — Sửa tỷ lệ quy đổi cơm cuộn chiên theo xác nhận owner (KH-01/KH-10/KH-12)

- Owner xác nhận công thức hiện hành: `Cơm cuộn chiên × 10 / 16`, sau đó cộng số khách đặt `Cơm cuộn chiên nguyên cây`. Ví dụ 16 phần quy đổi thành 10 cây. Công thức này thay thế mọi mô tả `16/10` của checkpoint cũ; cơm cuộn thường vẫn là `12/14`.
- Áp dụng cùng một tỷ lệ cho bảng trên màn hình, bản in A4 ngang, file Excel và browser fixture. Dòng số thứ tự vẫn là số đặt trực tiếp; chỉ dòng `# Cơm cuộn chiên (nguyên cây)` nhận phần quy đổi. Không sửa đơn hàng, chứng từ, snapshot hoặc dữ liệu PostgreSQL.
- Bằng chứng: focused `order-summary` 6/6 gồm case 16 × 10 / 16 = 10; toàn bộ `npm test` 247/247; typecheck, lint và production build đạt; browser fixture `/app/orders` đạt desktop/mobile, bảng in và PDF A4 ngang 1 trang. Chưa áp SQL cloud; cần UAT trên đơn thật sau khi phát hành frontend.

## 2026-11-27 — Hiển thị đặt trực tiếp cơm cuộn nguyên cây trong bảng tổng hợp (KH-01/KH-10/KH-12)

- Bảng tổng hợp khách đặt hàng thêm hai dòng món đặt trực tiếp ngay sau `Cơm cuộn chiên`: `Cơm cuộn chiên nguyên cây` rồi `Cơm cuộn nguyên cây`. Dòng có đơn dùng đúng số lượng theo điểm bán và tổng SL từ RPC; khi chỉ có cơm cuộn phần, hai dòng vẫn hiện số 0/trống để kiểm tra không có đơn nguyên cây. Mì trộn Chifaa được giữ sau hai dòng này.
- Hai dòng `#` vẫn là tổng chuẩn bị: số đặt nguyên cây cộng phần quy đổi, theo từng điểm bán và tổng. Cơm cuộn thường quy đổi `12/14`; theo yêu cầu owner xác nhận lại, cơm cuộn chiên quy đổi `10/16` (ví dụ 16 phần = 10 cây). Số quy đổi không được đưa vào hai dòng đặt trực tiếp. Không tạo đơn hàng/dòng đơn giả, không sửa snapshot hay dữ liệu PostgreSQL.
- Màn hình, bản in A4 ngang và file Excel dùng cùng dữ liệu đã chuẩn bị nên có cùng thứ tự và số lượng. Đã kiểm tra focused `order-summary` 6/6, toàn bộ `npm test` 247/247, typecheck, lint, production build và browser fixture `/app/orders` ở desktop/mobile. PDF A4 ngang 1 trang; ảnh kiểm tra tại `output/design-parity/order-summary-print.png` (ignored).
- Chưa commit/push ở checkpoint này; chưa áp SQL cloud và còn cần UAT với đơn thật sau khi phát hành frontend.

## 2026-11-27 — Đã push chẩn đoán sản xuất, GitHub/Vercel đạt (KH-01/KH-03/KH-10/KH-12)

- Code commit `7b70f46abdd9ad210ce0e0c9b41f2a431b9570ae` đã push lên `origin/chifaa-next-dev` theo yêu cầu owner. GitHub Actions run `45956449058` completed/success: npm ci, sinh types và kiểm tra drift, typecheck, lint, toàn bộ tests và production build đều đạt. Vercel deployment `CHi9fFZVQTK9v9tB839tRwXvxetG` success. Bằng chứng trạng thái đúng SHA lưu tại `output/checks/store-production-release-status.json` (ignored).
- SQL099 đã sửa đúng dấu “tất cả điểm bán”; assertion PostgreSQL kiểm tra chuỗi này đạt. Nếu owner đã chạy bản099 trước sửa dấu, có thể chạy lại toàn bộ bản hiện tại; replay đã được kiểm thử không đổi chứng từ, tồn hay audit cũ. Chưa có xác nhận SQL cloud trong hội thoại; chưa UAT tồn/đơn/quyền trên phiên đăng nhập thật. Agent không áp SQL hoặc tạo chứng từ cloud.

## 2026-11-27 — Chuẩn bị commit/push chẩn đoán sản xuất theo yêu cầu owner (KH-01/KH-03/KH-10/KH-12)

- Owner yêu cầu commit và push nhánh hiện tại. Sửa chuỗi tiếng Việt trong error detail bulk099 thành “tất cả điểm bán”, bổ sung assertion PostgreSQL chống lỗi dấu; 3/3 kiểm thử tập trung chạy lại đạt. Bằng chứng full246/246, browser390/1440px, typecheck/lint/build của checkpoint bên dưới vẫn giữ; lần sửa cuối chỉ đổi chuỗi SQL và assertion.
- Chưa có xác nhận kết quả SQL099 trên Supabase trong hội thoại. Git không tự áp migration; cần owner kiểm tra099 đã chạy thành công (nền095). Agent không tự chạy SQL cloud hoặc duyệt phiếu thật. Trạng thái push/CI sẽ được xác minh trên đúng commit và báo khi hoàn tất; còn UAT dữ liệu thật.

## 2026-11-27 — Chẩn đoán duyệt bàn sản xuất theo điểm bán (KH-01/KH-03/KH-10/KH-12; liên thông KH-05)

- Yêu cầu owner: trang 04 phải nói rõ vì sao chưa duyệt được, thiếu nguyên liệu/thành phẩm nào hay gặp lỗi gì. Truy vết code 095: Ghi sản xuất dùng công thức/BOM và kho nguyên liệu; Duyệt chuẩn bị kiểm tra thành phẩm, trước đây chỉ ném `INSUFFICIENT_FINISHED_GOODS` không có tên món/số thiếu. UI còn hiển thị sản lượng từ đơn và lỗi0 dù chưa nhập, sau đó báo chung thiếu công thức/dữ liệu vì state chưa có.
- Thêm migration 099 và RPC chỉ đọc `store_production_diagnostics`: số cần/tồn/thiếu bằng decimal string, theo từng điểm bán và tổng ngày; cùng hàm tồn thành phẩm đang được bước duyệt sử dụng. Thao tác duyệt trả đầy đủ các món thiếu trong error detail. Duyệt tất cả kiểm tra tổng nhu cầu với tồn dùng chung trước khi ghi, rollback toàn bộ nếu thiếu. Trạng thái chuẩn bị cũ được giữ lịch sử nhưng không còn hiện hoàn tất nếu bộ đơn hoặc nội dung đơn đã đổi.
- Trang 04 hiện kiểm tra tồn, tự tải lại30s/nút tải lại; thông báo riêng nguyên liệu thiếu (tên/mã/ĐVT/cần/tồn/thiếu kể cả ảnh hưởng phiếu tương lai), công thức/tỷ lệ, nhập thiếu, thời gian, quyền, kỳ khóa, mất kết nối và RPC chưa cài. Chính/thêm/lỗi phải nhập rõ, kể cả0, không tự biến đơn thành sản lượng hoặc lỗi chưa báo thành0. Giữ key khi gửi lại cùng payload sau lỗi mạng, khóa thao tác trong lúc ghi. Chi tiết điểm bán tách khỏi vùng cuộn ngang bảng để thao tác trên điện thoại.
- Bằng chứng local: full suite **246/246 đạt** (`output/store-production-full-tests.log`, ignored); 3/3 tests tập trung chạy lại đạt với PostgreSQL PGlite, kiểm tra thiếu nguyên liệu rollback, thiếu thành phẩm, tồn10 cho hai điểm cần6+8 phải chặn bulk, đủ14 duyệt/replay/audit và không trừ kho, thay đổi đơn cần duyệt lại, loại submitted/khác ngày/dòng hủy, quyền customer/anon/private helper. Typecheck, lint và Next.js production build đạt. Browser fixture riêng trang 04 kiểm tra số thiếu, lỗi nguyên liệu/quyền/schema/tỷ lệ, xác nhận thành công, retry key và màn390/1440px; xem `output/store-production-design/report.json`.
- Chưa đọc tồn/đơn thật trên cloud, chưa áp SQL099, chưa commit/push/deploy ở checkpoint này. Cần cài migration099 trên nền095 và phát hành frontend rồi UAT phiên đăng nhập với số liệu thật; không tự tạo phiếu nhập/sản xuất hay bỏ chặn tồn. Chỉ hoàn tất phạm vi chẩn đoán local, không tuyên bố hoàn tất toàn bộ KH-01/03/12. File SQL có transaction, có thể chạy lại, không sửa chứng từ/snapshot cũ; rollback frontend không xóa lịch sử/schema.

## 2026-11-27 — Kết quả CSV truy vấn nhu cầu nguyên liệu (KH-01/KH-03/KH-10)

- Đã đọc file kết quả Supabase do owner cung cấp. Hàm tổng hợp đang lấy công thức publish hiệu lực theo ngày và bung BOM theo mã món; đây không phải phép đổi nhầm `g` sang `kg` ở bước hiển thị. CR/DL/ĐV hiện đều ra `4.482857143 kg`.
- CSV xác định điểm lệch: món `CCC` dùng recipe rev 7 (`9546e360-b1ef-49a2-9b02-b518f15bf322`), 68 hộp × hệ số đầu ra 10, đóng góp `4.25 kg` cho từng vật tư CR/DL/ĐV. CC rev22 đóng góp `0.162857143 kg`, CC-NC rev4 `0.04 kg`, CCC-NC rev8 `0.03 kg` mỗi loại.
- Truy vết xác nhận CCC rev7 đi qua công thức con CCC-NC rev7 (16 lát, 10 g CR/DL/ĐV mỗi mẻ), với hệ số sản phẩm `CCC` là 10 và tỷ lệ cha/con là 10. Vì vậy ra 62.5 g/vật tư cho mỗi hộp, tổng 4.25 kg/68 hộp. Đính chính kết luận trước: kết quả chỉ có dòng vật tư ở công thức con, thiếu sản lượng/ĐVT đầu ra CCC và dòng liên kết CCC→CCC-NC, nên CHƯA đủ bằng chứng khẳng định sửa hệ số bán 10→1. Cũng phải xét trường hợp đầu ra công thức cha khai báo theo lát nhưng định lượng công thức con khai báo theo hộp.
- Các đối chiếu: `CC` hệ số 1 cho 8.571428 g mỗi hộp, `CC-NC` hệ số 14 cho 10 g mỗi cây, `CCC-NC` hệ số 16 cho 10 g mỗi cây. Nếu hộp CC dùng 12 lát/14 và hộp CCC dùng 10 lát/16, nhu cầu đúng của các món cuộn là 0.657857 kg mỗi vật tư. Tỷ lệ đóng hộp này còn phải đối chiếu header/dòng cha của phiên bản publish; không dùng prototype để xác nhận dữ liệu live.
- Đã đối chiếu đủ 10 món trong CSV: 6 món cơm nắm (227 phần) không có dòng nhu cầu CR/DL/ĐV; 4 món cuộn (94 hộp/cây theo đơn vị bán riêng) đóng góp toàn bộ CR/DL/ĐV ở kết quả này. Không nhân nguyên liệu cuộn với tổng 321 món.
- Đã mở rộng truy vấn thứ ba trong `supabase/diagnostics/order_material_demand_audit_20261127.sql` để lấy tất cả món đang đặt và toàn bộ dòng nguyên liệu/công thức con, kèm đầu ra cha/con, đơn vị bán, nguồn/ngày liên kết và hệ số theo từng tầng. Đây là truy vấn chỉ đọc; chưa chạy với dữ liệu cloud mới. Chờ kết quả đầy đủ để xác định sửa hệ số bán, định lượng cha hay sản lượng đầu ra; chưa sửa dữ liệu live. KH-01/KH-03/KH-10 còn chờ xác nhận dữ liệu và điều chỉnh có audit.
- Bằng chứng kiểm tra truy vấn mở rộng: chạy PGlite tạm với dữ liệu giả lập, trả 11 dòng/3 món; có đủ header cha, cạnh cha→con và dòng vật tư. Kiểm tra link tường minh, fallback tỷ lệ lưu/cùng ĐVT, công thức con dùng chung không nhân chéo nguyên liệu, lọc ngày/trạng thái/hủy đều đạt. `git diff --check` đạt. Đây là kiểm tra SQL cục bộ, không xác nhận dữ liệu nghiệp vụ cloud.
- UI `/app/products` có `Liên kết công thức` → `Thêm phiên bản` qua `public.save_commercial_terms`, nhưng chỉ dùng sau khi xác nhận đúng tỷ lệ. RPC chỉ INSERT theo ngày; trùng ngày hiệu lực cần luồng điều chỉnh có audit cùng ngày. `publish_recipe_at` giữ hệ số cũ nên công bố lại thông thường không tự sửa hệ số bán.

## 2026-11-27 — Đối chiếu sơ bộ định lượng cuộn với nhu cầu nguyên liệu (KH-01/KH-03/KH-10)

- Theo hai ảnh chi tiết công thức, mỗi cây cuộn dùng 10 g cà rốt, dưa leo và đậu ve; một công thức ra 14 lát, công thức còn lại ra 16 lát. Bảng đơn trong ảnh có 19 hộp cơm cuộn, 68 hộp cơm cuộn chiên, 4 cây cuộn và 3 cây cuộn chiên.
- Tính thử theo tỷ lệ đóng hộp 12/14 cây và 10/16 cây trong `source/CHIFAA_COMBINE_PHAT_THAO.html`: `10 × (19×12/14 + 68×10/16 + 4 + 3) = 657.857 g` cho mỗi nguyên liệu CR/DL/ĐV, khoảng 0,658 kg. Đây chỉ là phép tính đối chiếu; file HTML là prototype/demo, không phải bằng chứng phiên bản công thức đang publish. Ảnh tổng hợp đang hiện CR 4,48 kg, cao khoảng 6,81 lần so với phép tính cuộn này.
- Đọc logic `private.planning_needs` và `private.bom`: nhu cầu món nhân hệ số đầu ra đã lưu; từng dòng công thức và công thức con được chia theo sản lượng đầu ra. Chưa thể kết luận lỗi nằm ở phép bung BOM, tỷ lệ liên kết sản phẩm, phiên bản công thức hay dữ liệu đơn vị vì phiên này không có kết nối đọc PostgreSQL hiện hành; `supabase/seed.sql` không có dữ liệu nghiệp vụ. Sáu công thức cơm nắm và hệ số hộp/lát cần đối chiếu trực tiếp ở dữ liệu publish.
- Trạng thái: KH-01 chưa xác nhận xong; không sửa dữ liệu, không áp SQL cloud. Đã chuẩn bị truy vấn chỉ-đọc `supabase/diagnostics/order_material_demand_audit_20261127.sql`, dùng hàm phân giải công thức/BOM/chuyển đơn vị của ứng dụng để xuất nhu cầu theo từng món-vật tư và các lỗi công thức/đơn vị. Chưa chạy được vì phiên này không có kết nối PostgreSQL; cần kết quả truy vấn để xác định và soạn điều chỉnh đúng phiên bản/hệ số, không UPDATE trực tiếp tổng nhu cầu dẫn xuất.

## 2026-11-26 — Lọc ngày giao và sửa/hủy đơn đã duyệt (KH-01/KH-03/KH-10/KH-12)

- Màn duyệt đơn mặc định lọc ngày giao kế tiếp theo múi giờ Việt Nam, có thể chọn ngày khác; lọc/paging thực hiện tại RPC. Thêm sửa số lượng món và hủy đơn ở trạng thái approved/scheduled trước khi phát sinh lô sản xuất hoặc giao. Sửa cập nhật phần số lượng đơn trong kế hoạch, nhu cầu nguyên liệu được tính lại từ đơn đã sửa; hủy loại đơn khỏi kế hoạch/tổng hợp active nhưng giữ chứng từ, dòng món, lịch sử trạng thái và audit. Mọi thao tác yêu cầu lý do, quyền approve, version và idempotency; scheduled cần thêm quyền production:edit. Không cho sửa/hủy khi đã giao, plan đóng, hoặc đã có batch sản xuất.
- Migration `supabase/migrations/202611260094_order_date_review_and_approved_edits.sql`; RPC types sinh lại trong `web/lib/database/generated.ts`; UI tại `web/features/orders/review-orders.tsx`; kiểm thử tại `web/tests/approved-order-management.test.ts`.
- Bằng chứng: test PostgreSQL mới 2/2 đạt (lọc ngày server, sửa/hủy, kế hoạch và giữ lịch sử); typecheck, lint, build và `git diff --check` đạt. Toàn suite có 237 test cũ đạt; tiến trình suite riêng file mới gặp `spawn EPERM` do esbuild worker trong sandbox, sau đó test file chạy riêng ngoài sandbox đạt 2/2.
- Chưa áp migration lên Supabase, chưa push/deploy, chưa UAT bằng đơn thật. Cần triển khai migration 094 trước frontend để RPC date/edit/cancel có mặt; UAT bằng đơn approved chưa sản xuất, kiểm tra lại kế hoạch và nhu cầu. Đơn đã sản xuất/giao cần quy trình điều chỉnh chứng từ riêng, không bị xóa lịch sử.

## 2026-11-26 — Bỏ qua món chưa đủ công thức khi ghi sản xuất (KH-01/KH-03/KH-10/KH-11)

- Giao diện ghi sản xuất giờ chỉ gửi món đã có công thức hiệu lực và tỷ lệ hợp lệ; món chưa có công thức hoặc còn thiếu tỷ lệ vẫn bị khóa và được bỏ qua. Có thể lưu cùng đợt các món đủ công thức; nếu không còn món hợp lệ, giao diện báo rõ. Với mỗi món gửi đi vẫn phải nhập đủ chính/thêm/lỗi, số 0 là đã xác nhận, cùng giờ và lý do.
- Kiểm thử fixture xác nhận payload chỉ có món hợp lệ khi danh mục đồng thời có món chưa có công thức và món thiếu tỷ lệ; đủ 3 số (kể cả 0). Browser routes đạt 30 tổ hợp ở 320/390/768/1024/1440px, không overflow. `npm test` 237/237, `npm run typecheck`, `npm run lint`, `npm run build` và `npm run test:production` đạt. Build/typecheck được chạy tuần tự; một lần chạy đồng thời ban đầu gặp đua thư mục `.next`, đã chạy lại riêng thành công.
- Chỉ sửa giao diện/test fixture, không thay đổi SQL hoặc dữ liệu. SQL 093 cho nguồn kế hoạch/công thức cùng mã vẫn chưa được xác nhận đã áp ở Supabase; còn owner xác nhận `production_planning_ready=true` và UAT đơn/công thức thật. Khi dùng chế độ thay thế toàn ngày, các món không gửi đi vẫn vắng khỏi sản lượng hiệu lực theo đúng semantics thay thế đã có; phiếu lịch sử không bị xóa.

## 2026-11-26 — Sửa nguồn kế hoạch và chọn công thức sản xuất (KH-01/KH-03/KH-09/KH-10/KH-11/KH-12)

- Đã truy vết cột thủ công về `production_plan_revisions` (phiếu kế hoạch đã lưu gần nhất); hệ thống trước đây không tự cộng đơn khách vào cột này. Vì chưa có đối chiếu dữ liệu thật, giữ nguyên các số cũ như 21/66, không tự xóa hoặc coi là đơn hàng. Giao diện giờ tách đơn đã duyệt khỏi phần ngoài đơn, mặc định nhập phần bổ sung, có lựa chọn sửa tổng ngoài đơn, ghi lý do và hiện nguồn/người/ngày của phiếu cũ. Số đơn theo ngày được tải lại độc lập; khi lưu chỉ gửi phần thủ công.
- Sửa truy vấn kế hoạch/sản xuất để dùng cùng lựa chọn công thức đã công bố đúng ngày, kể cả công thức hợp lệ cùng mã món khi chưa có liên kết tường minh; chỉ dùng tỷ lệ đầu ra đã xác minh. Công thức tương lai, thiếu tỷ lệ hoặc không hợp lệ vẫn chặn ghi sản xuất kèm lý do cụ thể. Đơn duyệt chưa gắn kế hoạch được tính vào nhu cầu ở kho nguyên liệu duy nhất, có quyền xem đơn; đọc không tự tạo kế hoạch hoặc ghi tồn. Snapshot sản xuất, kho, đơn và báo cáo cũ được giữ nguyên.
- Migration `supabase/migrations/202611260093_production_planning_sources.sql`; gói SQL Editor `output/CHIFAA_PRODUCTION_PLANNING_FIX.sql` (đã tạo lại sau chỉnh cuối). Guard yêu cầu owner, migration 089, khóa advisory và transaction; bước sẵn sàng trả `production_planning_ready`. Đã push commit `df55d97` lên `chifaa-next-dev`; GitHub verify run `45794292591` thành công, Vercel deployment `36QDAQTMRLPvnPDfvXXp7aXN48E8` báo hoàn tất. Chưa chạy migration trên Supabase hoặc đọc dữ liệu thật; các trường/nguồn mới cần SQL 093 để hoạt động đầy đủ.
- Bằng chứng local: `npm test` 237/237 đạt; kiểm thử PGlite xác nhận đơn chưa phân kế hoạch được tính đúng một lần, append/replacement không cộng trùng số đơn, đọc không ghi nghiệp vụ, cùng mã/công thức đúng ngày được chọn, sai tỷ lệ/ngày tương lai bị chặn, snapshot/stock/audit giữ nguyên khi cài/replay/rollback. Browser fixture đạt 30 route/kích thước ở 320–1440px và các ca nguồn kế hoạch, sửa đơn, normalize số 047→47, khóa công thức thiếu tỷ lệ; không có lỗi console/overflow (`output/production-design/report.json`). Typecheck, lint, build và `git diff --check` đạt ở lượt kiểm tra hiện tại.
- Còn lại: owner chạy gói SQL trên đúng Supabase project và xác nhận `production_planning_ready=true`; sau đó UAT quyền, số đơn/công thức theo ngày bằng phiên đăng nhập thật. Web đã deploy trước khi xác nhận SQL theo yêu cầu owner; nếu SQL chưa chạy, backend cũ chưa trả demand chưa phân kế hoạch và công thức cùng mã. Chưa thể khẳng định số thủ công 21/66 có trùng đơn hay không nếu chưa đối chiếu phiếu thật.

## 2026-11-26 — Sửa GitHub Actions lỗi database types (KH-10/KH-12)

- Owner báo push GitHub lỗi. Đọc GitHub API: push631d2c6/Vercel đều thành công, nhưng `verify` của run45783124975/job139783180882 dừng ở `git diff --exit-code -- lib/database/generated.ts`; `npm ci` và `npm run db:types` trước đó đều đạt. Không phải lỗiSQL cloud hoặc deploy. Bỏ sót generated types cho RPC091 trong commit trước.
- Chạy `npm run db:types` từ migrations local:102 bảng/99RPCs. Diff chỉ thêm `public_order_links_v2` vào generated.ts; không đổi runtime, migrations, tiền hoặc dữ liệu. Chạy lại generator và so SHA256 xác nhận file ổn định, không tạo diff mới. Typecheck/lint/build và4/4 tests link/quantity-discount đạt. Full234 đã đạt ở checkpoint nghiệp vụ; không chạy lại local vì chỉ đổi type generated, CI sẽ chạy toàn bộ.
- Đã push `a0ea8dd` lên `chifaa-next-dev`. GitHub verify run45784174288/job139786662280 đã **completed/success**: sinh types/diff/typecheck/lint/npm test/build đều đạt. Vercel success, deployment https://vercel.com/thanhan10981s-projects/chifaa-combine-web/GE6GjduEiAirivrsywhNcfHHqUkE ; bằng chứng ignored `output/checks/generated-types-ci-fix-status.json`. Không áp SQL cloud, không tắt/bỏ qua bướcCI. Còn UAT nghiệp vụ thực đã ghi ở checkpoint trước; lỗi verify này đã được xử lý.

## 2026-11-26 — Phát hành link cố định và chiết khấu từng món (KH-05/KH-10/KH-12)

- Owner gửi ảnh49 hộp×15.000 vẫnCK17% (124.950, còn610.050). Git xác nhận branch còn ahead2: code mới chưa push, ảnh là cách tính cũ. Owner sau đó xác nhận đã chạy gói mới, cả `persistent_store_links_ready` và `quantity_discounts_ready` đều true. Đây là xác nhận của owner, agent không tự áp hoặc đọc SQL cloud.
- Đã push `b0b5a59` và `631d2c6` lên `origin/chifaa-next-dev` theo quyền cập nhật web đã cấp. GitHub status của631d2c6 xác nhận Vercel `success / Deployment has completed` lúc15:28 ngày26/11/2026 (Asia/Saigon). Deployment https://vercel.com/thanhan10981s-projects/chifaa-combine-web/9tn5eTvEy3nw2M2MwfmpJXYxgcF8 ; bằng chứng ignored `output/checks/order-links-quantity-discounts-deploy.json`.
- Kiểm tra chỉ đọc URL public `/portal`: HTTP200,18 scripts tải được; bundle có `quantity_discount_rule` và `discount_eligible`, bằng chứng ignored `output/checks/quantity-discounts-live-assets.json`. Không đọc token/liên hệ thật, không gửi đơn hoặc thay chứng từ. Không sửa runtime sau234 tests của checkpoint trước, không chạy lại tests không cần thiết cho bước phát hành.
- Đề nghị owner tải lại mạnh Ctrl+F5 và kiểm tra giỏ49 hộp:CK15%=110.250, còn624.750;50 hộp:CK17%=127.500, còn622.500. Còn UAT bằng link/giỏ thật và đối chiếu đơn mới/hóa đơn; không tính lại chứng từ đã nhận trước khi đổi quy tắc. Các dòng chờ SQL/push ở checkpoint trước là lịch sử, đã được giải quyết bằng xác nhận owner và push lần này.

## 2026-11-26 — Chiết khấu từng món dưới50/đủ50 (KH-05/KH-10/KH-12)

- Owner chốt qua trả lời trực tiếp: **chỉ món đang bật chiết khấu**, dưới50 giảm15%, từ50 trở lên giảm17% cho **toàn bộ số lượng của riêng món đó** trong đơn; không cộng25 mónA+25 mónB, không tính từng phần topping hoặc tự đổi đơn vị. Đã ghi bổ sung vào tài liệu yêu cầu khách hàng.
- Migration092 thêm helper eligibility theo policy bật/checkbox từng món đúng ngày (fallback legacy discount khi chưa có policy), helper rate0/15/17. Sửa tính server trong core gửi đơn công khai/link, options/toppings gọi chung core, gán điểm bán khi duyệt đơn công khai và thêm/sửa món của đơn submitted. Không update hàng loạt đơn cũ, không đổi giá hay rule thu hồi/thu tiền; snapshot được hóa đơn/tổng hợp/công nợ dùng tiếp. Cổng có tài khoản riêng `submit_order` và các quy trình bán trực tiếp ngoài cổng công khai không đổi trong phạm vi này.
- Catalog linked trả `discount_eligible` + `quantity_discount_rule` version1; UI tính Decimal theo SL từng món ở card/giỏ/tổng tiền, nêu rõ mốc50. Khi RPC chưa cập nhật, giữ cách hiển thị theo contract cũ để không báo giảm sai với backend cũ. Không tin discount từ client, không công khai danh sách điểm bán hoặc giá riêng của điểm khác. Giữ lịch sử/snapshot của đơn đã nhận khi retry hoặc policy đổi.
- Bằng chứng: typecheck/lint/build và `git diff --check` đạt; **234/234 full tests** qua `npm test` đạt. **3/3 tests quantity-discount cuối** chạy lại sau chỉnh package/fixture và thêm policy tắt/retry đạt. Có49/50/51, đi lên/xuống mốc50,25+25, excluded51/60, payload tự gửi discount bị chặn, tổng chính xác, tắt policy không viết lại đơn, anon không gọi helper, gói apply/replay giữ đơnfulfilled50×15.000 CK12%/sổ tiền/công nợ/audit và rollback cả091 nếu092 lỗi. Test sửa085 thiếu ở `public-portal.test.ts` bỏ qua092 phụ thuộc085 để giữ đúng ca sửa phiên bản cũ. Các lần đầu test fail do fixture note/identity/ngày đã được sửa và chạy lại đạt, không phải cloud.
- Browser cuối `node scripts/design-check.mjs --public-portal --quantity-discounts-only` đạt390/1440px, đã xem hai ảnh: card/giỏ đổi15/17 theo49/50/51; hai món25 không gộp; excluded60 khôngCK; tổng mixed1.510.000; không tràn viewport. Bằng chứng synthetic ignored `output/public-portal-design/report.json`, `quantity-discounts-*.png`. Lần đầu fixture browser không reset basket giữa hai viewport; đã tách URL và lần chạy cuối đạt.
- Đã tạo **gói mới** `output/CHIFAA_ORDER_LINKS_AND_DISCOUNTS.sql` qua `node --import tsx scripts/package-order-quantity-discounts.ts`: gồm091+092, một transaction/owner guard/advisory lock, skip phần đã có, kiểm tra mismatch trước thay function, normalizeCRLF của function cũ. Nếu091 đã chạy riêng thì gói mới chỉ cài092. **Chưa áp cloud/chưa push frontend**: owner chạy gói mới, kết quả cuối cần `persistent_store_links_ready=true` và `quantity_discounts_ready=true`, rồi xác nhận để push các commit đang local và kiểm tra Vercel. Không được chỉ chạy file091 cũ rồi coi chiết khấu đã cài.
- Còn UAT link/đơn thật và kiểm tra hóa đơn sau gửi, không đưa thông tin khách/token thật vàoGit. Rollback giao diện về `b97cd5f`; nếu cần rollback nghiệp vụ092 phải phục hồi các function trước092 bằng gói có kiểm tra, giữ rate đã snapshot và không sửa chứng từ đã chốt. Không sửa workbook, không tự áp SQL cloud.

## 2026-11-26 — Popup gọn và link cố định cho điểm bán (KH-10/KH-12, liên thông KH-05)

- Owner yêu cầu popup gọn, link cố định có thể lấy lại sau đóng/mở hoặc tải lại, tránh tạo nhiều. Popup tối đa480px, có lề ở320px, chọn điểm bán là hiện link đã lưu; nút Sao chép/Mở link, thu hồi trong mục Quản lý link thu gọn. Trạng thái tải/lỗi/thử lại; chưa có RPC091 thì báo cần cập nhật database và không cho tạo thêm bằng API cũ. Không lưu token vào localStorage hoặc URL nội bộ.
- Migration091 thêm `saved_token` trong bảng private đã khóa RLS/quyền đọc trực tiếp, xác minh hash; chỉ RPC có orders:create + stores:view và creator/Admin mới lấy được token. Khôi phục một link đang hoạt động mới nhất mỗi điểm bán từ receipt tạo link còn token hợp lệ. Giữ mọi link cũ, không thu hồi/đổi token đã gửi. Nếu receipt cũ không còn token thì lấy link một lần để lưu mới, link legacy vẫn hoạt động. Unique partial index và khóa hàng stores bảo vệ một link có thể lấy lại đang hoạt động mỗi điểm bán; key khác vẫn trả link này, retry key cũ giữ kết quả khi còn hiệu lực, không hồi sinh link bị thu hồi. Audit không chứa token. Không thay catalog/giá/chiết khấu/đơn/công nợ/snapshot.
- Bằng chứng: typecheck/lint/build đạt; **231/231 full tests** đạt qua `npm test`, thêm test PostgreSQL persistent-order-links và giữ public-portal hồi quy. Sau chỉnh cuối về replay legacy, test persistent-order-links chạy lại **1/1 đạt**, đã sinh lại gói SQL cuối. Test kiểm tra recovery/replay/khác key/khác điểm bán/anon/quyền/private/audit/thu hồi/điểm ngừng hoạt động; gói owner apply/replay không sửa link legacy. Browser `node scripts/design-check.mjs --public-portal --links-only` cuối đạt 320/390/768/1440px: tạo đúng một lần, reload/reopen giữ URL, không tạo thêm, thu hồi được, thiếu091 khóa tạo. Đã xem ảnh320/1440 cuối, không tràn/không chạm mép. Bằng chứng synthetic ignored `output/public-portal-design/report.json`, `persistent-link-*.png`; không phải cloud UAT.
- **Chưa áp SQL cloud/chưa phát hành frontend lần này**: cần owner chạy `output/CHIFAA_PERSISTENT_STORE_LINKS.sql` trong SQL Editor đúng dự án; kết quả phải `persistent_store_links_ready=true`. Gói tạo bằng `node --import tsx scripts/package-persistent-order-links.ts`, có owner guard/transaction/replay guard. Đợi xác nhận SQL rồi push frontend theo quyền đã cấp để không làm gián đoạn popup hiện tại khi RPC mới chưa có. Còn UAT link thật qua hai phiên/trình duyệt; không đưa token/liên hệ thật vào Git. Rollback frontend về `b97cd5f`; không xóa bảng/link private hoặc lịch sử; schema091 có thể giữ khi rollback giao diện.

## 2026-11-26 — Bỏ dòng mã đơn và chú thích cuối hóa đơn (KH-05/KH-10/KH-12)

- Theo yêu cầu owner, xóa toàn bộ footer mã đơn/chú thích hóa đơn nội bộ trong `SalesInvoice`, bỏ CSS footer không còn dùng. Giữ bố cục A5, tổng tiền, tiền bằng chữ và vùng ký nhận; không thay quy tắc tiền, snapshot hoặc SQL.
- Typecheck, lint, build và 7/7 tests `sales-invoice.test.ts` + `order-summary.test.ts` đạt. Render HTML bằng React xác nhận không còn footer/nhãn mã đơn/chú thích, vẫn có tổng thanh toán và hai bên ký. Lần gọi custom loader với `--test-isolation=none` không resolve module; chạy lại bằng `node --import tsx` đã đạt. Không sinh lại PDF hoặc thử máy in thật vì chỉ xóa footer, không đổi khổ giấy/bảng.
- Đã push `b97cd5f` lên `chifaa-next-dev` theo quyền cập nhật web đã cấp. GitHub commit status xác nhận Vercel `success / Deployment has completed` lúc 13:28 ngày 26/11/2026 (Asia/Saigon); deployment https://vercel.com/thanhan10981s-projects/chifaa-combine-web/4e7gUjpTvCY7Rff3eBR55JqtP9B2 ; bằng chứng ignored `output/checks/sales-invoice-no-footer-deploy.json`. Còn UAT phiên đăng nhập/máy in thật.

## 2026-11-26 — Thu gọn hóa đơn để in A5 (KH-05/KH-10/KH-12)

- Theo yêu cầu tiếp theo của owner, đổi khổ giấy phiếu từ A4 sang **A5 dọc, lề 7 mm**; nội dung Times New Roman 10 pt, ô bảng tối thiểu 5 mm, khoảng cách và vùng ký nhận gọn lại. Giữ đúng mẫu/thứ tự món/giá/SL/CK và quy tắc tiền của checkpoint trước; không sửa dữ liệu hay SQL. Tên/địa chỉ dài được xuống dòng, không cắt hoặc thu nhỏ toàn phiếu bằng scale.
- Typecheck, lint, build cuối và git diff --check đạt; **7/7 tests liên quan** `sales-invoice.test.ts` + `order-summary.test.ts` qua Node/loader đạt. Không chạy lại toàn bộ 230 tests vì chỉ đổi CSS/khổ giấy; full230 đã đạt ở checkpoint ngay trước.
- Browser `node scripts/design-check.mjs --orders` đạt, giữ hồi quy giao đơn/công nợ/nhận trả kiosk/tổng hợp và màn hình nhỏ; phiếu đủ 11 món, không tràn ô, tổng vàng một lần. PDF thường và PDF tên/địa chỉ/ghi chú dài đều **1 trang A5**, MediaBox **420 × 594.96 pt**. Đã render và xem cả hai ảnh: bảng/chữ/số tiền/ký nhận rõ, không cắt nội dung. Bằng chứng ignored `output/design-parity/report.json`, `sales-invoice-print.pdf`, `sales-invoice-a5-long-fields.pdf` và hai ảnh tương ứng `*-pdf-page-1.png`. Fixture tổng hợp; chưa thử trên máy in thật.
- Owner đã yêu cầu commit và push bản sửa A5 lên nhánh hiện tại `chifaa-next-dev`. Checkpoint này đủ kiểm tra để đưa lên Git; trạng thái triển khai Vercel cần xác nhận riêng sau push. Khi in chọn A5 dọc, tỷ lệ 100%, tắt đầu/chân trang trình duyệt nếu đang bật. Còn UAT phiên đăng nhập/máy in thật; không có bước SQL cloud hay rollback DB.

## 2026-11-26 — Mẫu hóa đơn bán hàng và thứ tự món theo ảnh (KH-05/KH-10/KH-12)

- Thay riêng phiếu in trong chi tiết `/app/orders` bằng mẫu bảng 6 cột TT / tên sản phẩm / ĐVT / SL / đơn giá / thành tiền, thông tin cơ sở theo ảnh, khách/địa chỉ, ngày giao, tiền bằng chữ và hai bên ký nhận. Danh sách chính theo CN-XXPM, CN-XXMY, CN-TERI, CN-GPM, CN-BV, CN-CNM, CC, CCC, CN-MY; sau tổng cộng/CK thương mại là CC-NC, CCC-NC rồi tổng thanh toán vàng. A4 dọc, viền đen, Times New Roman; CSS ô in riêng để tránh bị bảng ứng dụng ghi đè giãn dòng, màu và font. Không lặp tổng ở tfoot trên từng trang.
- Chỉ giá/số lượng/ĐVT/tên món/chiết khấu thực của chi tiết đơn được điền. Món chuẩn không có trong đơn giữ dòng trống, không điền giá 15.000/10.000/11.000 từ ảnh; món mới và dòng trùng mã vẫn giữ đủ. Hai mức CK15/17 có nhãn theo mẫu, số tiền chỉ hiện khi có tỷ lệ tương ứng; tỷ lệ khác thêm dòng riêng. Thành tiền dòng là trước CK, tổng thanh toán là tổng sau CK; làm tròn từng dòng gross/net bằng Decimal theo PostgreSQL `round`, không dùng float. Giữ tổng theo đơn như phiếu cũ, không tự cấn hỗ trợ hàng trả, coi là tiền đã thu hoặc đổi quy tắc KH-05. Địa chỉ khách chưa có trong payload để trống, không suy từ địa chỉ cơ sở hay tự đọc danh mục cần quyền khác.
- Bằng chứng cục bộ: typecheck, lint, build cuối và git diff --check đạt; **230/230 full tests đạt** cả qua Node/loader (`output/checks/sales-invoice-full-tests.log`) và `npm test` ngoài sandbox (`output/checks/sales-invoice-npm-tests.log`, đều ignored), gồm ba ca mới về thứ tự/placeholder/món mới/dòng trùng/bất biến snapshot, CK hỗn hợp/phân số/bigint và tiếng Việt tiền bằng chữ. Lần npm test trong sandbox gặp esbuild `spawn EPERM`; lần chạy lại ngoài sandbox đã đạt.
- Browser `node scripts/design-check.mjs --orders` đạt: giữ giao/thu công nợ/nhận trả kiosk, bảng tổng hợp và thứ tự/số lượng màn hình/in, bố cục 320/390/1280; phiếu in nhận 11 dòng đảo thứ tự từ RPC và hiển thị đúng thứ tự chuẩn, tổng đúng một lần, không tràn ô, Times New Roman, màu vàng kể cả tắt in nền. PDF xác nhận **1 trang A4 dọc**, MediaBox 594.96 × 841.92 pt; áp tên trang lên html/body để tránh kế thừa giấy ngang của bảng tổng hợp. Đã render và xem ảnh trực tiếp từ PDF, đủ viền đen/chữ/ký nhận. Bằng chứng ignored `output/design-parity/report.json`, `sales-invoice-print.pdf`, `sales-invoice-pdf-page-1.png`; dữ liệu fixture tổng hợp, chưa phải UAT cloud/máy in thật.
- Phạm vi: frontend chỉ đọc; không SQL/migration cloud, không sửa workbook, giá/dữ liệu nghiệp vụ thật hoặc snapshot. Chưa commit/push/deploy bản sửa này; còn phát hành theo quyền và UAT phiên đăng nhập thật/máy in. Rollback bằng khôi phục component/CSS phiếu trước thay đổi, không có rollback DB.

## 2026-11-26 — Sửa lỗi lưu chấm công INVALID_MONEY (KH-02/KH-09/KH-10)

- Ảnh owner cho thấy `submit_entry` trả HTTP 400, `P0001 INVALID_MONEY` khi lưu ca từ bảng chấm công. Đối chiếu `private.entry_money` và nhánh attendance của RPC: bốn trường `daily`, `support`, `advance`, `deduction` bắt buộc là chuỗi số, kể cả khi không phát sinh tiền. Bảng chấm công mới chỉ gửi giờ/bộ phận nên thiếu bốn trường này; transaction rollback, không tạo ca từ lần lỗi.
- Form bảng chấm công nay điền `0` cho khoản chưa có, giữ giá trị trong journal khi sửa ca. Không đổi SQL, mức lương, phụ cấp hoặc chứng từ đã chốt. Giữ idempotency và tham chiếu journal cũ.
- Kiểm tra cục bộ: typecheck, lint, build, `git diff --check` và **227/227 kiểm thử PostgreSQL** đạt; `node scripts/design-check.mjs --entries` đạt với 50 bố cục, lưu ca mới/qua đêm và kiểm tra đủ bốn trường tiền bằng `0`, sửa ca/retry cùng khóa. Fixture/PGlite chưa phải UAT cloud bằng tài khoản owner.
- Đã push frontend commit `377e93a` lên `chifaa-next-dev` theo quyền cập nhật đã cấp. GitHub commit status xác nhận Vercel `success / Deployment has completed` lúc 04:08:57 UTC; deployment https://vercel.com/thanhan10981s-projects/chifaa-combine-web/A5sjpk4mzBviMKpwVB6SVjApuCwC và bằng chứng ignored `output/checks/attendance-save-deploy.json`. Không áp SQL cloud hoặc ghi dữ liệu nghiệp vụ thật.
- Còn lại: xác nhận lưu ca thật trên trang đã phát hành bằng phiên đăng nhập và xem bản ghi chấm công/bảng lương đúng ngày; chưa thay đổi quy tắc phụ cấp ca trong UI bảng này.

## 2026-11-26 — Thứ tự Danh mục món bán theo ảnh (KH-10, REQ-CAT-03)

- Yêu cầu mới nhất áp dụng cho /app/products: CN-XXPM, CN-XXMY, CN-TERI, CN-GPM, CN-BV, CN-CNM, CC, CCC, CN-MY, CC-NC, CCC-NC. Hai món nguyên cây nằm sau Mì trộn Chifaa. Đây là thứ tự trình bày theo mã đã đối chiếu ở checkpoint 25/11; không lấy các số lượng hay dòng tổng trong ảnh làm dữ liệu danh mục.
- Chuyển thứ tự sẵn có của bảng tổng hợp đơn sang helper dùng chung lib/product-order.ts; Danh mục món bán và sortOrderSummaryProducts cùng dùng helper clone mảng, giữ nguyên object/dữ liệu nguồn. Món ngoài danh sách xếp sau theo thứ tự server. Không đổi thứ tự cổng đặt hàng hoặc những danh mục khác.
- Riêng products đọc đủ các trang commercial_catalog hiện có (100 dòng/lần, cùng ngày/tìm kiếm/trạng thái/quyền), kiểm tra total/trùng/thiếu trang rồi mới sắp và phân trang UI 25. Chuyển trang dùng lại cache đầy đủ; đổi lọc/ngày đặt lại trang, phạm vi co lại không hiển thị trang rỗng vượt cuối. Các danh mục còn lại vẫn phân trang server 25. Không sửa DB/RPC, giá, đơn vị, công thức, quyền, số lượng đơn hay snapshot.
- Kiểm tra đã đạt: typecheck, lint, build và git diff --check. Browser --commercial đạt 4 danh mục × 5 kích thước 320–1440 và ca thứ tự mới ở 320/390/768/1440: đủ 11 mã/STT/tên/ĐVT theo ảnh; 114 món qua 2 trang server được sắp trước phân trang 25; giữ món mới; lọc/tìm/ngày/lỗi/thử lại; chỉ xem không ghi nghiệp vụ. Giữ các ca sửa metadata, giá, liên kết công thức, quyền và idempotency cũ. Report/ảnh synthetic ignored output/commercial-design/report.json và product-menu-order-*.png; đã xem ảnh 390/1440. Đây không phải UAT dữ liệu thật.
- **227/227 full tests đạt** qua Node/loader (ignored output/checks/product-menu-order-full-tests.log), gồm hồi quy bảng tổng hợp/Excel giữ đúng thứ tự, số lượng và object nguồn sau dùng chung helper. Đã push frontend 4e9e45e lên chifaa-next-dev theo quyền cập nhật frontend đã cấp trong phiên. GitHub commit status xác nhận Vercel success / Deployment has completed, deployment https://vercel.com/thanhan10981s-projects/chifaa-combine-web/2YD8C4w6TpRLeUShUw1n4dkXcEoe; bằng chứng ignored output/checks/product-menu-order-deploy.json. Không cần SQL cloud hoặc thay dữ liệu thật.
- Còn lại: owner tải lại Danh mục món bán để UAT trong phiên đăng nhập thật; chưa đọc dữ liệu tài khoản thật để xác nhận từng món hiện có. Rollback giao diện bằng phát hành lại frontend e2aeabb, không có bước rollback DB cho thay đổi chỉ đọc này.

## 2026-11-26 — Cảnh báo/bổ sung hàng lấy nhu cầu đơn đã duyệt (KH-01/KH-10/KH-12)

- Đối chiếu ảnh và code: tồn/danh mục ở trang kho đã đọc RPC Supabase; phần nhu cầu cũ chỉ lấy kế hoạch đã lưu/phân kho, nên đơn approved chưa có plan không đi vào đề xuất. Không kết luận số tồn thật trong ảnh là dữ liệu giả, không sửa hay tạo số tồn để lấp chỗ trống. Checkpoint 25/11 mới sửa nguồn đơn ở /app/requirements; lần này sửa riêng /app/reorder.
- Mặc định **Đơn khách đã duyệt** khi đủ quyền orders/requirements/inventory:view; RPC hiện có order_material_demand theo ngày cần chuẩn bị/ngày giao (approved/scheduled/fulfilled, loại submitted/đơn và dòng hủy). **Kế hoạch đã lưu** là nguồn riêng, không cộng trùng. Hiện món đóng góp, vấn đề công thức/quy đổi cụ thể, trạng thái tải/lỗi/thử lại và hướng dẫn duyệt đơn. Refetch 30s và hủy request cũ khi đổi phạm vi.
- Đề xuất = max(0, tối thiểu + nhu cầu đơn − tồn riêng kho nguyên liệu đến ngày chọn), decimal chính xác. Không dùng tồn/thiếu toàn bộ kho của RPC đơn hàng để tính mua ở kho hiện tại. Chưa có tồn/tối thiểu/ĐVT hoặc quy đổi khác chuẩn giữ null và nêu lý do; không có đơn đã duyệt thì chỉ bù tối thiểu. Nhu cầu có issue chỉ hiện lượng tính được một phần, chưa đề xuất mua; lỗi nhu cầu hoặc lỗi tồn cũng khóa đề xuất. Vật tư chưa rõ nhu cầu vẫn vào bộ lọc Cần chú ý.
- Đọc đủ các trang inventory_workspace(status=all) theo tìm kiếm/nhóm, kiểm tra inventory_version/total/trùng/thiếu trang rồi mới ghép nhu cầu, lọc Cần chú ý và phân trang 50. Vì vậy vật tư đủ tối thiểu nhưng thiếu sau nhu cầu, kể cả sau trang đầu, không bị mất. Thẻ số liệu tồn tiếp tục dùng tổng danh mục của server; tổng số dòng theo bộ lọc được tính từ tập đã ghép. Không thêm RPC/migration, không tạo kế hoạch/SX/mua hàng/xuất kho từ thao tác xem.
- Bằng chứng: **227/227 full tests đạt** qua Node/loader (output/checks/replenishment-full-tests.log, ignored); **7/7 tests liên quan chạy lại sau sửa cuối** gồm 5 ca helper và 2 ca PostgreSQL order-requirements. Kiểm tra đơn đã duyệt khi thiếu tỷ lệ vẫn chưa có plan, sau khai báo đúng ngày hiện nhu cầu đầy đủ; tồn đến ngày khác ngày giao; null/tối thiểu0; giữ nguyên đơn/kế hoạch/SX/tồn/snapshot/audit; server chặn quyền bị thu hồi. Ca helper thêm tính decimal 0.1+0.2, dùng tồn kho hiện tại thay toàn hệ thống, issue/lỗi/đơn rỗng và 104 dòng lọc/phân trang sau ghép.
- Typecheck, lint, build cuối và git diff --check đạt. Browser node scripts/design-check.mjs --inventory đạt 5 routes × 5 kích thước 320–1440, giữ nhập/xuất/kiểm kê/Excel/điều chỉnh cũ, thêm nguồn đơn/kế hoạch, ngày, null/quy đổi, partial/lỗi/retry/empty, 104 dòng/search/phân trang, thiếu quyền và không phát sinh business write; full report ignored output/inventory-design/full-report.json. Build/browser cần worker ngoài sandbox Windows; đây là fixture và PGlite, chưa phải UAT Supabase Auth/Storage/Realtime/dữ liệu thật.
- Đã push frontend eeee01e lên chifaa-next-dev theo quyền cập nhật frontend owner đã cấp và được ghi trong bàn giao. GitHub commit status xác nhận Vercel success / Deployment has completed; deployment https://vercel.com/thanhan10981s-projects/chifaa-combine-web/EUw6HZXUzbEUTWgp6ZgafnRKC9vd; bằng chứng ignored output/checks/replenishment-deploy.json. Browser --replenishment sau build cuối cũng đạt, đã xem ảnh đầu trang/bảng ở390/1440 (output/inventory-design/replenishment-*.png, ignored). Không áp SQL cloud, không sửa workbook gốc hoặc dữ liệu thật.
- Còn lại: chưa UAT được đơn/tồn thật trong phiên đăng nhập; owner tải lại trang, chọn đúng ngày giao, kiểm kê/cài tối thiểu cho các mã thiếu nguồn. Phạm vi hiện tại chỉ tính mua khi nhu cầu và tồn cùng ĐVT chuẩn; RPC nhu cầu có thể trả ĐVT công thức khác ĐVT kho, trường hợp đó được đánh dấu chưa khớp đơn vị và chưa đề xuất số mua, chưa tự nối thêm API quy đổi có ngày hiệu lực. Không tuyên bố đã hoàn tất toàn bộ KH-01.

## 2026-11-25 — Nhu cầu nguyên liệu từ đơn đã duyệt chưa vào kế hoạch (KH-01/KH-10/KH-12)

- Ảnh owner đang ở `/app/requirements`, căn cứ **Kế hoạch dự kiến**. Đối chiếu code: `production_material_workspace` chỉ lấy kế hoạch thủ công/đã duyệt phân đúng kho; đơn được duyệt trong lúc thiếu công thức/tỷ lệ theo084 có thể ở `approved`, `plan_id=null`. Sửa tỷ lệ về sau không tự đưa đơn ấy vào kế hoạch. Đây là lệch nguồn hiển thị có thể tái hiện; chưa đọc trạng thái các đơn thật trên cloud để kết luận từng đơn trong ảnh.
- Thêm nguồn mặc định **Đơn khách đã duyệt** khi có đủ quyền orders/requirements/inventory:view; dùng RPC hiện có `order_material_demand` theo **ngày giao**, gồm approved/scheduled/fulfilled, loại đơn/dòng hủy và submitted. Kế hoạch đã lưu và sản xuất thực tế vẫn là hai lựa chọn riêng; không cộng nhu cầu đơn vào kế hoạch, không tự lập kế hoạch hoặc ghi sản xuất/xuất kho. Không cần migration/SQL mới;089 đã có RPC này.
- Hiển thị tổng vật tư, nguồn món đóng góp, thiếu so với tồn, tồn tối thiểu và các món chưa tính đủ. RPC cộng tồn từ **toàn bộ kho**, giao diện ghi rõ phạm vi này và không phụ thuộc kho nguyên liệu đã được tạo/phân hay chưa. Tồn/thiếu chưa biết giữ null và hiện “Chưa rõ”; tối thiểu chưa khai báo hiện “Chưa cài”. Có trạng thái tải/lỗi/thử lại, tách cache theo ngày và hủy request cũ; không biến lỗi API thành số0. Đơn chờ duyệt có hướng dẫn duyệt trước.
- Bằng chứng: **222/222 full tests đạt** qua Node/loader (`output/checks/requirements-orders-full-tests.log`, ignored), gồm **2/2 tests `order-requirements.test.ts`** trên PostgreSQL local: đơn duyệt trước khi có tỷ lệ vẫn chưa có plan, sau lưu tỷ lệ tính đủ BOM; lọc ngày giao thay vì ngày tạo; loại submitted/dòng hủy; đọc lại không nhân đôi; giữ nguyên đơn/kế hoạch/sản xuất/phiếu kho/snapshot/audit và quyền được kiểm lại trên server. Typecheck, lint, build và `git diff --check` đạt. Browser `npm run test:production` đạt6 routes ×5 chiều rộng320–1440px, không overflow/JS errors, kiểm tra nguồn đơn riêng với kế hoạch/thực tế, đổi ngày, thiếu kho, empty, partial issue/null/search, lỗi/retry và thiếu quyền; giữ các luồng phiếu cũ. Report/ảnh synthetic ignored `output/production-design/report.json`; đã xem ảnh requirements1440/390 và partial1440. Build/browser dùng worker local ngoài sandbox Windows; không phải UAT Supabase Auth/Storage/Realtime. Phát hành được ghi bổ sung sau khi hoàn tất.
- Đã push frontend `821ccd2` lên `chifaa-next-dev` theo quyền owner đã cấp trong phiên. GitHub status xác nhận Vercel `success` / `Deployment has completed`, deployment `https://vercel.com/thanhan10981s-projects/chifaa-combine-web/2QedFDcVHHmvLtVu33U8eEULG7EE`; bằng chứng ignored `output/checks/requirements-orders-deploy.json`. Owner tải lại trang để nhận nguồn mặc định mới. Không áp SQL cloud, không tạo/sửa đơn thật hoặc lịch sử đã chốt; chưa có phiên đăng nhập để UAT đơn thật. SQL điền liên hệ điểm bán085 ở checkpoint trước vẫn chờ owner xác nhận thực thi; độc lập với lần sửa này.

## 2026-11-25 — Tự điền liên hệ khi mở link riêng của điểm bán (KH-10/KH-12)

- Owner làm rõ: tạo link cho điểm bán nào thì mở link đó phải có sẵn tên, điện thoại và địa chỉ của đúng điểm bán ấy. Không yêu cầu điền chung một điểm bán cho mọi khách. Đã có frontend `store_contact`/prefill lần đầu theo token và SQL085; không có migration sau085 ghi đè linked catalog. Ngày24/11 handoff ghi085 chưa áp cloud; ảnh hiện chiết khấu nhưng ba ô trống phù hợp RPC070 chưa trả contact, chưa đủ để kết luận chắc chắn database thật thiếu085.
- Kiểm tra chỉ đọc trang public đang triển khai: HTTP200,18 scripts tải được, bundle có `public_order_catalog_linked` và `store_contact` (`output/checks/public-store-prefill-live.json`, ignored). Không có URL/token điểm bán cụ thể để đọc response thật; owner xác nhận yêu cầu chung thay vì gửi link. Không truy cập bảng liên hệ hoặc ghi đơn cloud, không đưa token/liên hệ thật vào Git.
- Chuẩn bị ignored `output/CHIFAA_PREFILL_STORE_CONTACT.sql`: owner/base guard, transaction, chỉ cài phần085 khi hàm chưa có `store_contact`, báo `store_contact_ready` sau commit. File dùng chính định nghĩa migration085 đang có, không tạo schema/RPC mới, dữ liệu điểm bán/đơn/giá/snapshot giữ nguyên. Lấy thông tin từ `stores` qua store_id của link hợp lệ; link cũ và mới cùng dùng được, không cần tạo lại link. `stores.contact` là nguồn điện thoại; danh mục chưa lưu trường nào thì không tự bịa giá trị trường đó.
- Bằng chứng: **12/12 tests `public-portal.test.ts` đạt**, thêm ca DB qua090 thiếu085 tái hiện không contact rồi cài085; hai link chỉ trả đúng liên hệ riêng, giữ giá/chiết khấu, chặn link sai/thu hồi/điểm ngừng hoạt động, anon vẫn không đọc được bảng, áp/replay không ghi dữ liệu/audit. Kiểm tra chính file owner SQL đã sinh trên PGlite đạt cài thiếu085/replay/guard non-owner (`output/checks/test-store-contact-prefill-package.ts`, ignored). Browser `node scripts/design-check.mjs --public-portal --public-shop-only` đạt6 chiều rộng320–1920px, thêm refetch30s sau sửa đủ ba ô vẫn giữ sửa đổi và payload; report ignored `output/public-portal-design/report.json`. Typecheck/lint/build và `git diff --check` đạt. Chỉ thêm kiểm thử, không đổi runtime; không chạy lại full219 của checkpoint trước, không cần phát hành frontend mới.
- Còn lại: owner chạy file SQL trên đúng dự án rồi kiểm tra `store_contact_ready=true` và mở lại link điểm bán để UAT ba ô với dữ liệu danh mục. Agent chưa áp SQL cloud, chưa xác nhận contact thật đã được trả/điền. Không chạy lại bootstrap hoặc087–090 cho phần này.

## 2026-11-25 — Thứ tự món trong tổng hợp đơn theo ảnh mẫu (KH-01/KH-10/KH-12)

- Theo yêu cầu mới nhất, ma trận tổng hợp khách đặt hàng dùng thứ tự SKU: `CN-XXPM`, `CN-XXMY`, `CN-TERI`, `CN-GPM`, `CN-BV`, `CN-CNM`, `CC`, `CCC`, `CN-MY`, `CC-NC`, `CCC-NC`. Đối chiếu tên/mã với danh mục nguồn riêng và REQ-CAT-03. Đây là thứ tự trình bày theo ảnh, không phải suy lại quy cách hoặc số lượng đơn.
- Thêm helper `sortOrderSummaryProducts` dùng chung khi nhận summary và tạo workbook; clone mảng để giữ cache, xếp món ngoài danh sách xuống cuối theo thứ tự server. Màn hình và in dùng chung bảng đã sắp; Excel cũng sắp độc lập để caller truyền dữ liệu gốc vẫn đúng. Không tự thêm món chưa có đơn, thay vị trí/tính lại dòng tổng, đổi thứ tự điểm bán hoặc thay thứ tự món ở phân hệ khác. Không cần SQL/migration.
- Bằng chứng: **219/219 full tests đạt** qua Node/loader (log ignored `output/checks/order-summary-menu-full-tests.log`), gồm 4 tests `order-summary.test.ts`: đầu vào11SKU đảo thứ tự, tên thay đổi vẫn theo mã, món mới không bị bỏ, không mutate dữ liệu và giữ chính xác ô số lượng theo điểm bán/tổng trong workbook. Typecheck, lint, build và `git diff --check` đạt. Browser `npm run test:orders` đạt với ma trận11SKU đảo ×12 điểm bán: thứ tự/STT/từng ô/tổng giữ đúng, print trùng screen, bố cục320/390/1280px không tràn viewport, luồng giao/nhận trả cũ vẫn chạy. Đã sửa selectors fixture cũ theo aria-label hiện tại, không đổi workflow runtime. Report/ảnh synthetic ignored `output/design-parity/report.json`, `order-summary-desktop.png`, `order-summary-mobile.png`; đã xem hai ảnh. Build/browser tạo worker ngoài sandbox Windows; chưa là UAT dữ liệu thật.
- Đã push `c302c3b` lên `chifaa-next-dev` theo quyền cập nhật frontend owner đã cấp trong phiên. GitHub commit status xác nhận Vercel `success` / `Deployment has completed`, deployment `https://vercel.com/thanhan10981s-projects/chifaa-combine-web/2jLjbkspFHo8mGcsaUafZokMqHoW`; bằng chứng ignored `output/checks/order-summary-sort-deploy.json`. Chưa có phiên đăng nhập để UAT bảng với dữ liệu thật; owner tải lại trang để nhận frontend mới. Không áp SQL cloud hoặc chạy gói sửa dữ liệu checkpoint trước; chưa xác nhận hai liên kết tỷ lệ thật đã được owner lưu. Không sửa workbook gốc, số lượng đơn, BOM hoặc snapshot.

## 2026-11-25 — Kiểm chứng tỷ lệ bán dùng tiếp cho ngày sau (KH-01/KH-10/KH-11/KH-12)

- Làm rõ câu hỏi owner về JSON/ngày mai: JSON là đầu vào khai báo hai liên kết trong SQL; `evidence` chỉ lưu căn cứ/audit, không tham gia tính định lượng. `effective_from=25/11/2026` là ngày bắt đầu; `planning_needs` chọn liên kết hiệu lực gần nhất với điều kiện `<= ngày giao`, không có ngày hết hạn vào cuối25/11. Các ngày sau tiếp tục dùng liên kết này đến khi có liên kết mới hiệu lực.
- Bổ sung hồi quy PGlite từ chính gói sửa dữ liệu: hai tỷ lệ độc lập dùng được tại26/11,01/12/2026 và25/11/2027; sửa nguyên liệu qua `save_recipe_revision`, công bố qua `publish_recipe_at` từ26/11 vẫn giữ tỷ lệ bán và tính đúng BOM mới. Báo cáo25/11, phiên bản cũ, tồn kho/sản xuất/snapshot đã chốt giữ nguyên. Quy cách bán/số lát mỗi cây thay đổi thực tế phải khai báo tỷ lệ mới đúng ngày trong Danh mục món bán; không tự suy từ thay đổi sản lượng mẻ.
- Kiểm tra: **4/4 tests** trong `recipe-sale-link-correction.test.ts` đạt; log ignored `output/checks/sale-links-future-dates-tests.log`. Typecheck, lint, build và `git diff --check` đạt; build tạo worker ngoài sandbox Windows. Full suite217 ở checkpoint trước chưa chạy lại vì lượt này chỉ thêm hồi quy và chú thích SQL, không đổi runtime/schema hay thuật toán. Đã sinh lại file SQL với chú thích ngày bắt đầu/evidence; chưa áp cloud, không có kết quả owner chạy file để xác nhận hai liên kết thật.

## 2026-11-25 — Chuẩn bị sửa liên kết bán theo tỷ lệ và ngày đã xác nhận (KH-01/KH-10/KH-11/KH-12)

- Owner đã xác nhận bằng lời: hai công thức có quy cách riêng, mỗi mẻ tương ứng một cây/phần; tỷ lệ cụ thể lưu ở config riêng ignored `output/checks/confirmed-recipe-sale-links.json`; ngày giao đang xem là **25/11/2026**. Thay thế trạng thái “chưa xác nhận” của checkpoint trước. Frontend trước chỉ khôi phục thao tác liên kết; chưa có bằng chứng hai liên kết thật đã được lưu. Không kết luận công thức sai định lượng từ cảnh báo thiếu tỷ lệ.
- Thêm builder/script maintenance `recipe-sale-link-correction.ts` / `prepare-recipe-sale-link-correction.ts`, nhận config riêng và ngày hiệu lực bắt buộc, không chứa mã/tỷ lệ kinh doanh trong source hoặc test. Đã sinh ignored `output/CHIFAA_FIX_CONFIRMED_RECIPE_SALE_LINKS.sql` cho đúng hai món/ngày đã xác nhận, cùng `CHIFAA_RECIPE_SALE_LINK_DIAGNOSIS.sql` chỉ đọc. Đây là sửa dữ liệu qua SQL Editor owner, không phải migration hay thay đổi frontend.
- Gói khóa giao dịch công thức/điều khoản, kiểm tra kỳ mở, mã/đơn vị/sản lượng published đúng ngày, không tự giả actor Auth. Thêm liên kết có ngày mới khi thiếu; đã đúng thì no-op; liên kết công thức khác hoặc tỷ lệ khác ngay cùng ngày thì dừng toàn bộ để đối chiếu. Lưu bằng chứng vào provenance/audit với phương thức owner SQL Editor và SQL session user; cập nhật version món bán qua trigger như RPC commercial. Không ghi lại BOM, quy đổi vật tư, đơn hàng, kho hoặc snapshot sản xuất.
- Bằng chứng: **217/217 tests đầy đủ đạt** (`node --import ../output/checks/ts-loader.mjs --test --test-isolation=none tests/*.test.ts`, log ignored `output/checks/confirmed-sale-links-full-tests.log`); 3/3 hồi quy PGlite cũng chạy riêng sau khi hoàn thiện version/provenance. Kiểm chứng nhu cầu **1 đơn vị bán = 1 mẻ BOM đầy đủ**, hai tỷ lệ độc lập, kỳ trước vẫn thiếu tỷ lệ, snapshot sản xuất đã chốt/kho/BOM giữ nguyên, product version tăng đúng một lần, provenance được lưu, replay không thêm link/audit/provenance/version và lỗi một món rollback cả hai. Typecheck, lint, build và `git diff --check` đạt; build chạy ngoài sandbox để tạo worker local. Không đổi component/runtime hay cần migration/frontend release; chưa có Auth/Storage/Realtime hoặc dữ liệu thật UAT.
- Còn lại: agent chưa chạy SQL cloud và không có phiên quản trị được kết nối. Owner cần chạy file sửa dữ liệu trên đúng dự án, kiểm tra hai hàng kết quả `output_per_sale`/ngày và `one_sale_demand`, tải lại báo cáo ngày 25/11/2026. Chưa đánh dấu sự cố live đã hết; không cần chạy lại bootstrap hoặc gói schema087–090 cho cảnh báo này. Nếu guard phát hiện dữ liệu khác xác nhận, dùng query chẩn đoán để đối chiếu trước khi sửa tiếp.

## 2026-11-25 — Khôi phục khai báo tỷ lệ món bán với công thức (KH-01/KH-10/KH-11/KH-12)

- Cảnh báo trong ảnh là `PRODUCT_RECIPE_RATIO_REQUIRED`: công thức đã published nhưng đơn vị đầu ra khác đơn vị bán và chưa có tỷ lệ đúng ngày. RPC catalog công khai chỉ đọc xác nhận CC-NC và CCC-NC đang bán theo `Cây` tại 25/11/2026; bằng chứng riêng ở ignored `output/checks/sale-recipe-units.json`. Sản lượng 14/16 lát mỗi mẻ chưa đủ để tự xác nhận số lát của một cây; đã hỏi owner, chưa nhận xác nhận nên không ghi tỷ lệ thật.
- Phát hiện lỗi UI: `CommercialWorkspace` vẫn có history/editor/RPC cho recipe link nhưng dòng sản phẩm chỉ render nút Giá bán. `commercial-check.mjs` cũ vẫn ghi trong report đã kiểm tra shortcut trong khi nhánh products kiểm tra liên kết rỗng. Khôi phục **Liên kết công thức** theo quyền recipes:view và thêm phiên bản theo create/approve có sẵn.
- Form hiện sản lượng/đơn vị đầu ra từng bản published, nhãn số đầu ra cho 1 đơn vị bán và preview rõ hướng quy đổi. Tỷ lệ mới để trống, đổi phiên bản xóa số cũ; danh sách phiên bản lọc theo ngày hiệu lực đang nhập, validation đối chiếu trực tiếp phiên bản/ngày/số dương. Sau lưu invalidation gồm nhu cầu và xem trước kế hoạch. Không sửa RPC, không cần SQL mới, không đổi định lượng/BOM/đơn vị bán hay tự công bố dữ liệu thật.
- Bằng chứng: **214/214 tests đạt** qua Node/loader ở ignored `output/checks/sale-recipe-link-full-tests.log`, gồm hồi quy PostgreSQL 16/14 lát synthetic: thiếu tỷ lệ bị chặn, lưu liên kết qua RPC thì 2 cây ra đúng 2 mẻ vật tư, replay cùng khóa, quyền khách bị chặn, ngày trước tỷ lệ còn thiếu và kho/BOM giữ nguyên. Browser `npm run test:commercial` đạt 4 danh mục × 5 chiều rộng 320/390/768/1024/1440; thực sự mở shortcut, nhập và xem preview, readonly không có nút lưu, payload giữ đúng món/phiên bản/ngày/ratio và retry không đổi. Đã xem ảnh 390/1440 ở ignored `output/commercial-design/recipe-sale-conversion-*.png`; không lỗi JS/overflow. Typecheck, lint, build cuối sau khi hoàn thiện nhãn truy cập cho select và `git diff --check` đạt. Build/browser chạy ngoài sandbox để tạo worker local; không kết nối cloud trong fixture.
- Phạm vi phát hành tiếp tục luồng frontend đã được owner cho phép push/cập nhật ở checkpoint trước. Đã push `5da32e9` lên `chifaa-next-dev`; GitHub commit status xác nhận Vercel `success` / `Deployment has completed`, deployment `https://vercel.com/thanhan10981s-projects/chifaa-combine-web/7FWhWvwxyDkQPA15sfnNT1uwXavE`. Bằng chứng ignored `output/checks/sale-recipe-link-deploy.json`. Không có phiên đăng nhập được kết nối để UAT/lưu liên kết thật; owner cần xác nhận quy cách và lưu tỷ lệ trong UI rồi kiểm tra nhu cầu đúng ngày. Không coi Vercel success hoặc fixture là bằng chứng hai món đã hết cảnh báo trên dữ liệu thật.

## 2026-11-25 — SQL công thức đã sẵn sàng, phát hành frontend (KH-01/KH-10/KH-11/KH-12)

- Owner gửi kết quả SQL Editor của gói 087–090: `recipe_publication_ready=true`, `formula_units_ready=true`. Đây là xác nhận các hàm được kiểm tra đã tồn tại trên dự án; chưa phải bằng chứng công bố công thức thật thành công. Agent không tự áp lại SQL cloud.
- Owner cho phép rõ bằng lời: “Cho phép push và cập nhật frontend” lên `chifaa-next-dev`. Đã push thành công từ `d381aed` tới `041d416`, gồm hai commit runtime `3587eab`/`1dd7bba` cùng gói cập nhật và hồi quy đã có 213/213 tests, typecheck/lint/build đạt ở checkpoint trước; lượt này chưa đổi component hoặc nghiệp vụ. Đối chiếu remote bằng `git ls-remote` trước push; không thay nhánh `main`.
- Kiểm tra GET chỉ đọc `/app/recipes` trước phát hành trả 200, 10 script, chưa thấy `publish_recipe_at` hoặc cột “Quy đổi công thức” trong các script trang trả về. Báo cáo ignored `output/recipe-release-live/report.json`; không có session đăng nhập và không ghi dữ liệu nghiệp vụ. Cần kiểm tra lại sau push trước khi xác nhận Vercel đã cập nhật.
- GitHub commit status của `041d416` trả HTTP 200, `state=success`, context `Vercel`, mô tả `Deployment has completed`, trỏ deployment `https://vercel.com/thanhan10981s-projects/chifaa-combine-web/4gawaQBTAj2vhrApyJtS52n69aUL`. GET domain chính trả 200. Báo cáo ignored `output/recipe-release-live/report.json`; tất cả kiểm tra này chỉ đọc, không có cookie/token đăng nhập hoặc ghi đơn/công thức.
- Giới hạn xác minh: `cua.getState()` không có app/browser kết nối; request HTTP không đăng nhập chỉ nhận shell/luồng xác thực, không tải chunk của màn công thức. Vì vậy chưa xác minh được request `publish_recipe_at` trong phiên thật, công bố ĐŨA hoặc nhu cầu đơn thật; không coi dấu `success` của Vercel là bằng chứng UAT hoặc alias đã chạy đúng toàn bộ nghiệp vụ. Probe tên chunk build local trả 404 do chưa đối chiếu build/env của Vercel, không dùng kết quả đó để kết luận deployment lỗi.
- Còn lại: owner tải lại trang (Ctrl+F5), chọn ngày công bố từ 25/11/2026 và “Kiểm tra & công bố”; xác nhận published và nhu cầu ngày tương ứng. Nếu chưa thấy UI mới, kiểm tra alias/production deployment trong Vercel. Không cần chạy lại gói SQL, không tự công bố toàn bộ bản nháp hoặc tạo đơn thử.

## 2026-11-25 — Rà soát lỗi quy đổi còn chạy bản cũ và gói phát hành công thức (KH-01/KH-10/KH-11/KH-12)

- Ảnh vẫn gọi `publish_recipe`, cột “Quy đổi kho”, kiểm tra ngày 17/11 trong khi quy đổi có hiệu lực 25/11. Code hiện tại gọi `publish_recipe_at` và cột “Quy đổi công thức”. `git status --short --branch` đầu lượt xác nhận `chifaa-next-dev` ahead remote tracking 2 commit: `3587eab` (089) và `1dd7bba` (090). Đây là bằng chứng local/ảnh; chưa truy vấn trạng thái database hoặc phiên bản Vercel live nên không kết luận cloud đã cài đủ 090.
- Không tạo thêm quy đổi hoặc nới chặn nghiệp vụ. Thêm hồi quy PostgreSQL cho vật tư có snapshot kho cũ khác đơn vị hiện tại: công bố cũ báo đúng hướng cái→túi/ngày cũ; công bố ngày mới dùng bì→cái100, giá120/mỗi cái từ giá12000/bì synthetic; giữ nguyên các bản xác minh và dòng nguồn. Các tỷ lệ chỉ là fixture, không seed dữ liệu thật.
- Thêm builder/script `db:recipe-publication-update`, SQL chẩn đoán và hướng dẫn trong `docs/standalone/RECIPE_CATALOG.md`. Sinh `output/CHIFAA_RECIPE_PUBLICATION_087_090.sql` cùng `output/CHIFAA_RECIPE_PUBLICATION_CHECK.sql`; gói yêu cầu nền086, tự bỏ qua087–090 đã có, kiểm tra chuỗi/companion/thân hàm cần thiết, chạy một transaction và không tự công bố bản nháp. SQL Editor không đăng ký lịch sử migrations CLI.
- Bằng chứng: **213/213 tests đầy đủ đạt**, gồm 17 ca tập trung; nâng cấp từ 086/087/088/089/090 rồi replay không đổi định nghĩa/ACL/dữ liệu; lỗi runtime trong 090 rollback toàn bộ 087–089; thiếu 086/cài dở bị từ chối. Lệnh kiểm tra: `node --import ../output/checks/ts-loader.mjs --test --test-isolation=none tests/*.test.ts` từ `web/`; log ignored `output/checks/recipe-release-full-tests.log`. `npm run typecheck`, `npm run lint`, `npm run build` và `git diff --check` đạt; build trong sandbox bị `spawn EPERM`, chạy lại ngoài sandbox được phép và đạt. Chưa chạy lại fixture UI vì không đổi component giao diện; bằng chứng UI 090 ở checkpoint trước, chưa là UAT live.
- Còn lại: chưa áp SQL cloud, chưa push/deploy frontend hoặc công bố công thức thật. Cần quyền theo `AGENTS.md`; áp gói SQL trước, phát hành frontend tương thích sau, xác minh request `publish_recipe_at` truyền ngày chọn và UAT nhu cầu đúng ngày. Chỉ chạy 090 với giao diện cũ không đổi được request cũ. Không sửa hai workbook hoặc snapshot/chứng từ đã chốt.

# 2026-11-24 — Dùng công thức cùng mã khi tính nhu cầu đơn hàng (KH-01/KH-10/KH-12)
- Điều tra tiếp cảnh báo ở bảng tổng hợp: `commercial_catalog` (migration 069) có thể hiển thị và tính giá vốn bằng công thức sản phẩm đã công bố cùng mã, trong khi `planning_needs` chỉ đọc `product_recipe_links`; hai màn vì vậy đưa ra kết quả không nhất quán dù công thức nhìn thấy trong danh mục/công thức.
- Migration 086 làm nhu cầu đơn dùng liên kết đã lưu nếu có; nếu không, dùng phiên bản công thức sản phẩm đã công bố, hiệu lực đúng ngày và trùng mã. Chỉ mặc định hệ số 1 khi mã đơn vị đầu ra công thức trùng đơn vị bán; khác đơn vị phải có `productQuantity` nguồn hợp lệ hoặc tỷ lệ đã lưu. Công thức chỉ đọc, không ghi liên kết mới hay thay đổi snapshot.
- Cảnh báo phân biệt “không tìm thấy công thức đã công bố” với “đã tìm thấy công thức nhưng thiếu tỷ lệ”; bảng Excel dùng cùng nội dung dễ hiểu.
- Bằng chứng: kiểm thử tích hợp công thức cùng mã/cùng đơn vị, trường hợp khác đơn vị thiếu tỷ lệ và trường hợp có tỷ lệ nguồn đạt; toàn bộ tests 189/189, typecheck, lint và production build đạt. PGlite đã nạp migration 086 từ thư mục migrations.
- Còn lại: cần phát hành migration 086 lên môi trường ứng dụng trước khi nhu cầu cloud cập nhật; chưa xác minh được bản ghi thật cho các mã trong ảnh. Nếu công thức đầu ra khác đơn vị bán, cần tỷ lệ thực đã xác minh.

# 2026-11-24 — Chỉ rõ món thiếu công thức/quy đổi trong nhu cầu đơn hàng (KH-01/KH-10/KH-12)
- Điều tra cảnh báo `PUBLISHED_PRODUCT_RECIPE_REQUIRED`: `order_material_demand` đưa các đơn `approved` chưa có kế hoạch vào `planning_needs`; nhu cầu chỉ tính được khi có liên kết công thức đã công bố và tỷ lệ món bán hiệu lực đúng ngày giao. Migration 084 cho phép duyệt khi thiếu dữ liệu nhưng không tạo công thức/quy đổi.
- Cảnh báo ở bảng tổng hợp nay đổi sang hướng dẫn tiếng Việt và tìm tên/mã món từ dữ liệu ma trận; yêu cầu liên kết công thức và tỷ lệ ở Danh mục món bán rồi tải lại. Không dùng BOM mới hơn hoặc giả định hệ số để viết ngược nhu cầu cho chứng từ cũ.
- Bằng chứng: test nội dung cảnh báo theo `product_id` đạt; `npm test` 187/187, typecheck, lint và production build đạt. `npm run test:orders` còn dừng ở fixture cũ không hiện nút “Chi tiết món đơn …”, trước khi mở bảng tổng hợp; chưa kiểm thử luồng giao diện đó.
- Còn lại: phải gắn công thức và tỷ lệ đã xác minh cho các món bị báo lỗi thì hệ thống mới bung được nhu cầu vật tư. Chưa có dữ liệu/quyền Supabase để xác định các món và tỷ lệ thực tế; không tự tạo liên kết hoặc áp SQL cloud.

# 2026-11-24 — Điền sẵn liên hệ điểm bán trên link đặt hàng (KH-10/KH-12)
- Link đặt hàng hợp lệ nay trả thêm đúng ba trường từ điểm bán được liên kết: tên điểm bán, `contact` ánh xạ vào số điện thoại, và địa chỉ. RPC không công bố danh sách điểm bán hoặc mở quyền đọc bảng `stores`; link thường không nhận dữ liệu điểm bán. Form chỉ điền một lần mỗi link để không ghi đè chỉnh sửa của khách; nội dung đã điền vẫn sửa được và đơn gửi giá trị khách xác nhận.
- Danh mục hiện chỉ có trường `Liên hệ`, chưa có trường điện thoại riêng; do đó nội dung này được đặt sẵn vào ô điện thoại nhưng vẫn để người đặt tự chỉnh nếu dữ liệu danh mục không đúng định dạng/số liên hệ.
- Bằng chứng: `npm test` 186/186 (PGlite kiểm tra response của link có đủ ba trường và link sai không đọc được); typecheck, lint, production build; fixture portal 6 kích thước xác nhận link thường để trống, link điểm bán tự điền, khách sửa tên và payload giữ thay đổi.
- Còn lại: migration `202611240085_prefill_public_order_contact_from_store.sql` chưa áp lên Supabase; cần áp migration trước khi frontend mới được phát hành. Không đọc/ghi dữ liệu cloud hoặc deploy production.

# 2026-11-24 — Duyệt đơn khi thiếu thiết lập sản xuất và chỉ nhận số lượng nguyên (KH-01/KH-10/KH-12)
- Ảnh lỗi cho thấy `review_order` gọi tự lập kế hoạch sản xuất đồng bộ; thiếu công thức/quy đổi của một món làm rollback cả thao tác duyệt. Migration `202611240084_allow_order_review_without_production_setup.sql` cho phép giao dịch duyệt thành công và giữ trạng thái `approved` khi không thể lập kế hoạch do thiếu công thức/quy đổi hoặc BOM topping. Khi thiết lập đầy đủ, luồng tự lập kế hoạch và trạng thái `scheduled` tiếp tục như cũ. Không tạo kế hoạch một phần, tồn kho hay chứng từ tài chính.
- Form thêm/sửa món chỉ nhận số nguyên dương, làm gọn số `10.000000` từ numeric thành `10`; RPC `revise_submitted_order_item` kiểm tra lại bằng `p_quantity = trunc(p_quantity)`. Lý do, version check, idempotency, audit và các dòng đơn đã chốt vẫn giữ nguyên.
- Bằng chứng: `npm test` đạt 186/186 (gồm guest review thiếu công thức giữ `approved`, không có kế hoạch, và số lượng 1.5 bị DB từ chối không ghi audit); typecheck, lint và production build đạt.
- Còn lại: migration 084 chưa áp lên Supabase. Chạy file migration trên môi trường đang dùng để mở khóa duyệt đơn; khi thiếu công thức/quy đổi, đơn cần được đưa vào kế hoạch sau khi dữ liệu được thiết lập. Agent không tự chạy SQL cloud hoặc phát hành production.

# 2026-11-24 — Thu gọn thẻ món và bộ chọn topping trên cổng đặt hàng (KH-10/KH-12)
- Theo ảnh owner gửi, thu gọn UI thẻ món: bộ số lượng đặt ngay dưới giá, món không có topping không kéo dài theo thẻ bên cạnh. Lưới dựa trên chiều rộng thực của khung thực đơn, từ 1–4 cột, để tên món và topping đủ chỗ đọc khi có cột giỏ hàng.
- Topping dùng tiêu đề ngắn và nhãn `1 phần/món`, bỏ đơn vị lặp khỏi phần nhìn thấy nhưng giữ đầy đủ tên/đơn vị trong nhãn truy cập của checkbox. Số lượng từng topping nằm dưới nhãn khi được chọn; trạng thái phân bổ gọn, không lặp cảnh báo dài trong thẻ. Ảnh món dùng contain để tránh cắt logo/ảnh.
- `npm test` đạt 184/184; typecheck, lint và production build đạt; fixture `node scripts/design-check.mjs --public-portal --public-shop-only` đạt 6 chiều rộng 320/390/768/1024/1440/1920, bao gồm trạng thái chọn topping, phân bổ đủ/thiếu, giỏ hàng, payload và retry. Đã xem ảnh 390/1440 ở `output/public-portal-design/public-portal-selected-*.png`.
- Đã push `556a3d9`; browser smoke test trực tiếp trang Vercel với catalog Supabase hiện tại xác nhận số lượng món nằm trước bộ chọn topping, chọn thiếu khóa gửi/chọn đủ mở gửi, không có lỗi JavaScript và màn 390 px không tràn ngang. Bằng chứng ở `output/public-portal-compact-live/report.json` và ảnh 1440/390 px; không gửi đơn thật. Cập nhật chỉ thuộc frontend/fixture, giữ kiểm tra topping bắt buộc ở máy chủ.

# 2026-11-24 — Xác nhận API topping cloud sẵn sàng phát hành frontend (KH-01/KH-10/KH-11/KH-12)
- Owner đã chạy gói SQL 081–083 qua Supabase SQL Editor và gửi kết quả `topping_catalog`. Đối chiếu lại bằng public key và các RPC chỉ đọc: API v2 trả `schema_version=1`, thực đơn 10 món, có 3 món cấu hình topping là CC, CCC và CCC-NC; mỗi món có STO/Sốt Tương ớt và STC/Sốt Tương Cà, `required=true`, `unavailable_count=0`.
- `node scripts/check-public-toppings.mjs --expect=CCC-NC` đạt trên Supabase đang dùng. Không gửi đơn thử, sửa dữ liệu kinh doanh hoặc dùng quyền quản trị từ agent. Bản code `084135f` đã có 184/184 tests, typecheck/lint/build và fixture trình duyệt đạt ở checkpoint trước; lượt này chỉ cập nhật bằng chứng phát hành.
- Đã push bản sửa `084135f` và checkpoint `b5879df` lên `chifaa-next-dev`; Vercel đã phục vụ bundle gọi API v2. Browser smoke test trực tiếp `/portal` với dữ liệu Supabase thật xác nhận CCC-NC hiện hai checkbox STO/STC; số lượng 2 thiếu/thiếu một phần topping khóa gửi, chọn đủ hai phần hoặc chia 1+1 mở gửi; CC-NC không có bộ chọn vì chưa cấu hình. Màn 390 px không tràn ngang, không có lỗi JavaScript. Bằng chứng ở `output/public-toppings-live/report.json` và hai ảnh 1440/390 px; không gửi đơn thật.
- SQL Editor không tự đăng ký lịch sử Supabase CLI migrations; chưa kiểm thử ghi đơn thật trên cloud. Agent không áp SQL cloud hoặc thay đổi dữ liệu kinh doanh.

# 2026-11-24 — Kết nối topping đã lưu với món đặt, bắt buộc chọn topping (KH-01/KH-10/KH-11/KH-12)
- Đối chiếu Supabase thật bằng public key và RPC chỉ đọc: thực đơn có 10 món nhưng `public_order_topping_catalog('2026-11-24')` trả `[]`; API phiên bản mới chưa có (HTTP 404). Trạng thái Vercel Ready không xác nhận migration database đã chạy. Chưa có phiên/quyền quản trị database trong môi trường này để đọc bảng nội bộ hoặc áp SQL cloud.
- Nguyên nhân trong code: màn công thức hiển thị lựa chọn ở bản lưu mới nhất, còn catalog cũ chỉ đọc bản đã công bố/liên kết; một liên kết cũ cũng che cấu hình mới. Ngoài ra, RPC gửi đơn cũ không bung mảng JSON ngoài khi kiểm tra topping và tính cost topping theo cả số món thay vì số phần được phân bổ.
- Migration 083 lấy cấu hình từ bản công thức món đã lưu, có hiệu lực mới nhất trong cùng công thức được liên kết hoặc đúng mã món khi chưa liên kết. Topping khách đặt luôn là đúng phiên bản đã công bố; lưu món bằng tài khoản có quyền duyệt tự công bố riêng cây topping đã tích, không phụ thuộc việc BOM món chính đã công bố. Không tự tạo tỷ lệ quy đổi. Bỏ tích toàn bộ sẽ bỏ cấu hình, không khôi phục lựa chọn từ lịch sử. Cấu hình còn topping chưa sẵn sàng hiện trạng thái không nhận đặt thay vì bị hiểu thành không có topping.
- Theo chỉ dẫn mới nhất của owner, món có cấu hình topping bắt buộc phân bổ đủ một phần topping cho mỗi món trước khi gửi. Frontend và PostgreSQL cùng kiểm tra; tick mặc định phân bổ số phần còn thiếu, có thể chia qua nhiều topping. Đóng đường bỏ qua bằng RPC công khai cũ; replay của đơn đã nhận giữ nguyên snapshot, không cho dùng khóa cũ để thêm topping vào đơn lịch sử. Giá bán không cộng phụ thu topping.
- Frontend dùng `public_order_topping_catalog_v2` với kiểm tra hợp đồng dữ liệu; thiếu migration hoặc lỗi tải phải báo rõ và khóa gửi, tránh tiếp tục coi API rỗng cũ là cấu hình hợp lệ. Topping lỗi thời khi refetch cần khách chọn lại, không âm thầm gỡ lựa chọn. Form công thức phân biệt trạng thái topping đã cập nhật với BOM món còn nháp.
- Bằng chứng local: `npm test` đạt 184/184; db types (102 bảng/97 RPC), typecheck, lint và production build đạt; 21 ca PostgreSQL tập trung đạt; browser fixture `node scripts/design-check.mjs --public-portal --public-shop-only` đạt 6 kích thước màn hình, chọn/thiếu/chia topping, payload, retry giữ khóa, thay đổi cấu hình, lỗi API và API chưa cập nhật.
- Phát hành đã chuẩn bị: `npm run db:toppings-update` tạo `output/CHIFAA_TOPPINGS_081_083.sql`, gói một giao dịch tự bỏ qua 081/082/083 đã có; đã thử trên DB local dừng ở 080, 081, 082 và chạy lại không đổi dữ liệu. `supabase/diagnostics/order_topping_configuration.sql` chỉ đọc để đối chiếu trạng thái liên kết/công thức/topping; `node scripts/check-public-toppings.mjs --date=2026-11-24 --expect=CCC-NC` kiểm tra API live mà không gửi đơn hay công bố công thức. SQL Editor không tự đăng ký lịch sử Supabase CLI migrations.
- Còn lại: người có quyền quản trị cần áp gói SQL vào đúng Supabase trước frontend mới, sau đó lưu lại công thức món nếu lựa chọn cũ còn trỏ topping nháp, rồi chạy kiểm tra live/UAT. Nhánh hiện gắn Vercel tự deploy nên giữ commit frontend ở local, chờ database sẵn sàng mới push để tránh khóa gửi đơn trên DB cũ. Đã yêu cầu owner chạy gói SQL; đang chờ xác nhận. Chưa áp SQL cloud, không tạo đơn thử hoặc công bố dữ liệu thật.

# 2026-11-24 — Hiện topping trên món trước khi nhập số lượng (KH-10/KH-12)
- Sửa nguyên nhân thấy món đã cấu hình topping nhưng trang order không hiện lựa chọn: giao diện trước đó chỉ dựng nhóm topping sau khi số lượng món lớn hơn 0.
- Topping nay hiện ngay trên thẻ món tương ứng. Khi số lượng bằng 0, checkbox bị khóa và hướng dẫn tăng số lượng; sau khi thêm món, checkbox hoạt động và topping được ghi vào đúng dòng món trong giỏ. Giữ nguyên kiểm tra tổng phân bổ không vượt số món và không cộng topping vào giá bán.
- Kiểm tra: `npm run typecheck`, `npm run lint`, `npm run build` và `node scripts/design-check.mjs --public-portal --catalog-only` đạt; fixture kiểm tra ở 320, 390, 768, 1024, 1440 và 1920 px, bao gồm hiển thị ở số lượng 0, mở chọn sau khi tăng số lượng, chọn topping vào giỏ và không tràn ngang. `git diff --check` đạt.
- Giới hạn: fixture dùng dữ liệu và RPC giả lập; chưa phải UAT Supabase. Migration `202611240082_publish_recipe_dependencies_and_toppings.sql` chưa được áp lên Supabase và frontend chưa deploy. Cần phát hành migration 082 cùng frontend trước khi xác nhận topping hiển thị trên trang live.

# 2026-11-24 — Tự công bố công thức món khi lưu, sửa lỗi topping (KH-01/KH-10/KH-11/KH-12)
- Bỏ nút “Công bố phiên bản” khỏi chi tiết công thức món và bỏ cảnh báo buộc phải thiết lập quy đổi trước khi hiển thị topping. Khi tài khoản có quyền `recipes/approve` lưu công thức món, giao diện tự gọi RPC công bố; tài khoản không có quyền vẫn lưu nháp và được báo rằng topping chưa hiện trên cổng.
- Migration `202611240082_publish_recipe_dependencies_and_toppings.sql` duyệt topping đã tích và công thức con theo thứ tự lá lên gốc trong cùng giao dịch công bố. RPC vẫn kiểm tra quyền, định lượng/BOM, chu kỳ và ngày hiệu lực; lỗi giữ toàn bộ các phiên bản ở nháp. Khi có liên kết quy đổi hiệu lực cũ đúng mã món, RPC giữ lại tỷ lệ đó; nếu chưa có thì không tạo quy đổi hoặc nhu cầu vật tư giả.
- Catalog topping ưu tiên công thức đã liên kết hiệu lực. Nếu chưa có liên kết, chỉ món đang công bố, còn sử dụng mới nhận topping từ công thức món đã công bố có mã khớp chính xác. Cổng tiếp tục dùng checkbox theo món và kiểm tra phân bổ khi gửi đơn; topping vẫn tách khỏi giá bán.
- Bằng chứng local: `npm test` 176/176; `npm run typecheck`, `npm run lint`, `npm run build`; `npm run test:recipes` đạt 25 tổ hợp route/kích thước và xác nhận bỏ nút công bố + retry giữ khóa; PGlite xác nhận tự công bố topping/công thức con, catalog khi thiếu quy đổi và rollback khi dữ liệu topping lỗi.
- Giới hạn fixture: `node scripts/design-check.mjs --public-portal` đã qua các kiểm tra topping/checkbox/phân bổ nhưng cả fixture dừng sau đó tại bước admin chờ nút “Xem đơn”. `npm run test:orders` dừng tại bước chờ “Chi tiết món đơn…”, trước các kiểm tra chi tiết. Đây là fixture local, không phải kiểm thử Supabase thật.
- Còn lại: cần áp migration 082 trên Supabase DEV và UAT bằng tài khoản có/không có quyền duyệt. Chưa áp SQL cloud hoặc deploy.

# 2026-11-24 — Gỡ thẻ công bố công thức, tick topping theo món (KH-01/KH-10/KH-11/KH-12)
- Gỡ thẻ cam “Phiên bản mới cần được công bố” khỏi chi tiết công thức; quyền duyệt vẫn có nút gọn “Công bố phiên bản” trong thanh thao tác. Không tự công bố hoặc đoán quy đổi món bán; cổng tiếp tục chỉ nhận món đã công bố và có liên kết hiệu lực.
- Trong cổng đặt hàng, topping cấu hình cho từng món hiện thành checkbox sau khi nhập số lượng món. Tick thêm một phần mặc định, bỏ tick gỡ topping; bộ +/- chỉnh phân bổ, lựa chọn hiện trong giỏ. Giảm số món sẽ giới hạn topping đã phân bổ để không vượt số lượng đặt.
- Bằng chứng: `npm run typecheck` và `npm run lint` đạt; `git diff --check` đạt. `npm test`: 161/162 đạt, `tests/workflows.test.ts` không khởi động do Windows `spawn EPERM` từ esbuild. `npm run build` và fixture `node scripts/design-check.mjs --public-portal` cũng bị chặn bởi `spawn EPERM`; chưa có kiểm tra trình duyệt thực.
- Còn lại: chạy lại test/build/fixture ở môi trường cho phép tiến trình con; UAT topping theo món và quy đổi thực trên Supabase DEV. Không áp migration cloud hoặc deploy.

# 2026-11-24 — Chia topping theo số món, gắn kế hoạch và xuất kho khi giao (KH-01/KH-03/KH-05/KH-10/KH-12)
- Cổng đặt hàng cho phép phân bổ số topping nguyên theo từng loại, tối đa một topping trên mỗi món và có thể bỏ chọn. Ví dụ 10 món có thể chia 5 sốt cà, 5 tương ớt; máy chủ kiểm tra tổng phân bổ không vượt số món. Giữ nguyên giá bán và doanh thu; topping không tự cộng phụ thu.
- Bỏ yêu cầu nhập sản lượng đầu ra trong thao tác công bố công thức. Dùng tỷ lệ món bán đã liên kết; nếu chưa có thì cần thiết lập liên kết/quy đổi trước khi món vào thực đơn công khai, không tự đoán tỷ lệ.
- Nhu cầu topping theo BOM được cộng vào preview/vật tư của kế hoạch đã gắn với đơn và kho nguyên liệu được gán. Khi xác nhận giao, một RPC giao dịch xuất BOM topping từ kho nguyên liệu của kế hoạch, liên kết movement + delivery với các dòng topping; thiếu kho/kế hoạch/tồn thì toàn bộ giao dịch bị rollback. Duyệt đơn vẫn chỉ tạo trạng thái/nhu cầu, không ghi kho hay doanh thu.
- Migration: `202611240078_public_order_topping_allocations.sql`, `202611240079_order_topping_plan_inventory.sql`; cổng đặt hàng, chi tiết duyệt đơn, màn công thức và kiểu database được cập nhật.
- Bằng chứng: `npm run typecheck`, `npm run lint`, `npm run db:types` đạt; `npm test` có 167 test đạt, 3 file test không khởi động được do Windows trả `spawn EPERM` từ esbuild. Các fixture PostgreSQL đã nạp được toàn bộ migrations; chưa có test UAT Supabase. `npm run build` cũng bị `spawn EPERM` khi Next khởi tạo worker. Chưa áp SQL cloud, chưa deploy.
- Còn lại: chạy lại ba test bị chặn và build trong môi trường cho phép tiến trình con; kiểm tra UAT `/portal`, phân bổ topping, kế hoạch/kho và giao hàng trên DEV sau khi phát hành migration. Chưa commit/push.

# 2026-11-24 — Công bố phiên bản công thức có topping cho cổng đặt hàng (KH-10/KH-12)
- Sửa nguyên nhân cấu hình topping đã lưu nhưng không hiện trên `/portal`: trang công thức mặc định chọn phiên bản mới nhất (có thể là bản nháp), còn catalog công khai chỉ đọc phiên bản đã công bố và đã liên kết với món bán. Thêm thao tác công bố/liên kết ngay trên chi tiết công thức món ăn khi bản nháp có topping; chỉ tự tìm món bán trùng mã công thức, yêu cầu người dùng nhập tỷ lệ đầu ra/đơn vị bán đã xác minh, và gọi RPC `publish_recipe` có kiểm tra quyền hiện có. Không tự sửa snapshot đã chốt.
- Số lượng đầu ra topping trên chi tiết giá vốn dùng formatter chung, bỏ phần thập phân dư như `1.000000` → `1`, giữ phần lẻ có ý nghĩa.
- Bằng chứng cục bộ: `npm run typecheck` và `npm run lint` đạt. Chưa kiểm tra dữ liệu RPC trên Supabase, chưa chạy UAT portal, chưa áp SQL cloud hoặc deploy. Sau khi công bố phiên bản và cập nhật món bán, tải lại `/portal` để kiểm tra topping trên đúng món/ngày giao; tỷ lệ đầu ra phải được xác nhận bởi người dùng.

# 2026-11-23 - Verified package ratios derive stock-unit transitions (KH-01/KH-09/KH-10/KH-11)
- Follow-up for the Production `INVALID_RESOLUTION` response: added `npm --prefix web run db:material-stock-update`, which packages migrations 067 and 068 together in one transaction, preflights the required 064-066 foundation, and refuses partial/replayed schemas. This addresses the observed 068-alone failure where 067 was absent; the generated SQL is an operator-run artifact and has not been applied to cloud.
- Material review/catalog forms now explain that `INVALID_RESOLUTION`/`INVALID_FIELDS` means the database schema is behind the deployed form, instead of showing the generic connection/date warning.
- Added PGlite coverage for the 064-066 preflight, atomic 067-068 install/rollback, repeat protection, and inference from an old verified 1 bag = 200 pieces ratio to a new verified 1 bì = 100 pieces ratio with blank explicit stock factor (derived 1 old bag = 2 new bì).
- Validation after the follow-up: `npm run typecheck` and `npm run lint` passed; all four new migration-package PGlite tests passed when run directly. The full suite had one assertion failure in the new test (wrong returned-column alias); corrected and confirmed the targeted suite is now 4/4. A full post-correction suite rerun remains outstanding.
- Remaining deployment step: confirm 064-066 exist on the target project, generate and review `output/CHIFAA_PATCH_MATERIAL_STOCK_UNIT.sql`, then run the bundle on the intended Supabase project. Do not assume the ratio can be inferred when an old verified package ratio is absent; enter the actual measured stock transition in that case.
- Follow-up for SQL Editor run failure: replaced the brittle exact resolver-fragment match with a whitespace/case-tolerant marker; if migration 067 is missing, migration 068 now reports `MATERIAL_STOCK_UNIT_TRANSITION_MIGRATION_REQUIRED`. Full migrations through 068 re-applied successfully on PGlite after this change.

- Migration `202611230068_material_package_transition_inference.sql` derives the old-to-new stock factor from the old verified package ratio and the newly verified package ratio when their inner units are physically compatible. Example: old package = 200 pieces and new package = 200 pieces gives a 1:1 transition. The old ratio is reused; the UI does not ask to re-enter it. Different counts produce the calculated factor. Missing verification and incompatible dimensions are rejected.
- Catalog and verification forms allow the separate stock factor to be omitted when the database can derive it, while retaining manual entry if the historical package proof is unavailable.
- Validation: full migration chain applied in PGlite; the `save_material_table` 200-to-200 package transition saved a 1:1 edge without an explicit stock factor. Typecheck and lint passed. The full test command reported 150 passing tests; `material-verification.test.ts` could not start because the environment denied the esbuild worker (`spawn EPERM`).
- Supabase SQL and frontend have not been applied/deployed.

# 2026-11-23 — Đổi chuẩn tồn kho đồng bộ danh mục và các kho (KH-01/KH-09/KH-10/KH-11)

- Tách rõ tỷ lệ “1 đơn vị chuẩn cũ = N đơn vị chuẩn mới” khỏi quy cách đóng gói và quy đổi công thức. Cả xác minh vật tư lẫn sửa danh mục gửi cùng tỷ lệ vào workflow Admin, có phiên bản/ngày hiệu lực/audit. `materials.usage_unit_id` tiếp tục là chuẩn dùng chung cho danh mục, tồn, phiếu mới và kiểm kê.
- Migration `202611230067_material_stock_unit_transition.sql` lưu cạnh quy đổi đã xác minh vào `material_resolutions`; tồn lịch sử và mức tối thiểu được quy đổi theo các lần đổi liên tiếp. Hỗ trợ quy cách cũ đã xác minh tương thích; chặn khối lượng ↔ thể tích và bao bì ↔ lít nếu không có quy cách đã đối chiếu. Không sửa phiếu kho hoặc snapshot đã chốt.
- Kiểm tra đạt: `npm run db:types` (99 bảng/88 RPC), `npm run typecheck`, `npm run lint`, `npm test` (163/163), `npm run build`, `node scripts/design-check.mjs --materials` (browser fixture, gồm hai form và responsive 320–1920px), `git diff --check`. Fixture không kiểm tra Supabase thật.
- Chưa áp SQL lên Supabase/DEV, chưa deploy frontend hoặc UAT cloud. Cần đối chiếu trạng thái migrations đang chạy trước; cài 067 sau 066 và phát hành frontend tương thích trong một lượt có kiểm soát.

# 2026-11-23 — Sửa đổi đơn vị kho vật tư theo tỷ lệ bao bì đã xác minh (KH-01/KH-09/KH-10/KH-11)

- Sửa lỗi validation chỉ nhận tỷ lệ nối đúng trực tiếp hai đơn vị. Migration `202611230066_material_unit_package_bridge.sql` cho phép nối đơn vị kho cũ/mới qua quy cách vật lý tương thích, ví dụ kg → bì qua 1 bì = 1.000 g; tỷ lệ không có đường nối cùng đại lượng như kg → bì qua lít vẫn bị từ chối. Không đổi các dòng phiếu kho lịch sử; tồn được tính theo đơn vị hiện tại sau khi đã xác minh.
- Biểu mẫu sửa vật tư và xác minh đơn vị nay nêu rõ tỷ lệ cần khai báo ở “Quy cách đóng gói” hoặc “Quy đổi nhập/kho”, kèm đơn vị cũ → mới và ví dụ bì/cái.
- Kiểm tra: `npm run typecheck`, `npm run lint` và `git diff --check` đạt. Chạy PGlite qua Node trực tiếp với đầy đủ migrations đạt ba trường hợp: bì/cái lưu qua `save_material_table`, kg→bì qua gram và từ chối lít→kg; đồng thời xác nhận tồn cũ quy đổi đúng và mức tối thiểu lưu theo đơn vị mới. Bộ `npm test` chạy được 150 test nhưng file `material-verification.test.ts` không khởi tạo do `spawn EPERM` từ esbuild; `npm run build` cũng dừng vì worker `spawn EPERM`. Kiểm thử mới đã thêm vào file nhưng cần chạy lại khi môi trường cho phép tạo worker.
- Chưa áp migration lên Supabase/DEV hoặc deploy. Migration 066 cần theo sau 055/057/064/065; cần đối chiếu trạng thái thật trước khi phát hành và chạy UAT đăng nhập. Các mã KH-01/KH-09/KH-10/KH-11 được xử lý trong luồng này; kiểm kê, phiếu kho đã chốt và snapshot công thức/giá không bị sửa.

# 2026-11-23 — Đổi bảng ngoài trang đơn hàng theo mẫu tổng hợp (KH-04/KH-05/KH-12)

- Trang Duyệt đơn hàng có các cột theo mẫu: mã/trạng thái, điểm bán/số điện thoại, ngày giao, tổng SL, mức chiết khấu, chi tiết món, cấn đơn trước, hủy/lỗ, tổng thanh toán, tiền mặt/chuyển khoản và ghi chú. Số liệu theo đơn lấy từ `order_customer_summary` hiện có, gom theo các ngày giao đang có trên trang.
- Nút Chi tiết món mở hộp thoại đơn hàng để xem món và tiếp tục duyệt/từ chối/giao/hoàn. Không thay đổi nghiệp vụ hoặc snapshot của đơn.
- Kiểm tra đạt: `npm run typecheck`, `npm run lint`, `npm test` (156/156), `npm run build`, `npm run test:orders`; fixture xác nhận các cột/giá trị đơn hàng, luồng xem món-giao-hoàn-bảng tổng hợp và không tràn màn hình 390px. Ảnh fixture ở `output/design-parity/order-list-desktop.png` và `output/design-parity/order-list-mobile.png`. Fixture không xác nhận đăng nhập/Supabase cloud.
- Không cần SQL mới; chưa triển khai frontend và không áp SQL cloud. Sau khi frontend được phát hành, cần kiểm tra lại trên môi trường đã chạy gói 061.

# 2026-11-23 — Gộp cài Ki-ốt còn thiếu với đối soát đơn (KH-04/KH-05)

- Ảnh kiểm tra Supabase cho thấy các bảng/RPC đơn hàng đã có, nhưng `kiosk_return_lots`, `kiosk_action` và `kiosk_report` chưa có. Migration 061 cần nền Ki-ốt 021/022 nên chạy riêng sẽ lỗi.
- Thêm lệnh `npm --prefix web run db:order-kiosk-update` để sinh một SQL transaction gồm 021, 022, 061 tại `output/CHIFAA_PATCH_ORDER_KIOSK.sql`. Preflight yêu cầu schema đơn hàng 056–060 hiện diện, chặn chạy lại/schema dở dang, và không ghi nhận dữ liệu nghiệp vụ mới. SQL Editor không cập nhật lịch sử migration CLI.
- Kiểm chứng PGlite: 11/11 kiểm thử liên quan đạt, gồm cài gói trên DB giả có migrations 056–060 nhưng thiếu Ki-ốt, giữ dữ liệu sẵn có, chặn thiếu nền/chạy lại và rollback toàn bộ khi lỗi. `npm run typecheck` và `npm run lint` đạt.
- Chủ dự án xác nhận đã chạy gói trên Supabase. Ảnh SQL Editor trả về `kiosk_return_lots`, `kiosk_action(text,uuid,bigint,date,jsonb,uuid)` và `kiosk_report(date,date,integer,integer)`, không còn NULL. Vì file là một transaction, nếu chạy trọn gói thì migration 061 cũng đã commit. Chưa có ảnh xác nhận riêng các RPC settlement/bảng credit, chưa UAT giao/hoàn trên ứng dụng. Không chạy lại gói; reconcile migration history trước mọi `db push`.

## 2026-11-22 — Hoàn thiện tổng hợp giá vốn (KH-01/KH-10/KH-11)

- `/app/cost` dùng dữ liệu `recipe_catalog` và `recipe_cost` hiện có để hiển thị cost/mẻ và cost/đơn vị bán cho từng món theo ngày. Giá/đơn vị bán được làm tròn đến đồng; phân trang hoạt động cho toàn bộ danh sách.
- Bảng nêu tình trạng cost theo từng công thức và lý do khi thiếu giá vật tư đã xác minh, thiếu quy đổi, công thức cần đối chiếu, lệch đơn vị công thức con, chưa có phiên bản hiệu lực hoặc thiếu định lượng. Cost nguồn chỉ hiển thị là tham khảo.
- Gỡ danh sách/chọn món và khung chi tiết công thức khỏi bên dưới trang tổng hợp; trang này không gọi RPC tải chi tiết công thức. Không sửa công thức, chứng từ, lịch sử hoặc công thức tính ở database.
- Dữ liệu Mì trộn trong nguồn hiện chỉ có cost tham khảo 7.000, chưa có định lượng BOM được đối chiếu; không suy ra giá cost chính thức. Cần nhập thành phần/số lượng thực tế và xác minh giá/quy đổi vật tư trước khi cost có thể đủ.
- Bằng chứng local: `npm run typecheck`, `npm run lint`, `npm run build`, `git diff --check` đạt. Không chạy test/fixture theo chỉ dẫn phiên này. Không tạo migration, chưa áp SQL cloud, chưa deploy/UAT thật.
- Còn lại: hoàn tất dữ liệu BOM/giá thực tế cho các công thức được đánh dấu thiếu; xác nhận giao diện trên DEV sau khi đồng bộ frontend hiện tại.

## 2026-11-22 — Làm gọn số lượng thành phần trong trình sửa công thức (KH-01/KH-10/KH-11)

- Trình sửa công thức hiển thị định lượng thành phần với tối đa 2 chữ số thập phân; làm tròn nửa lên khi mở giá trị cũ, rời ô hoặc lưu, ví dụ `1.125` thành `1.13`, `100.000000` thành `100`. Nếu cần độ chính xác nhỏ hơn, chọn đơn vị nhỏ hơn.
- Giới hạn ở định lượng thành phần trên giao diện lưu phiên bản mới; sản lượng/mẻ vẫn giữ độ chính xác hiện tại. Phiên bản và snapshot công thức cũ không bị sửa; không đổi schema hay migration. Backend vẫn giữ numeric chính xác để hỗ trợ các luồng chưa qua trình sửa này.
- Xác minh: `npm run typecheck`, `npm run lint` và production build đạt. Không chạy bộ test/fixture trong checkpoint này. Chưa có migration, deploy hoặc UAT cloud.
- Còn lại: xác minh trên giao diện kết nối DEV, đặc biệt thành phần định lượng rất nhỏ trước khi áp dụng rộng.

## 2026-11-22 — Xóa và khôi phục vật tư trong danh mục (KH-01/KH-10/KH-11)

- Thêm nút “Xóa” theo từng vật tư. Xóa là đưa khỏi danh mục đang dùng, không xóa vật lý: mã, giá, công thức, chứng từ kho và audit được giữ. Có mục “Vật tư đã xóa” để khôi phục lại mã đã ẩn. RPC `set_material_archived` kiểm tra quyền, version, idempotency và ghi audit.
- Chặn xóa khi số dư kho khác 0, có lịch sử kho chưa quy đổi được hoặc có chứng từ kho tương lai. Trigger khóa dòng vật tư khi ghi phiếu kho/kiểm kê để không phát sinh tồn mới sau khi đã ẩn. Không thay đổi tồn bằng thao tác xóa.
- File: `web/features/catalog/material-workspace.tsx`, `web/features/catalog/materials.css`, `web/lib/database/generated.ts`, `web/tests/database.test.ts`, `web/scripts/material-table-check.mjs`, migration `supabase/migrations/202611220058_material_archive.sql`.
- Bằng chứng: `npm run typecheck`, `npm run lint`, `npm run build`; bộ kiểm thử đầy đủ đạt 150/150 trước bổ sung kiểm thử khôi phục, sau đó `npm run test:db` đạt 11/11; `node scripts/design-check.mjs --materials` đạt xác nhận/hủy/xóa bị chặn/khôi phục ở fixture responsive; `git diff --check` đạt. Kiểm thử dùng PGlite và dữ liệu fixture, chưa phải cloud/Auth UAT.
- Còn lại: chưa áp migration 058 lên Supabase/DEV, chưa deploy. Cần phát hành migration theo release path và kiểm tra quyền cùng tồn thật trên môi trường đăng nhập.

## 2026-11-22 — Sửa lỗi lưu và quy cách có cấu trúc ở danh mục vật tư (KH-01/KH-09/KH-10/KH-11)

- Sau phản hồi về popup bị khóa, lỗi lưu đã được phân loại: lỗi DB/PostgREST xác định như `55000`, `PGRST202`, quyền/validation sẽ xóa lần gửi bị từ chối và mở lại chỉnh sửa/đóng popup; lỗi mạng chưa rõ kết quả vẫn giữ cùng payload/idempotency để kiểm tra lại, nhưng popup vẫn đóng được sau khi request kết thúc.
- Bỏ ô “Quy cách” nhập tự do khỏi form thêm/sửa. Dùng đơn vị mua, số lượng và đơn vị nhận; hiện preview tỷ lệ. Có thể đối chiếu và lưu tỷ lệ đã xác minh theo phiên bản để quy đổi tồn/công thức. Quy đổi cũ từ `unit_conversions` vẫn hiện và được giữ khi chỉ sửa thông tin khác. Tồn hiện tại vẫn chỉ đọc từ sổ kho/kiểm kê. Migration `202611220057_material_structured_packaging.sql` thêm RPC lưu và trả trường quy cách có cấu trúc; chưa áp lên Supabase/DEV.
- Bằng chứng local: toàn bộ 149/149 test đạt; sau chỉnh sửa cuối, 7/7 test vật tư đạt; typecheck, lint, build, fixture `node scripts/design-check.mjs --materials` (320–1920px, preview g/100 và lỗi `55000` vẫn cho sửa/đóng) và `git diff --check` đạt. Fixture và PGlite chỉ dùng dữ liệu giả, chưa phải cloud/Auth UAT.
- Còn lại: phát hành migration 057 theo release path và kiểm tra tài khoản đăng nhập sau khi được cập nhật database. Chưa commit, push hoặc deploy.

## 2026-11-22 — Giao đơn đặt hàng và hỗ trợ hàng hoàn (KH-01/KH-03/KH-04/KH-05/KH-10)

- Đơn đã duyệt/lên kế hoạch có thể xác nhận giao đủ. RPC giao dịch tạo đúng một chứng từ deliveries, cập nhật đơn sang fulfilled, kiểm tra tồn thành phẩm và hỗ trợ gửi lại idempotent. Tồn khả dụng được tính từ thành phẩm tốt đã sản xuất trừ chứng từ giao và lượng bán chưa gắn giao. Nguyên liệu tiếp tục trừ tại sản xuất, không trừ lần hai khi giao.
- Hàng hoàn của đơn lưu ở chứng từ hỗ trợ riêng: nhập số lượng và giá hỗ trợ/đơn vị, máy chủ tính tổng, chặn vượt lượng đã giao, khóa theo kỳ và cho đảo có lý do/audit. Không cộng hàng hoàn lại tồn, không tự tạo doanh thu, thu tiền hay bù trừ công nợ.
- Xác minh cục bộ: 97 bảng/80 RPC sinh kiểu; typecheck, lint, 147/147 kiểm thử và production build đạt. Kiểm thử workflow xác nhận thiếu tồn bị chặn, giao chỉ ghi một lần, không phát sinh xuất nguyên liệu lần hai, giá hỗ trợ chính xác, vượt lượng hoàn bị chặn và đảo hỗ trợ không đổi tồn. Fixture Playwright `npm run test:orders` xác nhận nhập giá hỗ trợ và giao diện 390px; fixture tổng đi qua tuyến orders không lỗi/tràn. `npm run test:design` tổng thể dừng ở kiểm tra nút xác minh vật tư (Lưu phiên bản xác minh), ngoài luồng đơn hàng.
- Chưa áp migration 202611220056_order_delivery_return_support.sql lên Supabase/DEV, chưa deploy hoặc UAT bằng tài khoản thật. Cần phát hành migration theo release path, cấp quyền deliveries/returns/production phù hợp và kiểm tra giao thực tế cùng quyền xem tồn.
## 22/11/2026 — Cho sửa đơn vị/quy đổi vật tư có lịch sử (KH-01/KH-09/KH-10/KH-11)

Theo phản hồi chủ ứng dụng, đơn vị vật tư và quy cách cần sửa được kể cả khi từng dùng trong kho/công thức; tồn hiện tại vẫn chỉ được ghi bởi nhập/xuất kho và kiểm kê. Biểu mẫu cho phép đổi đơn vị mua, đơn vị dùng/kho và tỷ lệ quy cách. Đổi đơn vị kho chỉ lưu khi có tỷ lệ vật lý hoặc quy đổi đã xác minh; mức tồn tối thiểu được chuyển theo cùng tỷ lệ. Sổ kho và dòng công thức cũ giữ nguyên đơn vị/số lượng đã ghi. Số tồn dẫn xuất được quy đổi sang đơn vị kho hiện tại; nếu thiếu tỷ lệ thì trả chưa xác định thay vì đoán.

Migration `202611220055_material_units_editable.sql` cho sửa quy đổi chung sau khi đã dùng, đồng thời lưu tỷ lệ cũ theo ngày hiệu lực để tra công thức/lịch sử giá. RPC lưu công thức từ chối đơn vị thành phần chưa quy đổi được sang chuẩn vật tư. Chi tiết công thức hiển thị lượng khối lượng nhỏ theo đơn vị đọc dễ hơn (0,1 kg → 100 g; 1 kg vẫn là 1 kg); công thức lưu, chi phí và giá đơn vị gốc không đổi.

Bằng chứng local: `npm run db:types` sinh 95 bảng/76 RPC; typecheck và lint đạt; `npm test` 146/146 PGlite tests đạt; production build cuối đạt. `node scripts/design-check.mjs --materials` đạt tại 320–1920px, gồm kiểm tra đơn vị kho mở, tồn chỉ đọc và quy cách; `--recipes` đạt 5 tuyến × 5 kích thước, có kiểm tra 0,1 kg → 100 g. Fixture chỉ dùng dữ liệu giả. Chưa áp migration 055 lên Supabase/DEV, chưa deploy hoặc authenticated UAT.

## 22/11/2026 — Nhập mã bộ phận tùy chỉnh và liên kết chấm công/lương (KH-02/KH-10)

Danh mục Bộ phận nhận mã dạng văn bản (tối đa 20 ký tự chữ/số, `-`, `_`, tự viết hoa) để thêm nhiều bộ phận. Nhân viên, mức lương theo bộ phận, chọn bộ phận khi chấm công, bộ lọc và chi tiết bảng lương dùng cùng bảng `departments`; giao diện hiển thị mã kèm tên. Migration `202611220054_dynamic_department_codes.sql` gỡ giới hạn bộ mã cố định khỏi danh mục và ảnh chụp ca, đồng thời giữ dữ liệu cũ. Giữ nguyên quy tắc báo cáo: chỉ ca mã `SX` được tính KPI nhân sự sản xuất; chưa thêm loại nhóm/KPI mới.

Bằng chứng local: `npm run verify` đạt (db:types 95 bảng/76 RPC, typecheck, lint, 145/145 tests, build); fixture `--entries` đạt 50 bố cục/5 kích thước và gửi mã `KHO` qua chấm công; fixture `--commercial` đạt 4 danh mục/5 kích thước, kiểm tra nhập text tự viết hoa và mã/tên trong hồ sơ, bộ chọn nhân viên, lịch sử và bộ chọn lương; `git diff --check` đạt. Test PostgreSQL tạo mã bộ phận bằng `save_catalog`, gắn mã vào nhân viên/mức lương, ghi cả bộ phận làm và vị trí chính vào ca, trả mã/tên ở lịch sử và bảng lương. Fixture dùng dữ liệu giả; chưa áp migration 054 lên Supabase/DEV, chưa deploy hoặc authenticated UAT; cần chạy theo release path rồi kiểm tra trên môi trường đăng nhập.

## 20/11/2026 — Excel xuất tồn và nhập bổ sung từ file (KH-01/09/10)

Ở Tồn kho, bảng có thêm giá nhập trung bình theo kho/ngày đang xem. Nút Xuất Excel tải toàn bộ vật tư theo quyền `inventory/export`; workbook có các cột mã, tên, nhóm, ĐVT chuẩn, tồn hiện tại, tối thiểu, giá trung bình, số lượng nhập thêm và giá nhập thêm. Trang Hướng dẫn trong workbook nói rõ tồn hiện tại/giá trung bình chỉ để xem, còn lượng nhập thêm là dữ liệu được ghi.

Nhập Excel có bước xem trước, đọc file `.xlsx`, tối đa 200 mã một lần. Mã đã có cập nhật tên/nhóm/ĐVT chuẩn/mức tối thiểu theo quyền danh mục; mã mới tạo vật tư từ đơn vị chuẩn đã có. Chỉ cột Số lượng nhập thêm tạo lượng tồn; không ghi đè số dư hiện hữu. Mỗi lần có số lượng tạo một phiếu receipt bất biến có tên file trong ghi chú, nên lịch sử kho hiện đúng mã, lượng, giá, ngày và người ghi. RPC PostgreSQL giao dịch nguyên tử, kiểm tra đơn vị/mã trùng/kỳ mở/quyền, giữ idempotency khi retry; import sai không ghi dở dang. Thay đổi ĐVT có tồn hoặc công thức bị chặn theo quy tắc hiện tại.

Liên kết nghiệp vụ: KH-01 và MASTER_SPEC 5.4 giữ sổ chuyển động kho làm nguồn chuẩn, tồn chưa có vẫn `NULL`, giá trung bình chỉ xác định khi mọi phiếu nhập trong kỳ có giá; KH-09/10 giữ lịch sử và chống gửi trùng. Không đổi workbook gốc hay giá tham chiếu/công thức đã xác minh.

Bằng chứng cục bộ: `npm run db:types` (95 bảng/73 RPC), `npm run typecheck`, `npm run lint`, `npm test` (137/137), `npm run build`, `node scripts/design-check.mjs --inventory` (25 trang/kích thước 320–1440px, không tràn), `git diff --check`; test Excel xác nhận giữ mã có số 0 đầu, parse giá trị, cộng tồn, retry không nhân đôi, lưu lịch sử và rollback khi đơn vị sai. Chưa áp migration `202611200049_inventory_excel_import_export.sql` lên Supabase/DEV; cần áp theo release path và authenticated UAT trước khi dùng trên cloud. Không deploy/commit/push.

## 20/11/2026 — Hiển thị điểm bán trên hàng duyệt đơn (KH-05/10/12)

Theo phản hồi từ ảnh màn hình: bảng duyệt trước chỉ ghi “đã gắn điểm bán” nhưng không cho biết điểm bán cụ thể. Thêm cột Điểm bán, hiển thị mã và tên thật của điểm bán đã gắn; đơn từ cổng chung chưa được gán hiện “Chưa gắn điểm bán”. Chi tiết đơn cũng nêu điểm bán. Không coi thông tin người gửi tự khai là danh tính điểm bán.

Migration `202611200048_order_review_queue_store_names.sql` thêm RPC chỉ đọc `order_review_queue`, kiểm tra quyền `orders/view`, phân trang giới hạn và trả mã/tên điểm bán gắn với từng đơn. Nhân viên duyệt không cần quyền đọc toàn bộ danh bạ điểm bán; dữ liệu cổng công khai vẫn không thể đọc bảng đơn trực tiếp.

Bằng chứng local: `npm run db:types` (95 bảng/71 RPC), `npm run typecheck`, `npm run lint`, `npm test` (133/133), `npm run build`, `node scripts/design-check.mjs --public-portal` (fixture kiểm tra tên điểm bán gắn và trạng thái chưa gắn), `git diff --check` đạt. Kiểm thử build/test/UI dùng dữ liệu tổng hợp cục bộ; chưa áp migration lên Supabase, chưa deploy hoặc authenticated cloud UAT. Cần áp migration 048 vào môi trường DEV theo release path trước khi frontend dùng RPC mới.

## 19/11/2026 — Tự sửa và gửi lại cơ sở giá khi máy chủ báo thiếu (KH-01)

Người dùng xác nhận form vẫn nhận `PRICE_BASIS_REQUIRED` dù đang hiện 12.000 đ/túi và 1 túi = 100 cái. Luồng lưu nay bổ sung đơn vị mua vào payload đã lưu khi bấm thử lại nếu payload cũ thiếu cơ sở giá; nếu RPC vẫn trả lỗi này, tự gửi lại một lần với đơn vị mua làm cơ sở, giữ nguyên idempotency key. Kiểm thử xác nhận request thử lại có cơ sở túi và cùng key; thêm kiểm thử helper với payload cũ thiếu cơ sở. Chưa có phiên trình duyệt/app kết nối môi trường của người dùng để kiểm tra request thật hoặc ghi dữ liệu cloud.

Bằng chứng local: `npm run lint`, `npm run typecheck`, `npm test` (126/126), `npm run build`, `node scripts/design-check.mjs --materials` (fixture xác nhận lần RPC thử hai có cơ sở mua và cùng idempotency key), `git diff --check` đạt. Fixture dùng RPC giả, chưa xác minh request thật trên Supabase của người dùng.

## 19/11/2026 — Làm gọn hộp thoại cài đặt quy đổi vật tư (KH-01)

Hộp thoại bước đầu chọn vật tư có bố cục gọn hơn: giảm chiều rộng ở trạng thái chưa chọn, thêm lời dẫn một bước, làm rõ nhãn chọn vật tư và tách giải thích quy đổi thành ghi chú dễ đọc. Không đổi nghiệp vụ, dữ liệu hoặc quyền. Fixture kiểm tra bước đầu và các trạng thái khác của danh mục vật tư ở sáu kích thước.

Bằng chứng: `npm run lint`, `npm run typecheck`, `npm test` (125/125), `npm run build`, `node scripts/design-check.mjs --materials`, `git diff --check` đạt. Đã commit/push trong `493f4ec`.

## 19/11/2026 — Tự lấy đơn vị mua làm cơ sở giá mặc định (KH-01)

Sửa lỗi form xác minh báo thiếu đơn vị tính giá khi người dùng đã chọn đơn vị mua và nhập giá. Nếu ô cơ sở giá để trống, form tự dùng đơn vị mua (ví dụ: 12.000 đ/túi); người dùng vẫn chọn được cơ sở khác. Payload gửi RPC luôn có cơ sở giá khi xác minh đơn giá. Bổ sung fixture nhập giá và quy đổi 1 đơn vị mua = 100 đơn vị dùng, để trống cơ sở giá, rồi xác nhận payload tự gửi đơn vị mua; fixture chỉ bắt request, không ghi dữ liệu.

Bằng chứng: `npm run lint`, `npm run typecheck`, `npm test` (125/125), `npm run build`, `node scripts/design-check.mjs --materials` (fixture qua 6 kích thước và xác nhận payload 1:100), `git diff --check` đạt. Không áp dữ liệu/SQL cloud; đã commit/push trong `493f4ec`.

## 19/11/2026 — Làm rõ đơn vị mua, cơ sở giá và chiều quy đổi vật tư (KH-01)

Danh mục gọi rõ “Đơn vị mua/nhập” thay nhãn ĐVT, và “Giá này tính theo đơn vị” thay “Đơn vị tính giá”; bảng cũng ghi “Đơn vị mua”. Form xác minh giải thích quy đổi bao bì sang đơn vị dùng/kho, cho chọn cả hai đầu, nhập số lượng, và xem trước dạng `1 túi = … cái`. Không tự đặt tỷ lệ. Giữ nguyên các trường lưu và RPC hiện có.

Bằng chứng: `npm run typecheck`, `npm run lint`, `npm test` (125/125), `npm run build`, `node scripts/design-check.mjs --materials`, và `git diff --check` đạt. Không áp DB cloud, chưa commit/push.

## 19/11/2026 — Căn hàng checkbox miễn tính giá trong công thức (KH-01/10)

Checkbox “Không tính giá” của dòng thành phần bị thấp hơn các ô nhập do label flex có chiều cao nhỏ hơn các label chứa trường nhập trong grid căn đáy. Căn lại checkbox với hàng điều khiển ở desktop; bỏ dịch chuyển ở màn hình hẹp khi form chuyển sang nhiều hàng. Chỉ sửa CSS, không đổi dữ liệu hay nghiệp vụ.

Bằng chứng: `npm run lint`, `npm run typecheck`, `npm test` (125/125), `npm run build`, và `git diff --check` đạt. `node scripts/design-check.mjs --recipes` dừng ở kiểm tra tràn ngang tại viewport 320px trước khi kiểm tra form; cần xử lý/đánh giá riêng. Chưa commit/push theo yêu cầu.

## 19/11/2026 — Rút gọn xác minh vật tư và nhập quy đổi (KH-01)

Form xác minh vật tư được rút thành đơn vị mua/dùng, giá cùng cơ sở giá, quy đổi đóng gói một dòng “1 đơn vị = số lượng đơn vị nhỏ”, và ngày hiệu lực. Bỏ các checkbox xác nhận thủ công, ô vấn đề và bằng chứng; đơn giá được xác minh khi có số tiền và cơ sở giá, quy đổi khi có số lượng hợp lệ và hai đơn vị khác nhau. Để trống quy đổi thì không tạo tỷ lệ; vẫn giữ nguyên giá trị chưa xác minh khi còn thiếu dữ liệu.

Bằng chứng local: `npm run typecheck`, `npm run lint`, 125/125 tests, `npm run build`, `node scripts/design-check.mjs --materials` (fixture-only, 6 kích thước màn hình) và `git diff --check` đạt. Chưa ghi cloud DB hoặc triển khai.

## 19/11/2026 — Recipe-line cost exemption and visible material verification (KH-01/10/11)

Recipe editor now lets an editor explicitly mark a direct ingredient or child-recipe line as “Không tính giá”. The recipe item keeps its quantity and unit for BOM, production demand, and stock; only its cost contribution is zero for that recipe revision. This does not change or verify the shared material price. The decision is stored on the versioned recipe item and included in the private recipe source/audit payload. Default remains cost-bearing. BOM aggregation uses weighted unit cost so exempt and cost-bearing quantities of the same material remain exact. Material catalog rows with a known but pending price now show “Chờ xác minh” and a direct “Xác minh giá” action; users without approval scope see it disabled with the required permission identified. Historical/published recipe revisions and production snapshots remain unchanged.

Evidence: typecheck, lint, production build, 124/124 PostgreSQL tests (including mixed exempt/cost-bearing unit aggregation), recipe UI fixture across five routes and five widths, material UI fixture across six widths including direct verification dialog. Test fixtures only; no Supabase cloud data, SQL, or deployment was changed. Remaining: apply migration `202611190039_recipe_line_cost_exempt.sql` to the intended DEV through the approved release path and verify with authenticated UAT; production remains untouched.

## 19/11/2026 — Công thức cha nháp theo phiên bản con mới nhất (KH-01/10/11)

Đã tìm nguyên nhân cảnh báo kéo dài: `recipe_items.child_version_id` cố định vào bản con cũ dù bản sửa mới đã đủ dữ liệu. Migration `202611190038_recipe_child_links_follow_latest_draft.sql` chuyển liên kết của công thức cha còn nháp sang phiên bản con vừa lưu nếu đơn vị đầu ra còn khớp, đồng thời ghi audit `recipe:link-refresh`. Công thức đã công bố và snapshot sản xuất giữ nguyên tham chiếu. Giao diện bỏ bộ chọn phiên bản cũ để luôn mở bản hiệu lực mới nhất.

Bằng chứng local: typecheck, lint, 122/122 tests, build và `git diff --check` đạt. Ca kiểm thử xác nhận sửa công thức con lỗi thành đủ dữ liệu làm mới liên kết cha nháp và cost tính lại; bản con cũ giữ nguyên dữ liệu chưa rõ. Chưa áp migration lên cloud DEV/production và chưa xác nhận UAT.

## 19/11/2026 — Làm mới ngay phiên bản công thức sau khi sửa (KH-01/10)

Recipe RPC trả về `version_id` mới, nhưng giao diện trước đây chỉ chọn `recipe_id` rồi xóa lựa chọn phiên bản. Cache có thể tiếp tục hiển thị phiên bản cũ sau toast thành công. Form nay trả cả `recipe_id` và `version_id`; workspace chuyển thẳng sang phiên bản vừa lưu và làm mới chi tiết. Bằng chứng local: typecheck, lint, 121/121 tests, production build đạt. Không ghi cloud DB. Chưa xác minh trên Supabase authenticated UAT.

## 18/11/2026 — Cập nhật luồng công thức (KH-01/03/10/11)

Đã cho phép liên kết công thức con cùng nhóm; ẩn nhãn phiên bản/trạng thái nháp lặp lại ở lựa chọn công thức và phần chi tiết; bỏ ô nhập lý do/chứng thực khỏi form. Migration `supabase/migrations/202611180037_recipe_editor_no_evidence_field.sql` giữ quyền, idempotency và lịch sử thao tác, ghi rõ nguồn là `recipe_editor`, không khẳng định có chứng từ xác minh. Kiểm thử thêm liên kết cùng nhóm và lưu với chứng từ rỗng.

Bằng chứng local: typecheck, lint, 121/121 tests và production build đạt. Chưa ghi dữ liệu lên Supabase DEV `chifaa-combine-dev`: môi trường không có phiên app/browser đăng nhập để đối chiếu project và gọi RPC. Việc nhập công thức thực vẫn chờ truy cập DEV. Mỳ trộn được để ngoài lần cập nhật này theo yêu cầu. Nước cost 0 và sản lượng 60 phần là xác nhận riêng; dòng BB 20g và mapping chính xác sang danh mục vẫn cần đối chiếu trước khi công bố.
## 18/11/2026 — Yêu cầu nhập công thức vào dữ liệu chính thức (KH-01/03/10/11) — đang chờ truy cập

Owner yêu cầu đưa công thức vào dữ liệu chính thức, không để ở bản nháp, và xác định môi trường đích là DEV `chifaa-combine-dev`. Owner đã làm rõ hai điểm nguồn: nước vẫn là thành phần bắt buộc dù được xác nhận cost 0; năng suất mẻ nhân gà phô mai là tham số chia phần để tính cost/phần. Chi tiết giữ trong file riêng bị ignore `output/CONG_THUC_DOI_CHIEU.md`, không chép định lượng riêng vào Git. Còn phải khớp vật tư Nước với danh mục; xác nhận có giữ dòng BB trong công thức nhân phô mai; và nhận thành phần/định lượng Mỳ trộn hoặc loại công thức này khỏi lần công bố. KH-01/11 tiếp tục chặn BOM thiếu thành phần/đơn vị; cost 0 chỉ được dùng cho khoản owner xác nhận, không áp cho các cost 0 chưa rõ khác.

Chưa có thay đổi dữ liệu cloud. CUA vẫn trả về không có trình duyệt/app để đăng nhập và thao tác RPC; `web/.env.local` không xác nhận được project name theo target đã nêu. Dev server khởi động được rồi đã dừng; không gửi RPC/SQL, không công bố công thức và không deploy. Cần phiên app Admin đã đăng nhập có thể truy cập từ công cụ; sau đó đối chiếu đúng project DEV, vật tư/phiên bản hiện hữu trước khi ghi. Không chạy lại gói import cũ nếu trùng hash/mã.

## 18/11/2026 — Gỡ tab “Nhập dữ liệu cũ” khỏi điều hướng (KH-10)

Theo yêu cầu trực tiếp: bỏ `imports` khỏi nhóm tab ngữ cảnh cạnh Nhật ký hoạt động. Tab “Nhật ký hoạt động” vẫn hiện trên trang nhật ký; URL nhập cũ không còn thanh tab ngữ cảnh. Giữ module, URL, quyền và dữ liệu/lịch sử hiện có; không thay đổi luồng nghiệp vụ hay liên kết phân hệ.

Bằng chứng local: `node scripts/navigation-context-check.mjs` đạt; typecheck, lint và production build đạt. `npm test`: 116/118 đạt; hai file `design-contract.test.ts` và `ingredient-warehouse.test.ts` không chạy được do esbuild bị chặn tạo tiến trình con (`spawn EPERM`) trước khi thực thi assertion. Chưa deploy, commit hoặc push.

## 18/11/2026 — Thiết kế lại danh sách tài khoản và phân quyền (KH-10, MASTER_SPEC RBAC)

Theo ảnh giao diện owner gửi: trang `/app/accounts` hiển thị danh sách Supabase Auth với tên/email, vai trò, trạng thái mời/kích hoạt và tìm kiếm; chọn một tài khoản để xem/chỉnh các quyền được thừa kế từ vai trò cùng ghi đè riêng. Quyền từ chối riêng vẫn ưu tiên hơn quyền vai trò. Admin có popup mời nhân viên bằng tên/email; Auth gửi email hoàn tất đăng ký, hồ sơ khởi tạo chưa bật cho tới khi Admin lưu phân quyền. Ghi quyền vẫn qua RPC `admin_assign_user` hiện có để giữ kiểm tra quyền, audit, idempotency và bảo vệ Admin cuối cùng. Luồng mời chỉ tạo tài khoản Auth, chưa tự tạo/liên kết hồ sơ nhân viên nghiệp vụ do schema chưa có FK giữa hai hồ sơ.

Files: `web/features/admin/accounts.tsx`, `web/features/admin/accounts.css`, `supabase/functions/admin-invite/index.ts`, fixture `web/scripts/account-check.mjs` và `web/tests/ui/fixture.tsx`. Edge Function thêm hành động Admin-only liệt kê user/role/quyền và mời email; service-role chỉ ở server. Bằng chứng local: 120/120 tests; typecheck, lint, production build; Chrome fixture xác nhận danh sách, xem quyền role/ghi đè (kể cả deny), lưu đúng account, gửi lời mời, refresh danh sách, popup/mobile và cuộn ma trận trong vùng riêng; public portal fixture cũng đạt các luồng liên quan. Không đổi schema/SQL. Deno/Supabase CLI không có ở môi trường nên Edge Function chưa chạy UAT tại chỗ; cần deploy function lên DEV trước khi trang live có thể list/mời tài khoản. Fixture mock, chưa phải cloud Auth UAT. Chưa deploy, commit hoặc push.

## 18/11/2026 — Ẩn ca giao, tự chọn AM/PM theo giờ Việt Nam (KH-12/01/03/05/10)

Theo xác nhận mới nhất: bỏ ô “Ca giao” khỏi form công khai. Form giữ trường `shift` ẩn, tự lấy `AM` trước 12:00 và `PM` từ 12:00 theo `Asia/Ho_Chi_Minh`; payload chốt ca ngay lúc gửi và lần thử lại giữ nguyên payload/idempotency key. Nhãn ca vẫn khớp giá trị mà liên kết kế hoạch sản xuất hiện có dùng. Đây là quy tắc giao diện được owner xác nhận; chưa có quy định khác về khung giờ trong tài liệu yêu cầu.

Không đổi schema/SQL. Bằng chứng: 120/120 tests; typecheck, lint, production build; Chrome fixture public portal đạt ở 6 cỡ 320–1920px, xác nhận chỉ có input ẩn và AM/PM theo giờ Việt Nam, luồng link điểm bán/duyệt vẫn đạt. Fixture mock toàn bộ ghi dữ liệu, không phải UAT Supabase cloud. Chưa áp SQL cloud, chưa deploy; thay đổi này chưa commit/push.

## 18/11/2026 — Link đặt hàng theo điểm bán (036)

Theo yêu cầu trực tiếp mới nhất, liên quan KH-12/01/03/04/05/10: bỏ nút “Đơn điểm bán” khỏi đầu trang `/portal`; nút “Cổng đặt hàng” nội bộ mở popup chọn điểm bán/tạo link. Tab “Giao hàng” và “Thu hồi” không còn trong điều hướng của `/app/orders`; phân hệ và dữ liệu giao/thu hồi vẫn được giữ. `/portal/account` cũ chuyển thẳng về `/portal` để dùng luồng link mới.

Migration036 tạo link bí mật riêng cho điểm bán: DB chỉ giữ SHA-256, link tạo/list/thu hồi qua RPC kiểm tra quyền `orders/create` + `stores/view`, audit và idempotency. Cổng nhận token ở URL fragment; RPC `submit_store_link_order` tra link đang hoạt động rồi gắn `store_id` lên đơn `submitted` trong `customer_orders`. RPC cũ `submit_public_order` giữ nguyên chữ ký cho phiên cổng công khai đang mở. Đơn vẫn là thông tin người gửi tự cung cấp, phải được CHIFAA duyệt; link không xác thực danh tính, không tạo doanh thu/tiền/kho/kế hoạch. Khách dùng `/portal` chung vẫn gửi đơn chưa gắn điểm bán; nội bộ chọn điểm bán khi duyệt. Quy tắc KH-01/03/04/05 được giữ nguyên: đặt/giao không mặc định là sản xuất/bán/thu tiền, các luồng giao và thu hồi không bị xóa.

File chính: `web/features/orders/public-order-links.tsx`, `web/features/orders/public-shop.tsx`, `web/features/orders/review-orders.tsx`, migration `supabase/migrations/202611180036_store_order_links.sql`, gói `output/CHIFAA_PATCH_LINK_DIEM_BAN_DEV.sql` SHA256 `935b86745091978e0aa8d79b637a2c92d244fd72534091ccfaf34a2fa2907982`.

Bằng chứng:119/119 tests, db:types94 bảng/67 RPC, typecheck/lint/build đạt. Chrome fixture public portal 6 cỡ320–1920 và xác nhận redirect `/portal/account`, tạo/copy link, gửi token, đơn gắn điểm bán, duyệt đơn đã gắn sẵn, đơn guest thường vẫn cần chọn điểm bán, không còn tab giao/thu hồi đạt; report và ảnh fixture tại `output/public-portal-design/report.json`, `order-link-dialog.png`. Đây là fixture local, không phải Supabase cloud UAT. Chưa áp SQL DEV/production, chưa commit/push/deploy; cần owner xác nhận/chạy035 rồi036 trong SQL Editor **DEV** trước khi phát hành frontend và UAT.

## 18/11/2026 — Cổng đặt hàng công khai035

Theo chỉ dẫn trực tiếp mới nhất, KH-12 +KH-01/03/05/10: `/portal` không gọi currentAccess hoặc yêu cầu đăng nhập/điểm bán liên kết; món published, không archived hiển thị cùng giá chung theo ngày giao. Có tăng/giảm/nhập số lượng, tổng tiền chính xác, thông tin nhận hàng, gửi đơn chờ duyệt. Món thiếu giá hiển thị nhưng không cho đặt. Phân trang100, đọc lại mỗi30giây/focus. Cổng tài khoản cũ ở `/portal/account`, auth target allowlist mở rộng đúng route này; app nội bộ và giá/đơn riêng giữ bảo vệ.

SQL035 bổ sung guest contact vào customer_orders và snapshot tên/mã/ĐVT ở items, idempotency private, RPC catalog/submit công khai giới hạn trường. Không cấp SELECT bảng cho anon, không lộ nội bộ/giá riêng/dữ liệu khách. Kiểm tra giá/món server, cutoff/công suất hiện có, giới hạn5 đơn/điện thoại/phút và60/phút toàn cổng. Nhân viên orders/approve xem món/liên hệ, chọn điểm bán sẵn có rồi duyệt qua review_public_order; giá chung snapshot giữ nguyên. Submit/duyệt chưa tạo tiền/doanh thu/kho/kế hoạch. UI chọn điểm bán cần quyền stores/view; khách nhập thông tin chưa phải danh tính đã xác minh. Chi tiết docs/standalone/PUBLIC_ORDER_PORTAL.md.

Bằng chứng:118/118 tests, db:types94 bảng/63 RPC, typecheck/lint/build đạt. PostgreSQL nhúng kiểm tra anon chỉ catalog/submit, private/unpublished/archived/giá riêng không lộ, publish đổi có hiệu lực, price tampering/đổi giá/món thiếu/số lượng/giới hạn/quyền/version/replay/rollback; package035 giữ đơn cũ và chặn replay. Chrome fixture6 cỡ320/390/768/1024/1440/1920 +503/retry/price changed/empty +duyệt guest có điểm bán đạt; ảnh đã xem tại ignored output/public-portal-design. Local production Next `/portal` HTTP200, có menu/form không login; `/portal/account` có RSC redirect login, không render dữ liệu đơn. Không phải cloud UAT.

Đã tạo output/CHIFAA_PATCH_CONG_DAT_HANG_CONG_KHAI_DEV.sql sau034, owner chạy toàn bộ trong SQL Editor DEV →035_READY; SHA256451918129bdd19f4837653046ecdd893ccc8bf818c22d14856cc9e6b97fde7e5. Chưa có xác nhận034/035 đã áp cloud, chưa commit/push/deploy ở checkpoint này. Cần cài SQL035 trước frontend và UAT thật công bố món→khách gửi→nội bộ duyệt→giao/đối soát. Không tự áp SQL/production.

## 18/11/2026 — Danh mục vật tư gọn (034)

Bổ sung theo làm rõ của owner: không hiển thị lịch sử trên giao diện vật tư. Đã gỡ hẳn khối “Dữ liệu gốc & lịch sử” khỏi MaterialReview, chỉ đọc1 bản gần nhất với các cột cần điền form, không tải danh sách50 bản hoặc raw source. Lịch sử/audit trong DB vẫn giữ nguyên theo KH-10; việc ẩn giao diện không cần SQL mới. Kiểm tra lại typecheck/lint/build và113 tests đạt; Chrome fixture6 cỡ + assertion không có khối lịch sử ở cài đặt đạt, báo cáo output/material-table-design/report.json. Chưa push/deploy.

KH-01/10/11, yêu cầu trực tiếp mới nhất: cột Thao tác mỗi dòng chỉ còn Sửa; form chỉ có mã, tên, nhóm, ĐVT, giá/cơ sở giá, tồn tối thiểu, tồn hiện tại chỉ xem và quy cách. Bỏ nguồn/chứng từ, ngày hiệu lực, checkbox đối chiếu và hướng dẫn Xác minh trong form Sửa. Cảnh báo chỉ liệt kê cột còn trống;0 là giá trị có dữ liệu. Owner xác nhận tồn chỉ lấy từ Kho, không sửa ở Danh mục: bỏ số tham chiếu thay thế tồn và gỡ kiểm kê nhanh khỏi màn này. Quy đổi/xác minh nâng cao vẫn ở Cài đặt quy đổi trên đầu trang, giữ riêng đơn vị mua/giá/tiêu hao.

RPC mới save_material_table trong migration034 lưu metadata + phiên bản giá cùng transaction, kiểm tra quyền/version/idempotency. Ngày hiệu lực tự lấy ngày nghiệp vụ Việt Nam hiện tại; sửa nhiều lần cùng ngày thêm revision, không sửa giá cũ/snapshot. Metadata-only không đổi trạng thái giá; giá/cơ sở giá được sửa chỉ bởi quyền admin/manage + materials/approve, tạo revision needs_verification, không tự nhận là đã đối chiếu chứng từ. Quy cách mô tả không tự tạo hệ số quy đổi; giữ quy đổi đóng gói đã lưu và đơn vị kho hiện có. Không ghi tồn/chứng từ kho từ nút Sửa.

Bằng chứng:113/113 tests (thêm4 kiểm tra package034/replay, transaction rollback/lịch sử/giá cùng ngày/quyền/giá0/null, đơn vị độc lập/quy đổi, cảnh báo ô trống), db:types94 bảng/60 RPC, typecheck/lint/build đạt. Chrome fixture6 cỡ320/390/768/1024/1440/1920 kiểm tra một nút Sửa, form theo cột, giá resolved sửa được với Admin, tồn read-only, không tràn ngang; giả lập503 rồi gửi lại giữ nguyên payload/key, số tiền decimal đúng. Đã xem ảnh bảng1440 và form1440/390. Bằng chứng ignored output/material-table-design/report.json; không phải authenticated cloud UAT.

Gói sẵn: output/CHIFAA_PATCH_DANH_MUC_VAT_TU_GON_DEV.sql, sau033, owner chạy toàn bộ file trong SQL Editor DEV →034_READY. SHA256 ce3f115fabf9535c3942baf7f2324f4a67a3e51efd58ddb48f85452d86c1285e. Sinh lại bằng `cd web; npx tsx scripts/package-material-table-update.ts`. Chưa chạy SQL cloud, commit/push/deploy hoặc UAT dữ liệu thật trong checkpoint này. Cần cài034 trước khi phát hành UI mới; rollback frontend về13983af nếu cần, giữ RPC/schema bổ sung và lịch sử dữ liệu.

## 18/11/2026 — Nút thu gọn/mở lại sidebar

Yêu cầu trực tiếp của owner, liên quan KH-10 (giao diện tiếng Việt, responsive): thêm nút SVG ở mép phải sidebar trên desktop; ẩn hoàn toàn menu để nội dung mở rộng, giữ nút sát mép trái để mở lại. Nút navy, hover cam, có tooltip, aria-expanded/controls và focus bàn phím. Trạng thái giữ trong AppShell khi chuyển trang, tải lại trang trở về mặc định mở. Mobile/tablet tiếp tục dùng drawer hiện có.

File sửa: web/components/app-shell.tsx, web/features/design/sidebar.css, web/features/design/responsive.css. Không thay đổi schema/RPC hoặc quy tắc liên thông nghiệp vụ KH-01..09/11.

Bằng chứng: typecheck, lint, npm test109/109, build đạt; git diff --check đạt. Chrome headless fixture đạt desktop1024/1280/1440/1920: nút đúng mép, ẩn menu/không còn link trong accessibility tree, nội dung mở rộng, aria, Enter mở lại, chuyển sang mobile và trở lại desktop. Mobile/tablet320/390/768/1023: mở/đóng, Escape, trả focus, khóa cuộn, không tràn ngang đạt. Đã xem ảnh desktop mở/ẩn. Báo cáo/ảnh riêng tại ignored output/sidebar-design/report.json, desktop-open.png, desktop-hidden.png, mobile.png; kịch bản tại output/sidebar-ui-check.mjs.

Còn lại: chưa phát hành DEV/production, chưa UAT trên phiên đăng nhập Supabase thật. Kiểm tra giao diện dùng dữ liệu fixture offline, không phải bằng chứng cloud UAT.

Phát hành033: owner xác nhận cả033_READY và033_DATA_READY trong chat. Candidate6a5744d đã đạt109 tests/types/lint/build,50 bố cục +14 popup Nhập liệu và30 bố cục SX. Đẩy riêng chifaa-next-dev; bằng chứng commit/Vercel/HTTP ghi tại ignored output/entry-compact-release-status.json. Chưa UAT authenticated. Không áp SQL cloud từ công cụ.

## 18/11/2026 — Checkpoint033: nhập liệu gọn và điều chỉnh liên thông

KH-02/05/09/10 và yêu cầu trực tiếp mới nhất: bỏ hàng điều hướng1–9 trùng sidebar, bảng nguồn phát thảo, trường nhập bằng chứng, nút tải lại/CSV trong phạm vi Kho/SX/Nhập liệu và trang Tài sản & khấu hao khỏi điều hướng (URL cũ chuyển về Nhập liệu). Bảng gọn, SVG, lọc ngày/tháng/bộ phận, nút + mở popup một nút Lưu. Sản xuất cũng mở popup, giữ preview kế hoạch và định mức server.

Lương tháng lấy ca công thực tế SX/VP/BH và phụ cấp hiện có. Sửa/xóa từ bảng lương mở các ca nguồn; chỉnh ca đảo bảng lương chưa chi và cho chốt phiên bản mới. Phiếu thu/chi, khoản vay, công nợ, mục tiêu có sửa/xóa bằng hoàn tác và tham chiếu; không xóa lịch sử. Phiếu đã có hàng thu hồi hoặc lương đã chi yêu cầu hoàn tác liên kết trước, kỳ khóa/quyền/idempotency vẫn được kiểm tra.

SQL033 chuyển các dòng quỹ đã lưu từ HTML thành cash_ledger và entry_journal thật, đúng ngày/số tiền/tài khoản nguồn. Chạy lại không nhân đôi và không khôi phục dòng đã xóa. Không bịa doanh thu phân bổ, số dư đầu kỳ, ca công hoặc tồn kho cho những phần nguồn không có giao dịch.

Bằng chứng: npm run verify109/109,94 tables/59 RPCs, typecheck/lint/build đạt. Chrome Nhập liệu50 bố cục +14 popup; Sản xuất30 bố cục, preview/điều chỉnh/hủy/kiểm kê/retry đạt, không JS error/tràn trang. Đã xem ảnh desktop chấm công và popup mobile. Nhập HTML thật hai lần và promote hai lần:132 dòng nguồn,2 vay,29 mục tiêu,33 quỹ; không tạo sales/attendance/stock. Báo cáo ignored output/entry-design/report.json, output/production-design/report.json và output/nhap-lieu-real-data-validation.json. Đây là PostgreSQL nhúng/fixture, chưa phải authenticated cloud UAT.

Còn lại: owner chạy output/CHIFAA_PATCH_NHAP_LIEU_GON_DEV.sql →033_READY, rồi output/CHIFAA_AP_DUNG_DU_LIEU_THAT_DEV.sql →033_DATA_READY. Chưa áp SQL cloud từ công cụ; chỉ phát hành chifaa-next-dev sau xác nhận033, giữ production/main. Dữ liệu có ngày gốc nên cần chọn đúng tháng để xem. Chưa xác nhận toàn bộ báo cáo ngoài phạm vi Nhập liệu.

Phát hành032 — owner xác nhận cả032_READY và032_SOURCE_READY trong chat. Read-only probe DEV nhận diện entry_workspace, trả401/42501 permission denied; submit_entry cũng từ chối anonymous401. Không ghi SQL/cloud data từ công cụ. Candidate nghiệp vụ8db32f2 giữ nguyên104 tests/50 tổ hợp UI/types/lint/build đã đạt; chuẩn bị đẩy đúng chifaa-next-dev, giữ origin/main. Kết quả commit/Vercel/canonical HTTP trong ignored output/entry-release-status.json. Còn UAT authenticated và giới hạn điều chỉnh tài chính đã ghi bên dưới.

Checkpoint032 — 18/11/2026, KH-01..10 theo phạm vi Nhập liệu: triển khai entry hub và các màn sales/attendance/targets/loans/receivables/cash/payroll thay Blueprint; dùng chung Kho/SX031, phiếu thu/phải thu/quỹ, ca + phụ cấp tháng + lương, khoản vay và phải trả NCC. Snapshot giá/CK tại server, phân bổ thanh toán, chống vượt nợ/gốc, kỳ đóng, token chốt lương và quyền dữ liệu nguồn/lương. Mới/bù/bổ sung là phiếu riêng; thay phiếu bán chưa quyết toán/ca chưa chốt/mục tiêu có tham chiếu, lịch sử. Phiếu tài chính đã thu/chi và payroll đã chi vẫn chặn sửa đè; chưa có UI điều chỉnh/đảo riêng cho mọi loại tài chính, không coi KH-09 toàn hệ thống đã hoàn tất.

Nguồn trực tiếp HTML hash c15cc8d2cfc64cd46877ba8a09e553c02a7251f17fbce97904d628932503c0b2 được parse literal, không execute. Lưu132 dòng nguồn riêng; nhập2 khoản vay và29 giá trị mục tiêu tháng, giữ33 dòng quỹ cũ chỉ đọc như phát thảo.63 vật tư/11 điểm/11 món/5NV dùng lại danh mục hiện có, không ghi đè. Không tự tạo giao dịch từ các bảng trống hoặc KPI demo. Gói ignored output/CHIFAA_PATCH_NHAP_LIEU_DEV.sql sau031 và CHIFAA_DU_LIEU_PHAT_THAO_DEV.sql sau032 đã thử nguyên tử/replay, chưa áp cloud. Chi tiết docs/standalone/CONNECTED_ENTRY.md. Verify104 tests + types/lint/build; Chrome50 tổ hợp đạt, đã xem ảnh desktop. Còn owner chạy032_READY +032_SOURCE_READY, phát hành DEV và UAT authenticated dữ liệu thật; theo dõi output/entry-release-status.json. Các báo cáo/Strategy Blueprint ngoài phạm vi không được đánh dấu hoàn tất.

Checkpoint031 — 18/11/2026, KH-01/03/09/10: tách bước lập kế hoạch và ghi sản xuất thực tế. Nhập lượng kế hoạch xem ngay BOM phía PostgreSQL bằng cùng bộ tính khi lưu, gộp công thức con/vật tư+ĐVT, quy đổi đã xác minh, tồn/phần còn/thiếu; không ghi kho khi xem trước. Thay thế là tổng kế hoạch thủ công, bổ sung là delta; giữ riêng đơn duyệt đã phân kho và snapshot kế hoạch cũ. Liên kết Nhu cầu giữ ngày. Kiểm kê dùng chung phiếu stock_counts ở Kho và Sản xuất; bỏ form nhập lại bốn lượng thủ công trên UI, đối chiếu suy từ phiếu đếm đã xác nhận và phát sinh đã phân loại, giữ source token/snapshot. Lịch sử nhập thủ công cũ vẫn bảo toàn.

031 đã được owner xác nhận `031_READY`; probe DEV trả401/42501 permission denied for function production_plan_requirements (RPC tồn tại, anonymous bị chặn). SHA256 gói SQL `e19fa6d5424adec15fa3240af438891893ef0e46177f0cc6d4de5b8a7326ad6e`. Không chạy SQL cloud bằng công cụ. Verify97/97, types90 bảng/56 RPC, lint/build và Chrome30 tổ hợp đạt; kiểm tra cuối types/lint/build đạt. Chi tiết `docs/standalone/PLANNING_COUNT_FLOW.md`, TEST_RESULTS.md; trạng thái phát hành DEV trong ignored `output/planning-flow-release-status.json`. Còn UAT authenticated với công thức/số tồn thật; không coi định lượng fixture là công thức khách hàng.

18/11/2026 — yêu cầu mới KH-01/09/10: bỏ tab/màn Danh mục kho, URL cũ chuyển về Tồn kho. Kho/Sản xuất/Nhu cầu/Kiểm kê/báo cáo và kiểm kê nhanh danh mục dùng kho nguyên liệu duy nhất đang hoạt động, bỏ bước chọn kho và nhãn “kho đang chọn”. Dùng ID cũ nên tồn, kế hoạch và lịch sử không đổi; không xóa kho thành phẩm/ki-ốt cũ trong DB. Không cần SQL hoặc tạo kho tự động khi mở trang. Nếu dữ liệu cũ có0/nhiều kho nguyên liệu, giữ trạng thái chưa xác định và báo quản trị, không tùy ý chọn hoặc gộp tồn. Bằng chứng cuối TEST_RESULTS.md; phát hành DEV theo ignored `output/default-ingredient-release-status.json`.

18/11/2026 — tối ưu trình bày Kho, KH-01/09/10: bỏ hàng điều hướng trùng context tabs, gấp hướng dẫn, gom kho/ngày/tải lại và các bộ lọc; thống kê dạng dải gọn; số lượng căn phải, trạng thái dạng nhãn. Nhập/Xuất/Kiểm kê dùng SVG icon có aria-label/title và chú giải, cùng hàng; mục bị khóa vẫn theo quyền/dữ liệu. Dialog riêng max520px, tự focus ô lượng; responsive và kích thước chạm riêng. CSS chỉ áp dụng Kho/dialog Kho. Không thay RPC/schema/phép tính/token/retry. Bằng chứng cuối trong TEST_RESULTS.md, trạng thái phát hành DEV ở ignored `output/inventory-compact-release-status.json`.

18/11/2026, yêu cầu mới nhất ưu tiên menu cũ: gỡ “Thu hồi & ki-ốt” khỏi nhóm Kho (36 mục thay37). Chỉ đổi liên kết menu; route/RPC và lịch sử thu hồi vẫn giữ để không ảnh hưởng KH-04/10. Sửa CatalogPage select option thiếu value khiến nhãn dịch “Thành phẩm”/“Ki-ốt” gửi thay enum finished/kiosk; nay gửi canonical code cho mọi select danh mục, không cần SQL. Bằng chứng kiểm thử và phát hành ghi ở TEST_RESULTS.md và ignored `output/warehouse-menu-release-status.json`.

Checkpoint030 — KH-01/09/10: thay form Kho và các màn khung bằng bảng tồn toàn bộ vật tư danh mục theo kho, nhập/xuất/kiểm kê từng dòng, lịch sử chứng từ và cảnh báo/đề xuất theo kế hoạch. Vật tư mới tự xuất hiện; thiếu đơn vị vẫn hiện nhưng chặn ghi; null tồn khác kiểm kê0 (kể cả không phát sinh điều chỉnh). Nhập bổ sung dùng delta, retry giữ key/payload, kiểm kê dùng token chụp lúc mở phiếu; không đổi chứng từ đã chốt. Nhu cầu cùng ĐVT từ kế hoạch thủ công snapshot + đơn duyệt đã phân kho; đề xuất max(0,tối thiểu+nhu cầu−tồn), thiếu nguồn không tự thành0. Kho duy nhất tự chọn, kho trống có hướng dẫn, cache vật tư/kho/SX liên thông. Chi tiết `docs/standalone/INVENTORY_WORKSPACE.md`. Gói SQL030 sau029 đã được chủ sở hữu xác nhận `030_READY`, API nhận diện/từ chối anonymous đúng quyền. Không áp SQL cloud từ công cụ. Bằng chứng Chrome25 tổ hợp và5 regression kho đạt; toàn bộ verify cuối theo TEST_RESULTS. Phát hành nhánh DEV chifaa-next-dev; trạng thái commit/deploy ở ignored `output/inventory-release-status.json`. Còn UAT authenticated dữ liệu thật; chưa thêm workflow sửa/đảo riêng phiếu nhập/xuất.

Checkpoint029 — KH-01/03/09/10: hoàn thiện ghép chứng từ kiểm kê và điều chỉnh SX sau giao/bán. Thêm xác nhận phiếu đếm cuối ngày có giờ thực tế/bằng chứng, phân loại luồng kho append-only; suy đủ bốn lượng từ hai mốc liên tiếp và dòng vật lý, loại xuất định mức/điều chỉnh kiểm kê, chặn luồng chưa rõ. Save kiểm tra source version và giữ source_snapshot bất biến. Sửa SX đối soát sản lượng tốt theo món/ngày giao, giữ nguyên Sales/AR/payments/cash, không đếm lại Sales liên kết giao; thiếu lượng giao hoặc lệch nguồn thì chặn. Hủy số nhập sai về0 có checkbox, đảo định mức, dòng0 rõ nguồn/journal và cho sửa tiếp; không giả giờ SX. Sửa bộ lọc tuần qua tháng/năm và ngày trống.90 public tables/53 RPCs.

Bằng chứng029: `cd web; npm run verify` đạt87/87 tests, generated types/typecheck/lint/build; Chrome `node scripts/design-check.mjs --production` đạt30 tổ hợp màn/kích thước và thao tác029 (source version, không nhận client quantities; hủy rỗng không bịa giờ SX), retry key/payload, JS errors0. Report `output/production-design/report.json`. Package029 thử rollback/replay từ028, dữ liệu cũ giữ nguyên. Chi tiết `docs/standalone/PRODUCTION_RECONCILIATION.md`. Không coi đây là authenticated/concurrency UAT cloud.

Owner báo patch028 đã chạy và xác nhận `CHIFAA_PATCH_DOI_SOAT_SAN_XUAT_DEV.sql` chạy Success trong chat. SHA256029 `977e18c5dfd9ac50adea10d7c5af030ec42d1f4036120704641cda5ea5803731`. Không đổi lại028, không chạy SQL cloud từ công cụ. Đích deploy DEV đã có: nhánh `chifaa-next-dev`, https://chifaa-combine.vercel.app, root `web`; remote main giữ nguyên. Theo dõi kết quả phát hành/API trong ignored `output/production-release-status.json`; chỉ coi deploy thành công khi Vercel commit status xác nhận. Cần UAT quyền và số liệu thật sau deploy. Ba hạn chế028 bên dưới được thay bằng logic029 và các điều kiện nghiệp vụ đã ghi trong tài liệu029.

Checkpoint028 — 18/11/2026, KH-01/03/09/10: đã nối UI/RPC thực cho kế hoạch/sản xuất, nhu cầu, kiểm kê đối chiếu và báo cáo ngày/tuần/tháng/quý/khoảng ngày. Phân kho kế hoạch đơn duyệt đúng một kho; kế hoạch thủ công append/replace có snapshot/lịch sử; sản xuất chính+thêm/lỗi và giờ qua đêm/ngày giao/ngày nhập riêng; sửa toàn ngày đảo xuất cũ + đợt mới có tham chiếu và token xung đột. Nhu cầu bung BOM chung, cộng theo vật tư+đơn vị, hiện phần thiếu/quy đổi; thực tế lấy snapshot đợt posted. Kiểm kê có đủ bốn lượng và bằng chứng, lịch sử thay thế; % chỉ so các ngày có kiểm kê, mẫu số0/thiếu không thành0%. Lưu/đọc snapshot kỳ bất biến, CSV, quyền hiện hành và thử lại cùng key/payload. Giao/bán/trả/tự chịu đọc từ Sales khi có quyền, không ghi lại từ SX.87 public tables/48 RPCs.

Bằng chứng028: `cd web; npm run verify` —81/81 tests, generated types/typecheck/lint/build đạt; `node scripts/design-check.mjs --production` —6 màn ×5 kích thước320/390/768/1024/1440, không lỗi JS/tràn trang; kiểm tra preview kế hoạch/thay ngày, công thức thiếu, dấu phẩy thập phân, khóa phạm vi và retry giữ nguyên payload/key. SQL gói DO kiểm tra rollback/replay/giữ dữ liệu trong PGlite. Report ảnh: `output/production-design/report.json`. Chi tiết/giới hạn/quy tắc tính: `docs/standalone/PRODUCTION_MATERIALS.md`.

Giao `output/CHIFAA_PATCH_SAN_XUAT_NGUYEN_LIEU_DEV.sql` **sau027**; SHA256 `c26fa8cee9ae53696f92d7f0ba8da0bfff5cfd3491095d23fef92fbc3c0af2d4`. Chưa chạy SQL cloud/deploy/UAT authenticated. Chưa tự ghép chứng từ kho vật lý: người dùng nhập đủ các luồng và dẫn chứng; phiếu đối chiếu không tự chỉnh tồn sổ (có luồng kiểm kê sổ riêng). Kế hoạch cũ cần phân kho. Điều chỉnh SX có giao/bán posted và hủy toàn bộ ngày về0 còn chặn để làm luồng điều chỉnh riêng. Các dòng cũ nói báo cáo KH-01 chưa triển khai bên dưới được thay bằng phạm vi028 này; không xem các giới hạn còn lại hay phân hệ khác đã hoàn tất.

Recipe catalogue027 (KH-01/03/10/11): five real recipe routes now use shared recipe_catalog/recipe_detail with direct ingredient and child-version lines, exact input units, day-aware verified-only cost, source comparison, version selection, search/pagination and real stats. RecipeForm replaces old RecipeEditor: create/copy/full revision, add/remove lines, choose material/child and explicit unit, evidence; retry preserves key/payload and locks uncertain writes. Daily duplicate drafts allowed; one published version per recipe/date. Publish proposes source product and its output factor, checks product view and existing child publication/unit rules; no automatic portal publication or inventory posting. New recipe_unresolved_items keeps missing/corrupt lines visible and blocks strict BOM/publication rather than dropping them. Raw source stays private; cost/source hidden without materials view; material/CK catalog changes invalidate recipe caches. 84 public tables/40 RPCs. See docs/standalone/RECIPE_CATALOG.md. KH-01 period usage/physical variance reports remain unfinished.

Private source is the user-pasted Excel sheet text (not a newly attached XLSX);21 recipes mapped to11 existing products +7 fillings/sauces +1 rice +2 packaging. Keep whole-roll slice counts as integer output and box slice consumption, source costs separate from catalogue costs; no fabricated duplicate from screenshot. Three unresolved source lines: water without material code, contradictory sauce quantity, missing noodle ingredients. Other price/packaging discrepancies remain unverified at the shared material source. Deliver output/CHIFAA_PATCH_CONG_THUC_DEV.sql after026, then output/CHIFAA_CONG_THUC_DEV.sql after existing materials/commercial imports. Do not re-import old catalogues or run bootstrap. Local generated-patch rollback/replay and all21 source-detail counts passed with zero postings; no cloud SQL executed. Browser fixture25 route/size combinations plus uncertain save/product-link flow and existing41-route regression passed. Final verify evidence output/recipes-verify-final.txt; private source report output/CONG_THUC_DOI_CHIEU.md.

Customer requirements checkpoint 17/11/2026 (documentation only): read `docs/standalone/CUSTOMER_REQUIREMENTS_2026-11-17.md` before every coding task, enforced by root `AGENTS.md` and `web/AGENTS.md`. KH-01..KH-10 consolidate chat and three attached images: priority ingredient demand/theoretical consumption versus physical inventory across week/month/quarter; overnight attendance and daily/shift support in addition to monthly allowances; extra production; approved returns into kiosk with separate support price; collections/cash/bank/debt; targets, production-only productivity and dashboard; backdated/additive/replacement entries with history. KH-05 records the conflict with old D01/D03 revenue/support definitions for resolution during financial implementation; do not silently change accounting or double-count support. No new feature, migration, cloud execution or deployment in this checkpoint. Next coding task must identify relevant KH IDs and implementation evidence;026 monthly allowances alone do not implement daily/shift support.

Owner correction026 supersedes default allowances:83 tables/36 public RPCs. employee_monthly_allowances stores manual employee/month totals with immutable revisions, expected previous ID, idempotency/live payroll view/read and create+approve writes, audit and closed/posted month guards. No carry-forward or automatic payroll/cash postings. MonthlyAllowance dialog is separate from hourly wage history/editor; employee column follows the selected date's month. commercial_catalog/history wrappers strip daily allowance fields; old helpers moved private with execute revoked. New hourly rates/attendance snapshots ignore legacy defaults, while all previous rates/shifts remain intact. Compact four catalogue filter bars use grid on desktop/mobile; employee table has readable minimum column widths and local scrolling. Deliver ignored output/CHIFAA_PATCH_PHU_CAP_THANG_DEV.sql after025, tested atomic/replay locally; no re-import or cloud SQL.65 tests plus browser monthly switching/format/privacy and filters checks pass; see TEST_RESULTS.

Commercial catalogue checkpoint025:82 public tables/34 RPCs. CommercialWorkspace replaces scaffolds/generic stores/products/employees/discounts routes: CRUD/soft disable, date/search/status/pagination, price/pay/store override/recipe-link/history and CK per-product eligibility/overrides. New common product_prices and append-only discount policies/items; canonical portal offer uses store override then common price, CK explicit exclusions0; existing order/pay snapshots untouched. Independent payroll permissions hide wages/raw source, unknown departments nullable and unconfirmed allowances hidden. New save RPCs use live grants/version/idempotency and approval for terms/publication; product unit change blocked after history. Private raw-source import CLI writes ignored CHIFAA_PATCH_DANH_MUC_DEV.sql (025 after024) and CHIFAA_DANH_MUC_KINH_DOANH_DEV.sql. Actual source11/11/5/121,44 blank-name slots skipped privately, source Cost reference only, newly imported products unpublished. Local patch/import/replay passed, no cloud SQL or business postings. See COMMERCIAL_CATALOGS.md and TEST_RESULTS. Never rerun old full bootstrap or claim all other modules complete.

Responsive checkpoint: shared responsive.css covers phone/tablet/desktop; drawer breakpoint1023 with scroll lock, focus trap, Escape/close button and desktop-resize cleanup. Desktop1024 sidebar276;1280+300. Mobile forms single column, table-local horizontal scrolling, safe-area/dvh dialogs and persistent portal/role/SVG actions. PortalShell is shared by runtime and offline fixture; recent orders table wrapped for local scrolling. No SQL/data/auth changes. New npm run test:responsive checks41 routes at11 sizes320–2560 including landscape, dialogs, drawer keyboard/resize and ordering portal with synthetic cached data. See TEST_RESULTS for completed checks; never claim authenticated cloud UAT.

Stat icon alignment: shared `.workspace .stat span` had overridden the material span icon container's grid and added a top margin. Scoped `.workspace .stat .stat-icon` restores centering, zero margin/padding, fixed20px SVG. Browser harness measures icon centers on desktop routes and all four material cards on mobile. CSS-only; no SQL/data changes.

Owner clarification implemented (17/11/2026; supersedes the pending paragraph below): migration024 introduces append-only material_resolutions with independent price basis, purchase/usage units, package ratio/verification, immutable raw source, evidence and effective/recorded dates. Admin manage + materials approve RPC resolve_material checks live authority/version/idempotency, blocks unit relabeling after stock/recipe history; material_cost_basis exposes verified-only equivalents. BOM, recipe costs, production snapshots and inventory conversion now consume date-aware verified resolutions; unresolved prices yield NULL, never a partial official total. Legacy price/conversion rows remain for traceability but cannot override resolved materials. Unit mismatch with existing history quarantines costs and flags migration; historical posted snapshots are retained for review, never rewritten.

Output deliverables (private, no cloud execution): CHIFAA_PATCH_XAC_MINH_VAT_TU_DEV.sql (024; requires023) then CHIFAA_63_VAT_TU_DIEU_CHINH_DEV.sql. Both use one atomic DO, no temp/session dependency. The old CHIFAA_63_VAT_TU_DEV.sql filename now contains the corrected reconciliation too; do not regenerate it using the earlier normalized-source packager. Actual63 checked for fresh and already imported catalogues: stable IDs, no stock posting, replay no-op, 23 unresolved prices. TG inferred2500/quả stays unverified; RCM/RCC unknown price basis and100/1000 conflict; DAN unknown /l or /can, no density. DM=200000/kg →200/g and50000/chai250g; DH=48000/kg →48/g and105600/can2200g. MY usage vắt/minimum32 for source2bags; unknown minimum units are preserved raw and cleared in the stock-unit minimum. Full pending list: output/VAT_TU_CHO_XAC_MINH.md. Original workbooks untouched. General unfinished modules remain in FEATURE_MATRIX.

Source correction pending (17/11/2026): user supplied original 63-row table with raw Kg annotations for TG/RCM/RCC/DAN/DM/DH, contradicting previous normalized purchase-price bases. Asked user for the actual price basis of these six codes; do not assume or execute price/unit corrections until answered. Existing 63 import remains based on the earlier normalized source and must not be presented as corrected. Group/status labels now localized in the generic catalog editor too (category select + Vietnamese options); screenshot was the older generic editor, whereas current materials route uses MaterialWorkspace. Need user to promote latest DEV for updated runtime. Original stock #N/A stays unknown and TIEU=1 stays reference only, no inventory posting.

SQL Editor import fix: owner reported 42P01 missing chifaa_material_source. Replaced temporary-table staging with a JSON variable scoped inside one atomic DO statement; no cross-statement/session dependency. Regenerated output/CHIFAA_63_VAT_TU_DEV.sql. Existing schema patch does not need rerunning. Added standalone DO regression and reran actual63 import locally; no cloud execution. Ask owner to replace the old query with the full regenerated data file and expect imported_codes=63.

Material catalogue checkpoint (17/11/2026): new MaterialWorkspace matches the supplied table/cards/editor structure, adds conversion settings and real single-material stock counts via snapshot/version. Migration023 adds source metadata and two scoped RPCs (23 migrations, 78 public tables, 28 public RPCs). save_material atomically stores metadata/effective-dated prices; permission/idempotency/version/unit-history guards apply. CurrencyInput and formatVnd preserve exact VND values in material/kiosk/price forms and recipe costs. Source-specific data remains ignored under output/. Owner must run output/CHIFAA_PATCH_MATERIALS_DEV.sql once, then output/CHIFAA_63_VAT_TU_DEV.sql in DEV SQL Editor. Both tested against local PostgreSQL starting from migration020, including replay protection; actual 63 rows yield 63 total / 41 kg / 2 categories / 19 unpriced. Eighteen source zero prices remain unverified, one blank is NULL; three unconfirmed package ratios remain unverified. Source stock is reference metadata, not ledger posting. No cloud SQL executed. Fresh bootstrap must not be rerun. Other unfinished workflows in FEATURE_MATRIX remain unfinished.

Icon alignment fix (17/11/2026): CSS reset had rendered SVG as a separate block in legacy-style action buttons (notably opsdashboard target settings and dashboard links). Shared icon-layout rules keep direct SVG/text actions in a nonwrapping flex row and decorative SVG inline. Browser QA measures icon/text vertical alignment across desktop routes; desktop/mobile overflow checks remain. No backend or business changes.

Topbar controls (17/11/2026): refresh and logout are custom SVG-only buttons with accessible labels/tooltips and pending states. Replaced initials avatar with actual user_roles read through own-user RLS, translated labels (Admin/Kế toán/etc.), no inference from permissions/name/email. Multiple roles retain full tooltip while compact badge truncates on mobile. Portal retained; no SQL or permission changes. Browser checks cover Admin/accountant badges and icon-only controls.

Sidebar refinement (17/11/2026): 300px desktop width, sentence-case visual section labels (original accessible names/menu order retained), aligned SVG/label/chevron rows, quiet flat group styling and a single active treatment. Only the menu scrolls; transparent brand and account identity stay fixed. Account email truncates with a title rather than breaking into fragments. Desktop/tablet/mobile QA checks section-label fit and fixed header/footer while scrolling. No permission, route or database changes.

Feedback/UI checkpoint (17/11/2026): shared loading for query/mutation activity (including refetch), local skeleton/orbit states and route boundaries; direct account/clone/logout/OAuth actions show busy feedback. Shared top-right toast host handles errors/results, deduplicates bursts, keeps actionable errors until dismissed, pauses timed messages on hover/focus, supports mobile/reduced motion and overlays dialogs. Replaced runtime lucide imports, menu markup and decorative glyphs with repository-owned SVG paths; neutralized rainbow stat-icon tiles. Removed redundant demo/development banners; kept field help, pending-module disclosure and financial/permission safeguards. Browser prompt/confirm moved into accessible action dialogs. SQL/RPC permissions, idempotency and schema unchanged. Isolated browser checks include overlapping query/mutation requests, toast lifecycle/deduplication and modal layering. No authenticated cloud UAT or business data writes.

Login redesign (17/11/2026): matched the supplied navy/light split reference using the official logo, Be Vietnam Pro, three capability rows, outlined Google button, security note and mobile layout. Server OAuth action and portal destination validation are unchanged; pending button prevents duplicate submission. Copy accurately describes redirect, without claiming popup or a two-hour session. Scoped access-* CSS does not restyle workspace/portal. npm run verify passed (47 tests, types, lint, production build). scripts/login-design-check.mjs checked the actual production Next page at seven widths (320–1902px), loaded fonts/logo, no horizontal overflow/JS errors, access/OAuth errors, portal target and keyboard focus. Screenshots/report: ignored output/login-design/. OAuth was not submitted; this is not authenticated cloud UAT.

Đối chiếu dự án cũ theo yêu cầu mới: runtime menu đúng src/client/navigation.js + src/shared/schema.js (7 nhóm/37 mục), bỏ nhóm tự thêm Quản trị & tiện ích, Ki-ốt trong Kho, Orders trong Khách hàng, Admin/Nhật ký trong Quản trị hệ thống, tài sản trong Nhập liệu. Cấu hình phụ chuyển thành context tabs; giữ Portal/font. Thêm ActivityLog đọc audit_logs qua RLS/phân trang. Port Ki-ốt migration021: lô từ sales_lines posted, approve/receive/reject/sell/undo, source/version/period guards, quantity locks, ghi sales/debt/receipt/allocation/cash atomic, hoàn tác chặn linked payments, COGS null. 022 sửa 5 probe audit (3 null version, null approval, aggregate plan capacity) và thêm save_catalog bank_accounts với khóa kind khi có lịch sử. 22 migrations/78 bảng/26 RPC. 47 tests + types/TS/lint/build đạt; Chrome fixture 37 menu + 4 configuration routes và 6 mobile/dialog Ki-ốt/quỹ đạt; 15 test tham chiếu legacy trên mock đạt. Không gọi Apps Script/Sheets runtime, không nhập dữ liệu lịch sử, KHÔNG áp SQL cloud từ công cụ. Chạy web npm run db:kiosk-update sinh output/CHIFAA_PATCH_KIOSK_DEV.sql (021+022, SHA256 aef329d3803ccbe5661d5c30b1e3617dd4f482618a759ac7fc660d1829aab3c8). Owner chạy file này trên DEV hiện có, không chạy lại bootstrap. Đã test giữ record hiện có, guard replay và rollback toàn bộ patch. Chưa UAT authenticated/concurrency cloud. Toàn bộ chức năng cũ CHƯA chuyển đủ, đặc biệt NEW/APPEND/CORRECT, nguồn sales UI, tài sản/lương/report/backup/session. Chi tiết docs/standalone/LEGACY_PARITY.md; bằng chứng output/legacy-kiosk-verify.txt, legacy-kiosk-design-check.txt, legacy-reference-workflows-tests.txt.


Kiểm tra toàn hệ thống 17/11/2026: source 8e0151f, 37/37 tests + types/TS/lint/build đạt nhưng chưa đầy đủ chức năng. 16/32 mục phác thảo là bố cục tĩnh; 21/43 đường dẫn nội bộ có component tương tác (không phải tỷ lệ hoàn thành). Probe online đã thấy CSS/font mới, Google bật, 7 bảng và my_access chặn anonymous; admin-invite OPTIONS404 NOT_FOUND. Chưa có phiên authenticated cloud để UAT hoặc xác nhận Admin. Probe PostgreSQL nhúng bổ sung xác nhận 3 RPC bỏ qua expected version null, review_order null approval từ chối thiếu lý do, và 2 đơn 40 phần đều gắn được kế hoạch 50 phần. Chưa sửa runtime/migration/cloud; cần forward migration + regression tests trước nghiệm thu. Báo cáo docs/standalone/SYSTEM_AUDIT_2026-11-17.md, bằng chứng output/system-audit-*.


Nâng cấp trình bày theo yêu cầu mới: Be Vietnam Pro tự phục vụ (400/600/700, dấu tiếng Việt), navy–cam rõ hơn, thang chữ/khoảng cách/card/bảng/form đồng nhất, focus bàn phím, input mobile 16px. Giữ Cổng đặt hàng trên desktop và mobile. 37/37 tests + types/TS/lint/build đạt; Chrome fixture 32 route và 5 màn mobile đạt, xác nhận font thực sự tải. Đây là kiểm tra giao diện cô lập, không phải UAT cloud hoặc chứng nhận chất lượng. Không thay nghiệp vụ, schema hoặc dữ liệu. Chi tiết docs/standalone/UI_REFERENCE.md; log output/ui-polish-verify.txt và ui-polish-build-final.txt.


Giao diện phác thảo: đã áp style gốc có scope, sidebar 5 nhóm/32 mục, bố cục danh mục/tổng quan/công thức và bố cục chờ backend. 37/37 tests, types/TS/lint/build đạt; Chrome fixture kiểm tra 32 route desktop và 5 drawer mobile, không lỗi JavaScript/tràn ngang. Chưa nghiệm thu pixel 100%, chưa UAT authenticated cloud. Các editor kho/sản xuất/kiểm kê vẫn còn khác cấu trúc phác thảo; phân hệ chờ backend khóa thao tác. Chi tiết docs/standalone/UI_REFERENCE.md. Không đổi migration hoặc nhập dữ liệu thật.


## Yêu cầu đang thực hiện — 17/11/2026

Mới nhất — user đã cấu hình Google, screenshot bị /login?reason=access và muốn làm BE. Email Admin được user xác nhận qua async; chỉ lưu email thực trong output/CHIFAA_FIRST_ADMIN_DEV.sql ignored, không hardcode vào migration/runtime. Thêm buildFirstAdminSql + CLI admin:bootstrap (tham số email vị trí tương thích PowerShell/npm), owner-run SQL không public RPC: email Auth duy nhất/đã xác minh, postgres-only, khóa170012, dừng nếu có manager khác hoặc deny override, enabled+admin+audit atomic, replay không trùng. 35/35 tests + types/TS/lint/build đạt output/first-admin-verify.txt; đã sinh file nhưng CHƯA chạy cloud. Probe mới output/online-canonical-status.json: Google true, callback không code307 về canonical/login?reason=oauth, không còn503. Ứng dụng online chính https://chifaa-combine.vercel.app. Hướng dẫn docs/standalone/FIRST_ADMIN.md: user chạy SQL Editor mới rolepostgres, kết quả enabledtrue/roleadmin rồi mở/app. Không chạy lại bootstrap schema, không cần redeploy cho DB role. Chưa có UAT authenticated hoặc toàn hệ thống hoàn tất. Backend nghiệp vụ còn thiếu giữ FEATURE_MATRIX. Thay đổi source lần này chưa push remote; không kích hoạt build không cần thiết cho script bảo trì.

Checkpoint cloud mới: người dùng chạy SQL Editor thấy Success và đã deploy Vercel Ready từ chifaa-next-dev (screenshot source c53dfae). Probe HTTP thực tế: https://chifaa-combine-web.vercel.app trả307 sang https://chifaa-combine.vercel.app; domain chính /login200, /app và /portal307 về/login (anonymous), manifest200, /auth/callback503 vì thiếu NEXT_PUBLIC_APP_URL. Supabase /auth/v1/settings200 báo external.google=false; /rest/v1/materials?select=id&limit=0 trả401/code42501 cho anon (không đọc dòng dữ liệu, schema không còn PGRST205). Chưa login/UAT/RLS authenticated/Admin. Người dùng cần đặt NEXT_PUBLIC_APP_URL=https://chifaa-combine.vercel.app trong Vercel Production rồi Redeploy; cấu hình Supabase Site URL cùngdomain và Redirect URL https://chifaa-combine.vercel.app/auth/callback, bật Google provider và cấp Admin thật. Không chạy lại SQL bootstrap. Evidence output/online-live-status.json và online-canonical-status.json. Không push thay đổi tài liệu này tự kích hoạt build khi chưa cần; runtime không sửa.

Đã push thành công nhánh remote chifaa-next-dev vào origin hiện có, commit abcdf91 (có cả nền tảng Next.js + gói triển khai mới); main remote giữ nguyên. Bước cần người dùng trên Dashboard do không có phiên công cụ: chạy toàn bộ output/CHIFAA_SUPABASE_DEV.sql trên SQL Editor đúng DEV mới, sau đó import nhánh chifaa-next-dev/root web vào Vercel và đặt URL thật. Gói SQL SHA256 9940ff6c325c7654863e6a140f10544e72fc4213aac545c03ddb0ea98cb3da0e, 20 migrations; không có dữ liệu thật. Chưa có URL Vercel hoặc xác nhận SQL cloud chạy thành công.

Ưu tiên mới: người dùng muốn DEV online trên Vercel, không dùng localhost. Đã tự tạo project Supabase DEV; web/.env.local tồn tại, URL/key hợp lệ (không in giá trị), Auth health HTTP 200, REST materials 404/PGRST205: schema chưa cài. Chưa có token/phiên CLI Vercel hoặc Supabase; browser connector không có browser, native helper không kết nối. Đã chuẩn bị web/vercel.json (root Vercel phải là web), .vercelignore và gói SQL một transaction output/CHIFAA_SUPABASE_DEV.sql từ 20 migrations. 33/33 tests + types/TS/lint/build đạt: output/online-deploy-final-verify.txt. Gói SQL dừng khi schema đã tồn tại, test lỗi rollback toàn bộ; chỉ dùng DEV mới. SQL Editor không đăng ký migration history; phải đối chiếu/repair trước db push sau này. Nhánh triển khai dự kiến chifaa-next-dev, origin thanhan10981/CHIFAA-COMBINE. Các bước Dashboard cụ thể: docs/standalone/ONLINE_DEPLOY.md. Chưa chạy SQL cloud, chưa deploy Vercel, chưa Google OAuth/Admin hoặc nhập dữ liệu thật; không coi toàn hệ thống hoàn thành. User đã cho phép triển khai DEV online, không cho phép PROD hoặc nhập dữ liệu lịch sử.

Checkpoint kiểm kê: migration 020 thêm stock_count_snapshot phân trang 50+1, token dạng chuỗi và cùng snapshot PostgreSQL; post_stock_count bắt buộc token, kho nguyên liệu active, vật tư có đơn vị chuẩn, số đếm hữu hạn >=0. Màn hình /app/counts nhập theo trang, không tự coi trống là 0; khóa đổi bộ lọc khi có số chưa lưu, có nút bỏ rõ ràng; giữ nguyên idempotency key khi chưa nhận xác nhận. 20 migrations, 77 bảng, 24 RPC, 31 tests đạt; types/TS/lint/build đạt trong output/standalone-count-verify.txt; test bổ sung 0/replay đạt trong standalone-count-tests-final.txt. Chưa browser/cloud UAT. DEV setup hướng dẫn docs/standalone/SUPABASE_DEV_SETUP.md. Tiếp tục FEATURE_MATRIX, không làm Apps Script và không nhập dữ liệu thật.

Checkpoint P2 đã xác minh: 19 migrations, 77 bảng, 23 RPC và 30/30 tests đạt; sinh types, TypeScript, lint và build đều đạt trong output/standalone-catalog-verify.txt. Migration 019 chặn công bố công thức chứa phiên bản con chưa có hiệu lực. Các số 18/29 trong ghi chú P2 bên dưới là trước test cuối. Người dùng xác nhận chưa có Supabase DEV; tiếp tục phần độc lập, chưa có cloud UAT, deploy hoặc nhập dữ liệu thật.

### P2 bổ sung sau commit nền tảng c48774d

18 migrations,77tables,23RPC,29tests; P2verify/typecheck/lint/build đạt (output/standalone-catalog-verify.txt). UI có7catalog gồm departments/warehouses, form giá/quy đổi có proof và quyềnapprove, RecipeEditor thêm/copyrevision/publish/BOM/cost theo ngày. TiềnVND display bằngBigInt; cost trảchuỗi từSQL. GenericcatalogPATCH chỉgửitrườngđổi, xửlýsố0/null đúng, không yêu cầu xác minh lại khi chỉ sửa tên. APIverified/publication yêu cầuapprove, thử cảJSONboolean/stringTRUE/yes/1 khôngbypass. SI kg↔g/l↔ml vàpackageratio xácminh/inverse dùngchung, không tựsuy density. Mộtcanonicalpricebasis/material/date; ambiguousexistingdata làm migrationfail, không tựxóa. Newreadonlycostpreview sumline roundedVND chỉcho địnhmức, chưacoilàP&Lposted. Revision khôngsửaBOMcũ. Chưa có SupabaseDEV hoặc thêm nghiệp vụ tài chính đã chốt. Tiếp tục FEATURE_MATRIX.

### Checkpoint mới nhất — ưu tiên trước các số cũ bên dưới

- Runtime mới ở web/, PostgreSQL ở supabase/. Root npm dev/build/test/check/verify đã trỏ sang web; legacy:* chỉ để đối chiếu. Không push Apps Script, không dùng workbook runtime, không deploy public, không nhập dữ liệu thật.
- 13 migrations, 77 public tables, 21 public RPC, types sinh từ PostgreSQL catalog. 22/22 tests thực thi PostgreSQL nhúng + domain; typecheck/lint/build Next đạt. Log build/verify output/standalone-verify.txt chứa checkpoint21tests, test mới nhất22tests đã chạy riêng; cần cập nhật log tổng ở checkpoint kế.
- UI hiện có:5catalog có dropdown tham chiếu, Admin checkbox, Portal catalog/submit/history, review orders, production và nhập/xuất nguyên liệu. SQL đã có count/period/payment/manualinterest/attendance. Recipe/finance/count UI, fulfillment/return/kiosk/payroll/reports/strategy còn thiếu; xem docs/standalone/FEATURE_MATRIX.md, không gọi toàn hệ thống xong.
- Bảo mật mới: audit chỉ thấy phân hệ gốc được cấp quyền; lương snapshot tách khỏi chấm công; không ghi đè verified prices hoặc conversions đã có lịch sử. Cache theo user, scope invalidation, kiểm tra lại quyền khi focus/30s, logout xóa RAM/IndexedDB.
- PWA chỉ cache public assets/offline page. IndexedDB whitelist nháp3module, chưa tích hợp editor/sync; không auto-commit đơn/tiền. Import CLI mới chỉ staging UUID/needs_review, chưa đọc đầy đủ lịch sử và chưa apply DB.
- Benchmark RLS tĩnh: p95 cho10.000dòng giảm370,72→13,47ms trên PGlite một connection, không là số cloud/10concurrent. HTTP local smoke5pages+manifest+callback đạt, không phải browserE2E. Evidence output/standalone-*.json.
- User xác nhận chưa có Supabase DEV. Docker/psql/CLI không có; Auth OAuth/Edge/Storage/Realtime/cloud policies/multi-connection/backuprestore chưa được thử. Không xin secret qua chat.
- Đã đọc lại2Excel gốc hash không đổi. Giữ file/business values trong output ignored. Mã/log/benchmark synthetic không dùng thay dữ liệu doanh nghiệp.
- Tiếp tục độc lập theo FEATURE_MATRIX: hoàn thiện recipe UI/versioning, price/admin tools, count/operations; sau đó giao/thu hồi/ki-ốt, finance/payroll, charts/report/import workflow. Các policy tài chính mâu thuẫn giữ blocker trong DECISIONS_REQUIRED, không suy đoán.

Checkpoint mới nhất (ưu tiên đoạn này):11migrations/77publictables (65business),16/16PostgreSQLtests đạt; UI5catalog+Portal order/catalog/history+internalreview+Admincheckbox đã nối RPC. SQL thêm production→inventory/snapshot/count, publishedBOM/cycle, orderpricing/scope/review/schedulekhôngcộngtrùngplan, paymentsallocation/cash, manualinterest, attendanceprivatepay, periodclose/reopen. Storage/Realtimemigration chỉ chạy nếu Supabase schemas/publication tồn tại; PGlite không giả nghiệm thu cloud. UIworkflow production/count/finance/recipe vẫn chưa xong. Generatedtypes đã sinh lại77tables. Chưa có SupabaseDEV, chưa có dữ liệu thật hoặc publicdeploy. FullNexttypecheck/lint/build gần nhất đạt ở12tests; cần chạy lại sau checkpoint tài chính16tests (SQL/typegen) trước commit.

User thay mục tiêu: xây mới toàn bộ theo MASTER_PROMPT_CODEX_VERCEL_SUPABASE.md. Đã đọc đầy đủ file Downloads và lưu web/MASTER_SPEC.md. KHÔNG tiếp tục phát triển/triển khai Apps Script, không nhập lô91 vào Sheets. Mã cũ giữ nguyên làm tư liệu; checkpoint DEV36 phía dưới chỉ lịch sử.

Người dùng xác nhận **chưa có Supabase DEV**. Không có cloud credentials, Docker/psql/Supabase CLI. Không deploy public/production hoặc chuyển dữ liệu thật.

P0/P1 local: web/ Next16.4.6 React19.3.1 TypeScript6.0.2 Tailwind4, SSR Supabase Auth (proxy refresh + getUser + DB my_access), RLS/RBAC deny-by-default, 76bảng từ5migrations (64business), catalog RPC idempotency/version/audit, recipe/BOM SQL, admin permissions RPC/invite Edge source, layout /app /portal và5catalog. Official logo copy assets. Chưa tự gọi các màn hình workflow placeholder là chức năng xong.

Đã chạy6tests PostgreSQL nhúng PGlite qua SET ROLE/auth.uid stub (không phải mock SQL), db types generate76bảng, typecheck/lint/build Next đạt. TS7 latest không tương thích ESLint nên ghimTS6 + ESLint9. Build root config sau đó đã explicit web. Cloud Google OAuth/Realtime/Storage/Edge chưa chạy, singleAdmin chưa bật.

Đọc lại2Excel gốc read-only, SHA256 không đổi; evidence output/legacy-2026-11-17/postgres-source-audit.json. Không import dữ liệu thật. Xem docs/standalone/ARCHITECTURE.md, ERD.md, DATA_MAPPING.md.

Bước tiếp theo: bổ sung và kiểm thử công thức đa tầng/cycle/snapshots, sản xuất→kho/kiểm kê, Portal isolation/order workflow; sinh lại types sau migration. Chạy npm run typecheck/lint/test/build trong web trước checkpoint. Không dừng độc lập vì chưa có cloud; không báo cả6giai đoạn hoàn tất.

## Lịch sử runtime cũ — DEV36

QUAN TRỌNG sau list cuối: ngoài2deployment DEV vừa gán36, deployment từng lịch sử@2 hiện quan sát@35 (không do lệnh update-deployment của task này). Không tự rollback/chạm deployment đó. Chưa biết user đang dùng URL nào; đã hỏi qua async để đối chiếu chính xác. Nếu user dùng link thứ ba35, chưa có RPC-v2 trên link đó. Không tiếp tục yêu cầu refresh/đăng nhập mù; xác định URL rồi cập nhật đúng deployment khi thuộc DEV được user xác nhận. Danh sách bằng chứng rpc-v2-final-deployments.txt; không tuyên bố lịch sử@2 còn nguyên ở thời điểm này.

RPC-v2 đã lên hai DEV hiện có@36. Đọc lại5file khớp dist/manifest semantic; quyền/schema/URL không đổi.290tests/syntax91/build và mock91bản ghi/154effects/0stock đạt. Evidence output/rpc-v2-tests.txt, output/chifaa-dev/remote-rpc-v2-version36/source, rpc-v2-final-deployments.txt. Chưa nghiệm thu chữ ký Google, chưa nhập dữ liệu. Nếu người dùng còn lỗi, đọc thông báo mới “RPC v2; nội dung khớp/đã thay đổi”; nếu vẫn thông báo cũ không có RPC, chưa xác nhận client/backend36. Không yêu cầu đổi dữ liệu vì lỗi HMAC. Candidate35 bên dưới là lịch sử.

RPC-v2 candidate: người dùng vẫn nhận AUTH chữ ký sau35; không coi wire34 đã sửa thành công. V2 ký chuỗi ASCII có prefix/version (trước đây chỉ escape wire, canonical message vẫn Unicode), backend yêu cầu Utilities.Charset.UTF_8 rõ ràng. V1 client cũ vẫn được kiểm tra như trước. Maintenance kèm checksum chỉ để thông báo nội dung khớp/thay đổi khi HMAC lỗi; checksum tuyệt đối không thay thế xác thực, không trả giá trịhash/secret.290tests/syntax91/build đạt, test payload tiếng Việt >500k kýASCII, client→GASmock lô91/154effects/0stock. Chưa xác định nguyên nhân gốc hosted; cần thông báo lỗi v2 nếu còn lỗi để tách biến đổi nội dung/khóa phiên. Đang rollout, backup mã35: output/chifaa-dev/remote-before-rpc-v2/source. Chưa đọc/ghi/import dữ liệu Google.

EXCEL-ASSET đã triển khai hai deployment DEV hiện có@35. Đọc lại đủ5file35 khớp dist, manifest/quyền không đổi;288tests/syntax91/build đạt. Chỉ sửa cách đọc raw thư viện Excel ở publicAsset_, không sửa dữ liệu hay tệp nguồn/JSON nhập. Evidence output/excel-asset-tests.txt, output/chifaa-dev/remote-excel-asset-version35/source, excel-asset-final-deployments.txt. Người dùng tải lại trang rồi bấm Tải mẫu Excel; chưa tuyên bố download Google browser đã thử. Các checkpoint candidate/34 bên dưới là lịch sử.

EXCEL-ASSET candidate: lỗi người dùng tải mẫu trả “HTML không đúng định dạng” kèm nguyên ExcelJS. publicAsset_ từng dùng createHtmlOutputFromFile().getContent() cho raw JavaScript. Đổi sang createTemplateFromFile().getRawContent(), không evaluate template/không parse HTML, giữ nguyên nội dung và hash thư viện. Tests/excel.test.mjs mô phỏng HtmlOutput từ chối raw JS và kiểm thử endpoint→hash→chạy browser bundle thật→tạo sheet Nhap_lieu.288tests/syntax91/build đạt. Đang rollout DEV; chưa xác nhận download thực tế trên trình duyệt, không chạm dữ liệu Sheets. Backup mã34: output/chifaa-dev/remote-before-excel-asset/source.

RPC-WIRE đã lên hai deployment DEV hiện có@34. Đọc lại đủ5file phiên bản34 khớp dist, manifest so semantic; không thay quyền/URL/schema.287localtests/syntax91/build/bundleparse đạt. Evidence output/rpc-wire-tests.txt, output/legacy-2026-11-17/rpc-wire-verification.json, output/chifaa-dev/remote-rpc-wire-version34/source và rpc-wire-final-deployments.txt. Chưa kiểm chứng sửa lỗi chữ ký trên trình duyệt Google; người dùng cần tải lại trang và chọn lại tệp để preview. Chưa nhập/đọc/backup dữ liệu Google; preview154effects tương ứng91bản ghi +63provenance, không được gọi154bản ghi nghiệp vụ.

RPC-WIRE candidate: ảnh preview lỗi AUTH chữ ký. src/client/rpc.js gửi yêu cầu đã ký thành chuỗi JSON ASCII, src/server/api.js parse/validate trước authenticate/verify; vẫn hỗ trợ object client cũ, không bỏ chữ ký/nonce. 287tests/syntax91/build/bundleparse đạt; test mới tests/rpc-wire.test.mjs. Lô91bản ghi đã chạy client ký→server preview/apply trong mock,154effects/0stock. Không tái hiện hosted nguyên nhân gốc, không tuyên bố đã sửa thành công trên Google trước người dùng thử lại. Backup mã DEV33 tại output/chifaa-dev/remote-before-rpc-wire/source khớp33; đang push/rollout. Dữ liệu nghiệp vụ đích vẫn chưa đọc/ghi/backup/import.

Checkpoint kết nối nhập DEV: người dùng đã xác nhận kết nối Google Drive; plugin đã báo installed=true và skill Google Drive/Sheets đã xuất hiện. Tuy nhiên danh sách công cụ của phiên tiếp tục vẫn không có thao tác Drive/Sheets; Codex document sessions surface=sheets trả executors=[] (không có phiên). Không yêu cầu người dùng kết nối lại hoặc tiếp tục tải lại chỉ dựa trên giả định. Chưa đọc dữ liệu đích, chưa tạo backup Google và chưa nhập bất kỳ bản ghi nào. Lô hiện tại vẫn là output/legacy-2026-11-17/05-lo-nhap-ro-rang.json (91 bản ghi); đường ứng dụng: Admin → Nhật ký & đồng bộ → Nhập dữ liệu cũ có xem trước. Chỉ preview khi chưa đối chiếu trùng ID và tên/mã trên dữ liệu đích; không coi preview sạch là đã nhập hoặc đã loại mọi trùng ngữ nghĩa.

Đã triển khai unitsystem source da46387 trên cả2DEV@33; readback đủ5file khớp (manifest so semantic),285tests/syntax90/build/bundleparse đạt. Evidence output/chifaa-dev/unit-system-version33-readback.json và unit-system-final-deployments.txt; lịch sử@2 không đổi. Không chạy import/setup hoặc thay dữ liệu/ACL Google. Mở docs/UNIT_SYSTEM.md trước; checkpoint candidate/DEV32 phía dưới là lịch sử. Không rollback mở ghi bằng32 khi đã dùng pricebasis mới vì code cũ bỏ qua metadata giá.

Checkpoint đơn vị: user chốt quy cách khác cơ sở giá và ngưỡng trống chưa thiết lập. Đã tìm và đọc2workbook Excel gốc tại Downloads, hashkhôngđổi; metadata/formula/source evidence riêng trong output. Candidate unitsystem285tests/syntax90/build/bundle đạt, chuẩn bị triển khai sau khi backup/readback. Lô91bản ghi/154effects/63provenance mới chỉ applymock, chưa ghi Google. Mở docs/UNIT_SYSTEM.md và output/legacy-2026-11-17/KET_QUA_CHUAN_HOA.md; không dùng lại lô57cũ. Mã ứng dụng vật tư cho blankconversion/minimum nhưng giữ nguyên header, provenance ở_Workflows. Google/visual/ACL UAT vẫn chờ.

Checkpoint nhập mới nhất: đã nhận63vật tư, nối37/37mã công thức. Lô57bản ghi rõ ràng gồm11điểm/11món/33vật tư/2công thức;30vật tư/16nhóm công thức giữ staging chờ quy cách/ngưỡng.279local tests/syntax87; preview/apply lô thật chỉ trong mock, **chưa đọc/ghi Google**. DEV32 không đổi. Chi tiết docs/LEGACY_IMPORT_2026-11-17.md và output/legacy-2026-11-17/README.md. Câu hỏi quy cách đã gửi; Google Drive chưa có xác nhận kết nối. Không lẫn checkpoint276bên dưới với trạng thái nguồn mới.

Checkpoint mới: chuẩn bị dữ liệu cũ theo yêu cầu người dùng, **chưa nhập Google**. Lô11điểm/11món, staging18nhóm/92dòng; thiếu danh mục vật tư và kết nối thao tác.276local tests/syntax85; mã ứng dụng đang chạy vẫn bản32 với273tests tại thời điểm release. Mở [LEGACY_IMPORT_2026-11-17.md](docs/LEGACY_IMPORT_2026-11-17.md) trước khi tiếp tục. Dữ liệu riêng lưu `output/legacy-2026-11-17/`, không commit. Google Drive đã gợi ý, chưa xác nhận cài/kết nối; CUA vẫn không có browser. Chưa đọc/ghi/backup dữ liệu đích.

Đã tiếp tục master M00–M09, không viết lại ứng dụng. Hai deployment DEV hiện có@32; readback đủ5file khớp, lịch sử@2 không đổi. Source ứng dụng chốt tại7f3bf88; các commit M01–M09 trước đó giữ từng checkpoint.

273/273 kiểm thử local, syntax83, build và bundle parse đạt. Xem [bàn giao hiện tại](docs/MASTER_RESULT_2026-11-17.md), [ma trận](REQUIREMENT_MATRIX.md), [cổng còn chờ](DECISIONS_REQUIRED.md). Kiosk, entry preview/correction, liên kết đơn, kiểm tra nguồn/schema/backup và bảo mật phiên đã có backend/UI/tests. Không thay dữ liệu/ACL/trigger/tài nguyên Google nghiệp vụ hoặc hai workbook gốc.

Google UAT chưa đạt: CUA trả không có browser/app; thử kết nối Web App nhận `No browser is available`. Không tự báo đã thử Admin/kế toán thật, popup, ACL, Drive restore hay tải đồng thời. Bước tiếp theo cần browser/tài khoản Google và nguồn/policy ở DECISIONS_REQUIRED; không bật kế toán chính thức.

Evidence local: output/master-m08-tests.txt; output/master-benchmark-final.json; output/data-loading-master-final.json; output/performance-client.json. Evidence deploy: output/chifaa-dev/master-version32-readback.json, master-final-deployments.txt. Bảo toàn mọi file dirty/untracked có sẵn ngoài task.

M09: chặn suy giá vốn/lợi nhuận thiếu nguồn thành0, batch cấu hình theo RPC; poll60giây khi trang hiện và kiểm tra khi quay lại sau15giây. Phiên/nonce/khóa ghi/phiên bản vẫn đọc mới. Chi tiết docs/MASTER_M09_2026-11-17.md. Pending write còn trong RAM; hard reload trước ACK cần đối soát request/journal, chưa có durable business outbox.

Rollback có điều kiện: đọc DEPLOYMENT_GUIDE; code28 chưa hiểu đầy đủ ledger29/30 nên phải dừng ghi và đối soát tương thích trước, không xóa lịch sử.

## Lịch sử các phiên trước (các số version dưới đây là lịch sử)

## Logic completeness audit - no deployment - 2026-11-16

User asked to inspect remaining missing logic. Audited current v14 source, shared domain/schema, all36 routes, sidebar access mapping, mutation journal, maintenance/Portal wiring and existing draft-parity/tasks docs. No application business logic changes, live Google reads/writes, account changes or new deployment in this turn; live DEV stays14.

Added scripts/audit-logic.mjs, a LOCAL MOCK ONLY diagnostic using tests/gas-mock.mjs and domain helpers. Run node scripts/audit-logic.mjs -> output/logic-audit-evidence.json. Confirmed: (L01) same employee/day shifts07-12 and08-13 both accepted, payroll10hours versus elapsed union6; (L02) no attendance but report completeness complete-inputs and profit98 with sxHours null; (L03) changing current recipe quantity1->2 changes old-day COGS2->4; (L04) principal100 repayment150 accepted, remaining -50. Overpayment needs an explicit business rule, not an assumed accounting treatment. Also confirmed annualRate0 versus .3 produces identical finance output (no interest calculation at all), production does not affect stock balance absent separate stock movements, and financial-page policies omit cash while renderRecords gates all loans/debts/assets summaries on state.data.cash (L05, static source-confirmed wiring issue; assets depreciation should not require cash).

Created detailed Vietnamese docs/LOGIC_AUDIT_2026-11-16.md with priorities, code anchors, examples and partial features: no real day/production closing/reopen lock; no automatic production stock effects/stocktake adjustment; no kiosk return transfer/re-sale ledger; no loan interest/schedule or interest/depreciation in profit; oldDebtPaid not allocated to debt balances; dashboard/plans.fixedCost/strategy/payslip/month-close gaps; Portal catalog publish/import helpers are manual (not installed by trigger installer), no status writeback/customer lookup; no server pagination (5000row hard stop) or full print templates. Import/backup/restore/scan have backend helpers but incomplete operator UI/real Google UAT, not zero logic.

Full121 existing tests still pass, syntax34 passes; these newly reproduced cases were NOT covered, so do not claim tests imply full business acceptance. No failing regression assertions added to normal suite; audit script records observed behavior for future fixes. Next fixes should add failing-before/passing-after regression cases. Corrected stale docs: parity no longer falsely says loan interest exists; Admin live screenshot confirmed but two-account Google/ACL pending; TASKS updated cache/session storage/browser/test/deployment statuses; MAPPING cross-links audit and corrects storage history; NGHIEM_THU adds required fixes and current same-Admin replacement rule. CHANGELOG marks audit only. No production or financial rules changed. Prioritize L01-L03, then L04-L05, then closing/stock/returns/debt and financial rules with explicit acceptance cases.

## Sidebar checkbox permission editor - deployed version 14 - 2026-11-16

User requested checkbox access selection matching sidebar instead of JSON. Added shared access.js page-to-data dependency/action policy and client permissions.js picker. All36 sidebar pages are represented in existing nav groups, with per-page Xem, applicable create/update/delete/approve-reverse/export actions, whole-group selection and explicit source-data read list before Save. Immutable ledgers omit update/delete; approval appears only for orders/immutable reversal. Module actions are shared across aliases and reflected in all selected same-module rows; page visibility remains individually selectable. Admin role visibly grants/disables all controls; system pages remain Admin-only. Selecting report/form pages adds only enumerated source/reference read modules, displayed before saving. No all-workbook grant or Editor sharing.

Replaced JSON textarea in renderAdmin with existing-account selector, email/role/enabled fields, picker, reset/new-account control and edit buttons. Existing account selection loads boxes, locks email and saves structured permissions; table shows human-readable selected pages instead of JSON. Responsive checkbox layouts, summary wrapping, sticky save controls. New accounts default to no grants; role accountant alone does not grant broad data. No live accounts created/modified by agent; tests use VM mock accounts.

Kept _Users schema/columns unchanged. Optional reserved permissions._routes stores selected page IDs. Server save validation rejects unknown/duplicate page IDs, invalid actions/modules and system pages for non-Admin roles. Bootstrap returns explicit _routes metadata alongside module actions. Current session/signature/replay/user/module/action checks still authorize every RPC; _routes filters nav and blocks unselected page renders/direct hash navigation in client, NOT a replacement for backend module-level data authorization or row/column security. Source reads are legitimate module grants (raw authorized rows can still be inspected by that user), disclosed in UI. Existing rows without _routes retain prior behavior until edited/saved; editor derives compatible legacy choices without silently enabling reports needing unread tables. Permissions/stamp-based cache invalidation and permissionVersion sync handle changes. No workbook migration or setup required.

Validation: full121 tests pass, syntax33, build pass. Added3 UI tests saving typed checkbox grants, exact sidebar page restriction, shared action/group behavior, legacy loading, existing account edit/removal;3 shared/server policy tests validate source dependencies, restricted/legacy route behavior, forged metadata/action rejection, accountant unable to read employee data/health or elevate itself. Existing replay/revocation/Admin/session/cache tests pass. Reviewed local headless desktop and narrow screenshots output/permissions-desktop.png and output/permissions-mobile.png. Actual two-Google-account hosted UAT remains pending.

Remote backup output/chifaa-dev/remote-before-permission-picker/source matched verified version13; no intervening edits. Push4 completed, created version14, pulled readback to output/chifaa-dev/remote-permission-picker-version14/source and verified all4 files match local build (manifest semantic). Both existing callback and app DEV deployments updated to @14; each CLI confirmed. Historical separate v2 unchanged. No production, workbook rows or Drive ACL touched. Added docs/PHAN_QUYEN.md and AUTH_DEV.md cross-reference. User reloads current link, chooses/creates account, ticks pages/actions, reviews source data list and clicks Save. Broader feature parity and live permission UAT remain pending.

## Polished login and dedicated boot screen - deployed version 13 - 2026-11-16

User requested nicer login and a loading screen instead of flashing login on reload. Added static #boot visible in initial HTML, with original transparent logo, navy gradient, animated progress rail/spinner, live status and Retry button. #login starts hidden; workspace stays hidden until signed bootstrap succeeds. prepareLogin(resume:true) shows boot through connection, IndexedDB restoration and data loading. Network/config failures show a boot error and Retry there rather than displaying login. No valid saved session/expired/revoked authentication leads to login; successful restored bootstrap mounts workspace and hides boot without showing login. Fresh Google verification also uses boot during bootstrap. No artificial delays; no private cached business data displayed before server authorization.

Refined login layout: original navy/orange identity, subtle background rings, white rounded card, greeting, account badge, improved Google action button, concise access/2-hour session note, responsive compact hero. Shared RPC indicator suppressed while boot is visible to avoid duplicate progress. Backend/auth policies, saved-session scope, Google popup and workbook access unchanged. Portal inherits shared CSS/RPC only, has no boot element and retains its normal progress behavior.

115 tests pass (new initial-HTML hidden-login and pending-restoration no-flash tests; network-error test asserts boot/Retry remains visible), syntax30 and build pass. Headless Chrome local desktop login/boot and narrow layout screenshots inspected: output/login-design-desktop.png, output/boot-design-desktop.png, output/login-design-mobile.png. Final CSS additionally adds a persistent status spinner; screenshots precede that CSS-only addition. Actual hosted Google browser reload/closure and two-account UAT remain pending.

Backed up remote to output/chifaa-dev/remote-before-auth-polish/source; matched version12, backend identical to local. Push4 completed, created version13, pulled into output/chifaa-dev/remote-auth-polish-version13/source and verified all4 build files match (manifest semantic). Both original callback and newer app DEV URLs updated to @13; each CLI confirmed. Historical v2 untouched. No workbook content/ACL/production changes. SESSION_RESTORE.md updated. User only needs reload existing URL; no file copy or OAuth configuration required.

## Compact Google OAuth popup - deployed version 12 - 2026-11-16

User asked why login opens a new tab instead of a small window that closes. Confirmed the normal click handler used two-argument window.open about:blank/_blank, which requests default browser tab behavior. Changed normal click to window.open with popup=yes, width520/height680 constrained to available screen dimensions, centered using screen work-area offsets, resizable/scrollable. Still synchronously opens on direct user click, nulls opener BEFORE Google navigation, holds only close handle, preserves noopener link fallback when blocked and modifier-click browser behavior. Existing pending guard prevents duplicate popup opening. Successful signed bootstrap still triggers close attempt; callback also keeps its existing best-effort close. No claim that Google/browser COOP or iframe policy can be overridden; actual Google-popup auto-close UAT is still pending, and previous user screenshots proved auto-close failures with old tab mode.

Updated login status copy and AUTH_DEV.md API reference. 113 tests pass, syntax30 and build pass. Updated existing popup test to assert requested dimensions/features, detached opener, close-after-bootstrap only; added blocked-popup fallback/repeated-click test. No backend, Portal, permissions, storage or workbook changes this turn. Did not force logout to test on user's active Google account.

Backed up remote to output/chifaa-dev/remote-before-login-popup/source; matched verified version11 and confirmed backend/Portal unchanged. Push4 completed before create-version12. Pulled version12 into output/chifaa-dev/remote-login-popup-version12/source, verified all4 build files match (manifest semantic), updated BOTH existing callback/app DEV deployments to @12, each CLI confirmed. Historical v2 untouched. User reloads existing app; next required Google login requests compact popup. Existing valid remembered sessions continue restoring normally. Google-hosted popup placement/closure on user's browser and two-account permission UAT remain pending.

## Restore active session on reload - deployed version 11 - 2026-11-16

User explicitly rejected losing login on F5. Replaced the earlier RAM-only credential decision with scoped IndexedDB storage of exactly {token, key, expires}: opaque APPLICATION session ID, non-exportable HMAC CryptoKey and original two-hour expiry. Raw signing-key string is discarded after import. No Google token/Client Secret, email, permissions, business rows or form values are persisted. Added src/client/session-store.js to builds (including Portal shared RPC dependency) and client test loaders. oauthStart response now includes public sessionScope hash of callback URL + workbook; no secret/config fingerprint exposed.

Startup prepares the existing OAuth flow then attempts local restoration once. It validates expiry/key properties and key usability, sends a freshly signed bootstrap, and mounts only after server validates current session/user/permissions/signature/nonce. No new session issuance or lifetime extension on reload, one-Admin rule unchanged. Invalid/revoked/disabled/expired restoration clears stored credentials and offers Google login. Network failure preserves credentials for Retry. Logout revokes server session then clears local entry. If storage is unavailable, login still works but shows a notice that reload needs login. Browser-blocked/cleared storage or changed Google iframe origin/partition can still prevent restoration. Do NOT claim hosted iframe UAT completed.

Validation: 112/112 automated tests, syntax30, build pass. New tests cover actual application reload flow with structured-cloned non-exportable key, same Admin session count, logout deletion, disabled/expired/revoked rejection, copied ID rejection, accountant permission changes and temporary network retry. Real Chrome headless isolated local profile + CDP Page.reload passed IndexedDB key recovery, HMAC sign32bytes, raw export rejection and deletion. Evidence output/session-persistence-browser-result.json. Initial virtual-time --dump-dom attempts were inconclusive (PASS string appeared only in script text) and are NOT evidence. Confirmed via real CDP test instead. Google-hosted iframe on user's actual browser remains to test: sign in once after update, then F5 same URL. CacheService server signing-key eviction still fails closed by design.

Remote backup output/chifaa-dev/remote-before-session-restore/source matched verified version10 in all4 files (manifest semantic). Push4 completed before creating version11. Pulled version11 to output/chifaa-dev/remote-session-restore-version11/source and confirmed all4 local build files match exactly (manifest semantic). Both original callback URL and newer app URL updated to @11; each deployment command confirmed. Historical separate v2 unchanged. No production, workbook rows or Drive ACL changes. Docs AUTH_DEV.md/PERFORMANCE.md corrected and SESSION_RESTORE.md added; login note updated. Earlier RAM-only statements below are historical and superseded by this section. Full feature parity, Google two-account UAT and actual Google latency measurements remain pending.

## Performance and loading feedback - deployed version 10 - 2026-11-16

User requested faster cached navigation and visible loading instead of blank screens. Implemented scoped ScriptCache bootstrap snapshot (30 seconds), keyed by workbook/stamp/accounting approval/current email/role/permissions/version. Fresh session/signature/replay/current _Users verification remains mandatory BEFORE cache access. Manual refresh passes force=true; writes bump stamp; concurrent-write snapshots are not cached. Conservative under-90KB bound; oversized/cache failure/corruption/eviction falls back to Sheets. Browser business data and keys remain RAM-only. Reopen still requires Google verification.

Added shared RPC progress indicator (reference-counted across concurrent requests) for internal/Portal operations; login progress, dialog save spinner, disabled/spinning refresh button, admin/health skeletons, stale route generation guards and bootstrap session-change rejection. Existing data remains visible during refresh. Prevented overlapping background sync and skipped foreground requests. Improved duplicate-ID validation to frequency maps. Batched expired nonce row deletion while preserving every live replay guard under existing lock. No financial rules, workbook data, ACL or authentication scope changed. See docs/PERFORMANCE.md.

Validation: 107 tests pass (9 new cache/loading/concurrency tests), syntax29 and build pass. Mocked warm bootstrap avoids17 business table reads; not a measured real Google speedup. Local headless Chrome loading/skeleton screenshot output/performance-loading.png inspected. Real Admin/accountant Google latency/UAT not performed. Prior BUSY root cause is not proven resolved.

Remote backed up to output/chifaa-dev/remote-before-performance/source; backend matched preexisting version8 and manifest matched. Push4 files completed. Version9 was mistakenly created before asynchronous push completion and contained prior code; original callback deployment briefly pointed to that old-content version. Corrected by creating version10 AFTER confirmed push, pulling version10 and comparing all4 files exactly (manifest semantically) with local dist. Readback is in output/chifaa-dev/remote-performance-version9/source (directory name retained, now contains verified VERSION10). Updated BOTH original callback deployment and newer app URL to @10; each CLI confirmed. Historical separate v2 unchanged. User reloads existing link; no manual copy of4 files needed. No production touched. Full feature parity and two-account Drive/RBAC UAT remain pending.

## Original Chifaa logo background removal - deployed version 8 - 2026-11-16

User supplies C:/Users/MSI-BRAVO/Downloads/logo-chia.jpg (actual filename has Vietnamese accents, recorded correctly in docs/LOGO.md) as the authoritative original: orange flame/food box/Chifaa, NO silver inner flame. Applied imagegen skill with built-in image_gen (background-extraction, transparent_background=true) after viewing the local original. Two generated candidates; selected exec-4957039e-4560-4fd5-8051-6a5a12bd0a9e.png from generated_images/01a1de83-aacd-7b92-899b-73d054bd3380. Copied into assets/logo-chifaa-original-transparent-v4.png (1254x1254 RGBA, 604477 bytes), preserved original JPG byte-for-byte as assets/logo-chifaa-original-20261116.jpg. Prior navy/silver assets retained only as history, not build inputs. No Python image editing; Pillow used only for alpha inspection. Selected PNG has full alpha range; low-alpha color noise visible in raw transparent preview is not visible at UI scale in the browser review.

Updated scripts/build.mjs to embed new shared asset in login/sidebar/Portal and preview drafts; removed colored logo background/corner clipping. Updated Portal image presentation, shared CSS, README and docs/LOGO.md with exact built-in prompt/mode/provenance. create-workbook.py points future generated templates to new asset; did NOT regenerate/overwrite existing workbook template or change live Sheets. Source draft preserved unchanged. Build passed and original draft scripts verified unchanged by build; syntax check28 JS pass. Verified new PNG embedded in all rendered outputs and no unresolved __LOGO__. Browser headless isolated local review output/logo-background-review.png inspected on navy and white backgrounds.

Backed up remote into output/chifaa-dev/remote-before-original-logo/source. Comparison asserted remote backend and manifest unchanged and both HTML diffs limited to PNG and logo CSS/presentation. Pushed all4 files, created version8 and deployed BOTH original callback URL and newer app URL to @8; both CLI deploy commands confirmed. URLs unchanged; separate historical v2 deployment untouched. No auth/business/RBAC changes. User should reload app to see corrected logo. No live Google Sheets content changed.

## Admin reconnect fix - deployed version 7 - 2026-11-16

User closed original tab without logout, lost RAM session key, reopened app and received SESSION because the old server Admin session remained active. Implemented private issueSession_ option replaceOwnAdminSession (default false), enabled ONLY by oauthFinish_ after a fresh verified browser-bound flow. Same email + unchanged Google subject may revoke its prior active sessions and remove cached signing keys, audit SESSION_REPLACED, then issue the new session under existing lock. Different active Admin account still blocks; never trust a client flag to bypass verification. Opening/reloading still requires Google verification because browser auth remains RAM-only. Added explanatory login note.

Targeted OAuth/security 28/28 and full suite 98/98 pass; syntax 28 files pass; build passed. Tests cover reopen without logout, old signed request rejection/key eviction, one-active invariant, pending flow/wrong browser proof/wrong subject and different Admin protection. Previous attempt paused when automatic approval review failed due usage limit; push did not execute then. User explicitly requested continuation twice. On resume, compared manifest semantically: settings identical, only key order/formatting differed (prior string assertion was overly strict). Pulled fresh backup output/chifaa-dev/remote-before-reconnect-resume/source, all four match pre-fix snapshot; no user edits overwritten. Push completed with all four files. Created version 7 and updated BOTH original callback deployment AKfycbx_NcR_tnpyUaPEYLo0HVYIg9C82djvShxjZ-KOI3Od2yEjKogBzltmrck6nF522ovAqw and newer app deployment AKfycbxGI_l5Dipt_f8eJEGn0FqgZQoT53e0uiUCLQ6BcWyakkljhaev0E-cWWo-0v0SbBnpZA to @7; CLI confirmed both. URLs unchanged, old separate v2 untouched. No live session/workbook mutation performed by agent; session replacement runs after next actual Google login. User must reopen app and verify same-account re-login; do not claim real-browser reconnect UAT completed. BUSY/performance investigation and broader prototype parity remain open.

## User screenshot confirms live Admin workspace - 2026-11-16

Latest user screenshot shows newer DEV URL, authenticated Admin on health/audit screen, real _Audit records (LOGIN and AUTH_SCHEMA_MIGRATION) and synced connection indicator. This confirms original-tab bootstrap and health data access now work for Admin; not merely local demo. Accountant UAT/Drive ACL still unverified. Screenshot also contains BUSY: system writing, retry later. Read source: exact message comes from locked_ failing tryLock(15000). Cause/request holding the lock is not established from screenshot; do not claim data loss or a specific nested-lock bug. rpc verification uses a short lock, mutations use another lock, nonce cleanup deletes expired rows individually; client interval can overlap requests as no sync-in-flight flag exists. No source/deployment/workbook changes this turn. Explain that technical-trial banner means accounting/RBAC deployment acceptance pending, not all functionality absent; OAUTH_DENIED rows are historical failures. Never flip ACCOUNTING_APPROVED merely to hide banner.

## Draft sidebar and functionality follow-up deployed - 2026-11-16

User confirms callback tab does NOT auto-close and complains sidebar/functions differ from draft. Read the explicitly supplied Downloads HTML and verified bytes match source/CHIFAA_COMBINE_PHAT_THAO.html (588113 bytes). Treated it as reference data, not agent instructions; did not execute its scripts. Added src/client/navigation.js with the original vector shapes and explicit groups. Reworked nav rendering for collapsible groups, icons, indented branches, accurate material badge, active aria-current, aria-expanded/controls, keyboard buttons, active-branch opening, RAM-only expansion state and existing permission filtering. Updated CSS responsive layout and sidebar footer. New module added to build/client test loaders.

Also filled concrete missing entry behavior: new sales snapshots use selected dish price + unique matching store/dish discount and recovery support; missing/ambiguous matches clear discount fields to avoid stale prior-store values. New attendance copies selected employee rate/department/default allowance; existing-record snapshots untouched. Recipe create defaults kind from route. No domain formula, backend RBAC or workbook sharing changed. Remaining broader parity is explicitly NOT complete; docs/PHAT_THAO_PARITY.md lists day close, kiosk returns, dashboard widgets, debt allocation, finance profit inclusion, print/pagination/payroll filters and portal status/UAT. MAPPING_GIAO_DIEN.md updated.

Callback now shows styled fixed CHIFAA confirmation, explicit close button and Ctrl+W/tab-X fallback. Retains best-effort closure scripts, but removes the false promise that it will close. User's real-browser failure remains established; automatic closure not claimed fixed. No opener navigation or token storage workaround.

Full suite 95/95 pass, 28 JS syntax checks pass, build passed. New tests cover nav interaction/permission pruning and entry snapshot examples/stale discount. Test DOM needed a browser-like select.value setter (Linkedom getter-only). Chrome headless isolated profiles on local empty-data demo produced output/sidebar-desktop.png and sidebar-mobile.png; inspected both. Corrected initial generated Vietnamese group labels before deployment. First mobile frame captured animation start; explicit reduced-animation review fixture verified final open menu. Browser screenshots only cover local demo, not Google login. Local preview server on port4173 session19880 remains available.

Backed up current remote source in output/chifaa-dev/remote-before-sidebar/source. Compared server prefix/suffix: remote differs only in callback presentation; manifest unchanged. Pushed4 files, created version6 and deployed BOTH known active DEV URLs (original AKfycbx_NcR_tnpyUaPEYLo0HVYIg9C82djvShxjZ-KOI3Od2yEjKogBzltmrck6nF522ovAqw and newer AKfycbxGI_l5Dipt_f8eJEGn0FqgZQoT53e0uiUCLQ6BcWyakkljhaev0E-cWWo-0v0SbBnpZA) to @6, CLI confirmed. Separate old v2 deployment untouched. No direct workbook changes or real-account sign-ins by agent this turn. Need user to refresh/open app, verify sidebar and Admin bootstrap, then accountant UAT/ACL. Do not call all32 prototype pages functionally complete.

## Auto-close login and nonce-table migration deployed - 2026-11-16

User screenshot confirms Google verification now succeeds; original CHIFAA tab fails bootstrap with CONFIG missing _AuthRequests. User requests automatic callback-tab closure. Implemented synchronous blank popup opening on normal click, opener=null before navigating Google, RAM-only close handle, duplicate-click suppression and fallback to original noopener link if popup blocked. Verified callback includes fixed script attempting window.top.close after 700ms; original tab also closes its saved handle only after signed bootstrap/mount. Error callback does not auto-close. Browser policies/COOP/modifier-clicks can still require manual closure; real-browser closure not yet observed. No postMessage or token/identity in HTML.

Added private ensureAuthRequests_ invoked after verified identity/allowlist at session issuance under lock: guarded DEV only, Admin may create missing protected ledger with exact headers; wrong existing schema rejected; one-time creation revokes old incomplete active sessions and audits AUTH_SCHEMA_MIGRATION before normal single-Admin enforcement. No business data or _Users permissions changed. Tests cover migration, prior-session replacement, business-data preservation, bad headers, staff denial and popup opener/navigation/closure ordering. Full suite 93/93 pass; syntax 27 files pass; build passed.

Read-only deployment inventory found a NEW user-created DEV URL (deployment AKfycbxGI_l5Dipt_f8eJEGn0FqgZQoT53e0uiUCLQ6BcWyakkljhaev0E-cWWo-0v0SbBnpZA) at v4 matching the screenshot; original callback URL was v3. Pulled a backup to output/chifaa-dev/remote-before-autoclose/source; all four remote files matched the prior local build, so no user edits overwritten. Pushed 4 files; created version 5; updated BOTH original callback deployment AKfycbx_NcR_tnpyUaPEYLo0HVYIg9C82djvShxjZ-KOI3Od2yEjKogBzltmrck6nF522ovAqw AND the new screenshot deployment to @5; both CLI commands confirmed. Separate v2 deployment untouched. No direct workbook operations performed by agent; migration executes on next verified Admin login. User should close old tabs, reopen app URL and login fresh; no manual file copying/redeployment. Need real Admin bootstrap and auto-close observation plus accountant UAT/Drive ACL checks.

## Live diagnostic received - 2026-11-16

User screenshot confirms version 3 returns OAUTH_TOKEN_INVALID_CLIENT. Google token endpoint rejects confidential OAuth client authentication; this is before UserInfo/_Users/session issuance, not module RBAC. Next action is user checking/replacing the matching Web application Client ID + active Client Secret in Script Properties from the same Cloud OAuth client, no surrounding quotes/whitespace; secret previously exposed must be replaced. Do not request or log secret values. Save properties and start a fresh flow; no code redeploy required for property changes. No successful live login/UAT yet.

## Safe OAuth diagnostics deployed - 2026-11-16

User completed account selection but callback still failed. No root cause established yet. Implemented allowlisted diagnostics in src/server/oauth.js: token exchange known OAuth errors, fetch stage, UserInfo, identity, domain and _Users. Callback HTML and original-tab failure now show only safe codes; raw provider text/credentials remain hidden. Added regression coverage for invalid_client, invalid_grant, redirect mismatch, unknown response redaction, UserInfo rejection and allowlist rejection. Targeted OAuth 13/13 pass, full suite 91/91 pass, syntax check 27 files pass, build passed. Initial node test invocation hit sandbox spawn EPERM; rerun with the repository's --test-isolation=none passed.

Read-only list confirmed user moved original deployment to v2. Pushed all four files, created version 3, and UPDATED ONLY the original DEV deployment AKfycbx_NcR_tnpyUaPEYLo0HVYIg9C82djvShxjZ-KOI3Od2yEjKogBzltmrck6nF522ovAqw to version 3 with description CHIFAA DEV safe OAuth diagnostics - 91 tests pass. CLI confirmed deployed @3; URL unchanged. Separate v2 deployment untouched. No workbook data read/write or user permissions changed. User must reopen original /exec and complete one new login to report the diagnostic code. Live Google identity verification, configuration/secret rotation, setup migration and Admin/accountant UAT remain unverified.

## OAuth callback troubleshooting - 2026-11-16

User now reaches the fixed OAuth failure callback at the original /exec URL, so new callback code is serving. Root cause is not yet established: callback intentionally hides provider/config/state details. Requested the original CHIFAA tab login-status message after a fresh login attempt within five minutes, without reloading the callback or original tab during the attempt. That status can distinguish post-callback session/bootstrap errors from callback failure; generic AUTH still needs safer server diagnostics. No claim of successful identity verification or real-account UAT. No remote mutation this turn.

## DEV deployment check - 2026-11-16

Read-only clasp list-deployments confirmed the original URL (deployment AKfycbx_NcR_tnpyUaPEYLo0HVYIg9C82djvShxjZ-KOI3Od2yEjKogBzltmrck6nF522ovAqw) still points to version 1 / GIS. User created a separate deployment AKfycby6paFnCqrsqQC-pDarY6flJCsxAVkES8cNybB2Mng0uUq6cONVxInA98kystznXYA3mQ at version 2 with OAuth Code. This explains why opening the original bookmarked URL still shows no registered origin. Recommend editing the original deployment to version 2 to preserve WEB_APP_URL and Cloud redirect URI. No deployment mutations performed this turn. OAuth properties completeness, rotation of the secret exposed in a previous screenshot, setup migration and two-account UAT remain unverified. Screenshot shows the Admin user enabled; the provider error precedes app RBAC.

# Handoff — 2026-11-15 — OAuth Apps Script DEV

## Yêu cầu đang thực hiện

Người dùng yêu cầu chuyển xác thực CHIFAA sang chỉ Apps Script + Sheets; bỏ GIS iframe 401 no registered origin/verifier ngoài; owner truy cập Sheets, người dùng không cần quyền workbook; giữ `_Users`, RBAC module/action, audit, một phiên Admin; không dựa Session active email; bảo vệ state/replay/session; giữ UI/nghiệp vụ/dữ liệu. Chỉ triển khai DEV và thử hai Google accounts Admin/kế toán. Chia task, test từng task, cập nhật handoff. Xem `docs/AUTH_TASKS.md`.

## Đã sửa ở workspace — 0.2.0-dev

- `src/server/oauth.js`: OAuth code + PKCE S256, redirect về URL deployment `/exec` đăng ký chính xác; state một lần/5 phút, hash bí mật ràng buộc tab khởi tạo, exchange server bằng Client Secret và verifier; UserInfo HTTPS xác minh email/sub/allowlist. Không parse ID token chưa xác minh, không tokeninfo, không GIS, không refresh token, không Google token lưu trong Sheet/cache/frontend. Callback HTML chỉ có thông báo cố định.
- `auth.js`: phiên 2 giờ, `_Sessions` giữ hash ID, khóa HMAC trong Script Cache, browser dùng CryptoKey không export được và chỉ RAM. Google sub binding hash trong Script Properties; một Admin áp dụng xuyên các admin accounts. Role thay đổi/khóa user thu hồi phiên; recovery editor thu hồi tất cả Admin. Danh tính app không dựa `Session.getActiveUser/getEffectiveUser`.
- `auth-protocol.js` + RPC: canonical JSON HMAC-SHA256 cho action, payload, timestamp và request ID. Backend kiểm tra mọi request nội bộ trước đọc/ghi, lệch giờ tối đa 60 giây. Bảng `_AuthRequests` lưu nonce 120 giây dưới ScriptLock chống replay cả khi CacheService bị eviction. Cache mất signing key → fail closed. Business key idempotency/rollback/version/hash giữ nguyên.
- `app.js`: nút Google mở tab ngoài iframe, tab gốc poll bằng bí mật RAM; không postMessage, không tự nhúng token vào HTML/URL/storage. Vẫn 36 route, domain/schema nghiệp vụ và style giữ nguyên. Portal đơn hàng riêng tiếp tục dùng thư mời và workbook riêng.
- `setup_` chỉ thêm `_AuthRequests`, không thay cột/dữ liệu nghiệp vụ; nay 17 bảng nghiệp vụ + 6 bảng hệ thống. Template XLSX cũ vẫn 23 tab gồm guide + 22 bảng cũ, setup tự tạo bảng mới. Không nhập lại workbook đang dùng.
- `AUTH_ENV=DEV` + `AUTH_DEV_SPREADSHEET_ID===SPREADSHEET_ID` bắt buộc cho auth. Fingerprint đổi client/secret/redirect/workbook/domain làm phiên và flow cũ mất hiệu lực. Manifest `ANYONE` (người đã đăng nhập Google) + `USER_DEPLOYING`; chỉ áp dụng deployment DEV. Workbook/project vẫn riêng tư.
- Đã loại bỏ 4 file service verifier Node/Docker/package và dependency của nó khỏi bundle kiểm tra/zip. Bỏ hướng dẫn cấu hình verifier cũ. Không dùng Cloud Run hoặc thư viện OAuth ngoài.

## Kiểm thử và bằng chứng

A1 OAuth riêng: 10/10 pass tại checkpoint. A2 OAuth + backend + session security: 35/35 pass tại checkpoint. A3 client: 8/8 pass, có Web Crypto HMAC thật nối RPC tới GAS mock và hai tab giả lập Admin/kế toán. Bộ kiểm thử cuối: **90/90 pass**, `npm run check` 27 JS files pass, build tạo 4 file `dist` và HTML preview, scripts gốc của phác thảo được build đối chiếu không thay đổi. Code.gs và script bodies của cả Index/Portal parse được; client bundle không có GIS/test secret. ZIP 69 files đã kiểm tra SHA256 manifest/CRC. Kết quả chi tiết trong `docs/KET_QUA_KIEM_TRA.md` và `output/test-results.txt`.

Các ca bổ sung: callback replay/state giả/sai browser secret/expired, PKCE cấu hình, Google token endpoint lỗi, email ngoài allowlist/chưa verified, subject đổi, session hết hạn/revoked/key eviction/domain đổi, request thiếu chữ ký/chữ ký giả/payload hoặc action thay đổi/replay, kế toán chỉ được sales/read không lấy được module khác/export/admin/health/write, role promotion không tạo Admin thứ hai. Callback không phản chiếu code/state/token/email/provider error.

**Đây là local/mocked verification, chưa xác nhận hai Google accounts thật hay ACL Drive thực tế. Không đánh dấu A5/T04 nghiệm thu.**

## Trạng thái Google thật và việc còn lại

Người dùng đã trả lời câu hỏi cấu hình OAuth: “Chưa, cần hướng dẫn từng bước”. Đang hướng dẫn thao tác Google Cloud Web Client / redirect `/exec`, lưu cặp Client ID + Secret vào Script Properties ngay khi tạo, thêm AUTH_ENV / AUTH_DEV_SPREADSHEET_ID / WEB_APP_URL và Audience test users. Google chỉ hiển thị toàn bộ secret mới tại lúc tạo (đã kiểm tra tài liệu chính thức); không yêu cầu gửi secret/chat/ảnh. Chưa có xác nhận đã lưu cấu hình, chưa chuyển deployment v1 sang version 2, chưa chạy setup hoặc UAT. Đây là bước người dùng tự thao tác UI vì browser inventory không có kết nối.

**Trạng thái mới nhất sau khi người dùng báo “bật rồi”: Apps Script API đã hoạt động.** Push lần 3 thành công đủ 4 file. Đã pull lại vào `output/chifaa-dev/remote-after-auth/source`; cả Code.js ↔ dist/Code.gs, Index, Portal và manifest khớp sau chuẩn hóa EOL/trailing whitespace, có SHA256 trong verification.json. Read-back xác nhận không có gsi/client/google.accounts.id, có oauthStart. Đã tạo **version 2** với mô tả `CHIFAA DEV OAuth Code PKCE - GIS removed - local tests 90 pass`. Chưa chuyển deployment: URL `/exec` vẫn version 1 theo list-deployments sau push. Không chạy hàm hoặc sửa dữ liệu workbook. Các đoạn API-bị-chặn phía dưới là lịch sử đã giải quyết.

Đang chờ phản hồi async mới: đã thêm GOOGLE_CLIENT_SECRET, AUTH_ENV=DEV, AUTH_DEV_SPREADSHEET_ID, WEB_APP_URL và Authorized redirect URIs chính xác `/exec` cho Web OAuth Client chưa. Không suy ra đã cấu hình OAuth từ việc bật Apps Script API. Sau xác nhận cấu hình và setup `_AuthRequests`, cập nhật ĐÚNG deployment ID đang @1 sang version 2, giữ URL, rồi kiểm tra Google login và hai-account UAT. Không tự chuyển khi cấu hình phụ thuộc chưa được xác nhận. Browser inventory vừa kiểm tra vẫn `{apps:[],browsers:[]}`; CLI kết nối được nhưng không điều khiển Google Cloud/Script Properties UI.

Lần tiếp theo: người dùng gửi ảnh Script Properties và lỗi GIS `401 invalid_client / no registered origin`, nêu đúng vấn đề origin iframe. Ảnh vẫn là giao diện GIS của deployment v1, không phải nút link OAuth mới. Đã giải thích mã mới không tải GIS/không cần JavaScript origin iframe. Đã thử push lại một lần sau thông tin người dùng nói đã cấu hình; exec session 92971 kết thúc exit 1 với cùng lỗi `User has not enabled the Apps Script API`. Không push/deploy thành công hoặc đổi dữ liệu. Script Properties trong ảnh không chứng minh công tắc API cá nhân đã bật; yêu cầu mở `https://script.google.com/home/usersettings` bằng cùng Gmail clasp và bật Google Apps Script API. Không yêu cầu đăng ký googleusercontent.com hoặc quay lại giải pháp GIS.

Cập nhật mới nhất: người dùng đã cung cấp đủ URL Web App DEV `/exec`, Script ID và link Google Sheets DEV. Đã ghi đúng IDs vào `.clasp.json` và `output/chifaa-dev/deployment.json` (gitignored); các properties không bí mật cần nhập ở `output/chifaa-dev/properties-to-set.json`. clasp 3.4.1 đã đăng nhập thành công bằng tài khoản người dùng tự cấp quyền; không đọc/in credential. list-deployments xác nhận URL người dùng gửi thuộc đúng Script ID và đang dùng version 1, mô tả CHIFAA COMBINE. Người dùng xác nhận CHƯA cấu hình GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET.

Đã pull đủ 4 file remote vào `output/chifaa-dev/remote-before-auth/source`, có verification.json chứa SHA256/size. Schema/domain remote khớp source local; remote còn GIS cũ, manifest đã ANYONE + USER_DEPLOYING. Chỉ có 3 hàm remote không có ở bundle mới: challenge_, login_ và wrapper khoiTaoDEV do trước đó hướng dẫn người dùng thêm trong editor. Không có nghiệp vụ riêng cần merge. Wrapper đã sao lưu, không thêm public maintenance endpoint vào runtime mới.

Đã thử push đúng 4 file DEV (`clasp@3.4.1 push --force`) sau backup nhưng Google từ chối: `User has not enabled the Apps Script API. Enable it by visiting https://script.google.com/home/usersettings then retry.` Chưa có push thành công, CHƯA tạo version/deploy, CHƯA chạy hàm hay thay đổi dữ liệu workbook. Bước tiếp theo: người dùng mở trang usersettings bằng cùng Gmail đã login clasp, bật Google Apps Script API; sau đó thử push lại (không cần login lại). Đừng nhầm công tắc cá nhân này với API bật trong Cloud project. OAuth Client cho app vẫn là bước riêng chưa làm. Không đọc/in `.clasprc.json`. Session login 40547, pull 62594 và push 98995 đều đã kết thúc; không poll lại các session này. Đích read-back riêng đã chuẩn bị `output/chifaa-dev/remote-after-auth/.clasp.json`; sau push thành công, pull vào đó rồi so hash với dist, không ghi đè backup trước auth. Không tạo production hay đổi workbook khác.

Người dùng đã tạo Google Sheets native và Apps Script `CHIFAA COMBINE DEV`, dán/lưu 4 file và nói đã chạy setup. Ảnh trước từng chọn FIELD nên chưa xác minh setup bằng workbook. Đã hướng dẫn wrapper `khoiTaoDEV` trong editor với check Gmail; wrapper này không thuộc source hiện tại. Không thêm hàm public đọc dữ liệu/bảo trì vào deployment. Lỗi parser `||=` payroll đã được sửa từ commit 90f7925.

Chưa deploy hoặc ghi thành công lên Google; chỉ đã xác thực CLI, đọc deployments và sao lưu source như cập nhật trên. Windows Computer Use vẫn báo `Computer Use native pipe is unavailable: failed to connect native pipe ... os error 2`, nên các bước Google Cloud/Script Properties phải do người dùng thao tác khi cần. OAuth app và UAT bằng hai Google accounts vẫn chưa chạy. Client Secret phải tự nhập Script Properties, không gửi chat. Không tuyên bố app đã đăng nhập được từ việc clasp login thành công.

Tiếp tục theo `docs/AUTH_DEV.md` (cũng là phần chính của `docs/CAI_DAT_GOOGLE.md`):

1. Xác minh chính xác tài nguyên DEV và Share ACL: kế toán/nhân viên không có Viewer/Editor qua file, nhóm, thư mục cha hoặc link. Không share workbook để xử lý lỗi login. Không đụng production.
2. Copy cùng phiên bản `dist/Code.gs`, Index, Portal, manifest; chạy setup qua editor để thêm `_AuthRequests`; recovery Admin cũ; đóng deployment GIS cũ nếu có. Không xóa giao dịch/audit.
3. Cloud OAuth Web Client / External Testing / hai test users; chỉ openid + email, redirect URI đúng `/exec`. Không cần iframe origin.
4. Script Properties: SPREADSHEET_ID, AUTH_DEV_SPREADSHEET_ID, AUTH_ENV=DEV, APP_MODE=internal, ADMIN_EMAIL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, WEB_APP_URL; WORKSPACE_DOMAIN bỏ trống với Gmail. Xóa AUTH_MODE/ALLOW_TEST_AUTH/VERIFIER_* cũ; giữ properties nghiệp vụ/backup/portal.
5. Deploy DEV Execute as owner + Anyone with Google account, cập nhật New version trên đúng deployment để giữ URL. Chủ sở hữu tự cấp quyền Apps Script; users chỉ OAuth identity, không Sheets/Drive consent.
6. Admin profile A, accountant profile B `{"sales":["read"]}`; thực hiện và ghi bằng chứng toàn bộ `docs/AUTH_DEV_UAT.md`, gồm mở URL workbook bị denied và gọi API ngoài quyền nhận FORBIDDEN. Biên bản hiện tất cả CHƯA CHẠY. Không lưu secret/code/state/session key vào ảnh/log. Giới hạn một Admin; kế toán làm đồng thời.

## Giới hạn cần nhớ

Cache mất có thể kết thúc phiên sớm; lock Admin trên Sheet vẫn tồn tại tới logout/recovery/hết hạn 2h. App không khôi phục phiên qua reload. HMAC nonextractable key không chống được XSS đang chạy trong tab, extension/malware hoặc editor/chủ sở hữu project; giữ render text và không script remote. Sheets/ScriptLock không ACID, chưa đo latency/quota/load thật. Quyền theo module/action, không có row-level ACL. Kế toán thiếu read nguồn báo cáo sẽ thấy thiếu quyền; không mở rộng dữ liệu âm thầm.

Phần nghiệp vụ từ trước vẫn PARTIAL: fidelity phác thảo, luân chuyển hàng trả ki-ốt, snapshot tự điền, doanh thu/công nợ liên kết, lãi/khấu hao trong lợi nhuận, UX, pagination/p95/10 users, portal status và sync tự động. Không tuyên bố hoàn thành T00–T19. Xem TASKS, MAPPING_GIAO_DIEN, NGHIEM_THU.

## Lệnh và tài nguyên local

Workspace Windows `C:\Users\MSI-BRAVO\OneDrive\Máy tính\chiffa`, Node 24, Python 3.12. `npm run check`, `npm test`, `npm run build`, `python scripts/package.py`. Test dùng --test-isolation=none do worker sandbox EPERM trước đây. Bundle `output/CHIFAA_DEV_PACKAGE.zip` có manifest SHA256/CRC, không chứa secrets/node_modules/.git/.clasp.json. Dist/output ignored: phải build trước copy/deploy.

Source ban đầu và logo gốc giữ nguyên byte trong source/assets bằng .gitattributes. Logo dùng navy-v3; bản nguyên thủy HTML giữ các script để đối chiếu. Checkpoints cũ baff178, 8a8357e, 90f7925; thay đổi auth phiên này để trong working tree, chưa commit. Không đọc/in credential files ngoài workspace. Không có tiến trình server dev đang chạy.
## Strategy draft redesign - deployed version 15 - 2026-11-16

User requested the Strategy page match supplied Downloads/CHIFAA_COMBINE_PHAT_THAO.html and then said continue. SHA-256 confirmed the supplied file matches source/CHIFAA_COMBINE_PHAT_THAO.html. Inspected its strategy module and rendered the original locally for visual comparison. Replaced generic report routing for strategy with dedicated src/client/strategy-view.js and pure src/shared/strategy.js, included in client build/test loader. Original draft scripts unchanged. Navy gradient title, source label, day/week/month/quarter/year tabs, reference-date previous/next controls, 4 KPIs, operating advice, 8 analysis panels, point/store detail tabs and scoped plans-page link. Desktop paired panels and phone single-column layout. Existing business module/action grants and authentication unchanged; backend Code.gs readback is byte-identical to v14. No workbook rows, accounts, secrets, sharing or production deployment touched.

Actual authorized bootstrap data only: revenue trend with missing-period gaps, estimated break-even, estimated store/dish gross contribution, return-rate ranking, revenue allocation donut, 12-month provisional result and interactive 30-day scenario with price/variable/fixed/quantity/waste inputs and reset. No synthetic prototype cost ratios or sample records in application. Returned goods are explicitly NOT asserted to be destroyed; labels use returns/delivered. Provisional profit hidden when sales/dated production COGS/matching production per sale date+dish/attendance for sales days are missing; missing data never defaulted to fabricated profit. Existing domain financial rules are preserved, not accepted as final accounting. Current recipe historical repricing, no depreciation/interest and incomplete cashbook/attendance/stock semantics remain audit limitations. Scenario clearly discloses simplifying cost allocation: all wages/allowances + marketing/other treated as variable, fixed/management as fixed, actual recorded sales days used. Can override inputs; no Sheets mutation. No plan daily target fabricated; link available only with page access.

127 tests pass, syntax37 and build pass. New5 pure tests cover calendar UTC Monday/week/leap/month clamp, dated price vs future/current catalog, production vs sold quantities, excluding old debt receipts, absent inputs suppressing profit, zero vs missing and reversals, explicit simulator costs/waste validation. New UI test checks9panels/4KPIs, period switching, scenario calculation, no mutation, escaped untrusted store names and missing-source rejection. Local Chrome CDP rendered populated fixture (output only), captured output/strategy-desktop-full.png and strategy-mobile-full.png; reviewed full page. Browser result output/strategy-browser-result.json confirms9panels, actual chart marks, no desktop overflow and phone width390/scrollWidth390. Real hosted Google data/two-account UAT still pending, do not claim fulfilled from local tests.

Backed up remote to output/chifaa-dev/remote-before-strategy/source, verified all4 files unchanged from v14. Push4 completed, THEN created version15, pulled exact version to output/chifaa-dev/remote-strategy-version15/source and verified all4 match local build (manifest semantic). Updated BOTH existing callback and app DEV deployments to @15; each CLI confirmed. Historical separate v2 unchanged. Deployment metadata updated. Added docs/CHIEN_LUOC.md and cross-references, TASKS T13 advanced for this page only; other audit gaps remain. User reloads existing DEV link then chooses Strategy; no file copying or setup required.

## Connection audit and top-right toast - deployed version 16 - 2026-11-16

User asked to inspect functions not yet connected and add top-right toast. Reviewed36 sidebar routes, client action handlers, RPC dispatch and operations/trigger wiring; reran scripts/audit-logic.mjs LOCAL MOCK ONLY. No business rule changes or live workbook reads/writes. Added docs/KET_NOI_CHUC_NANG.md distinguishing working CRUD/report/auth/permissions/audit from maintenance helpers without UI/RPC, conditional backup trigger (actual installation unverified), manual Portal publish/import/no reverse status, no production->stock/count adjustment, closing/returns/debt allocation/loan interest/payroll payout/plan fixed cost/pagination/print gaps. L01 overlapping shifts10h vs6h, L02 generic report missing wages still profit, L03 current recipe reprices old COGS, L04 overpayment100->150 accepted remain reproduced; L05 scoped finance summary cash gate remains static-confirmed. v15 Strategy adds conservative missing-input display but does not fix generic report or historical versions. Original audit now points to updated connectivity doc and corrects v14 Strategy status. Do not claim Google config/trigger/ACL or two-account UAT verified.

Added client/notifications.js, shared by internal/Portal builds. Replaced old single bottom-right toast with stacked top-right success/error/warning/info cards; textContent only, status/alert semantics, close control, max4, dedup/re-arm timeout, success/info5s and warning/error10s, hover/focus pause, clear on logout. Native manual popover places toast above dialog; host is moved INSIDE currently open dialog to avoid modal inertness, then back to body for subsequent non-modal messages. Fixed CSS fallback for older browsers. Errors retain local banner/form error, TIMEOUT/NETWORK warn about unconfirmed writes. Wired existing save/reverse/delete/approve/account-save plus revoke, CSV prepared, manual refresh, fresh login/logout, expiry/disconnect/recovery and Portal order status. Background polling success does not spam; disconnect warning emitted once until recovery. Busy/editor refresh shows info instead of silently ignoring click. No credentials, records or notification state persisted; no external notification service/messages.

132 tests pass, syntax39/build pass. Added4 notification tests (safe text, status/alert, close/clear, independent timers/dedup/limit, warning lifetime/hover/focus, moving modal host) and1 UI integration test refresh/error/logout clearing. Chrome isolated local fixture output/toast-review.html (not deployed) reviewed desktop/phone screenshots output/toast-1600.png and toast-390.png. Browser result output/toast-browser-result.json:3cards, top20/right35 including scrollbar at1600px; top12/right14 at390px, no horizontal overflow, popover:true, dialog:true and onTop:true (hit testing confirms interactive over modal). First attempt was visible but inert outside dialog; fixed and reran successfully before deployment. Hosted Google/Portal real UAT remains pending.

Backed up remote to output/chifaa-dev/remote-before-toast/source; all4 unchanged from verified v15. Push4 completed, then created16, pulled output/chifaa-dev/remote-toast-version16/source and verified all4 match local dist (manifest semantic), Code.gs byte-identical to v15. Both existing callback/app DEV URLs updated to @16, each CLI confirmed. Historical v2/production/Sheet rows/accounts/ACL untouched. Deployment metadata, CHANGELOG and NGHIEM_THU updated. User reloads existing link for notifications; connection audit is informational, missing business workflows have NOT been implemented in this task.

## Seven linked workflows + manual interest — 2026-11-16

User asked to complete production→stock, stock counts, period closing/reopening, Portal sync/status, debt allocation/interest, payroll→cash, maintenance/import, pagination/print. User clarified **interest amount is entered manually** and **no Portal workbook/Web App or backup folder exists yet**. No automatic interest formula ships in the package. Manual interest requires a positive amount and a non-overlapping period, preview then explicit posting; snapshot supports reprint. Annual rate in existing loan schema remains reference information; existing business columns were preserved.

Implemented server workflows and UI in src/server/workflows.js, financial-workflows.js, maintenance.js and src/client/operations-view.js/import-csv.js. Production/count effects and reversals are journaled atomically; snapshot recipe/material prices; guard insufficient stock, closed periods and count backdating. Admin close/reopen and financial undo require reasons. Payroll posts linked cash entries, snapshots/reprints, locks attendance and prevents duplicate overlapping payroll. Debts allocate by obligation; legacy oldDebtPaid allocation does not duplicate cash; reject overpayments. Cash destination write-only grants do not expose cash reads or allow direct unselected cash entry. Workflow retries recheck current permissions BEFORE replaying a previous result.

Large workflow snapshots and journal payloads use hashed _JournalChunks, with rollback/recovery. New private system tables _Workflows, _Periods, _JournalChunks need **Nhật ký & đồng bộ → Khởi tạo / kiểm tra cấu trúc** on Google DEV before new linked business writes. No historical production/count rows were auto-posted or migrated. Existing schema mismatch stops initialization instead of overwriting headers.

Admin maintenance provides initialization, isolated Portal workbook creation, private backup folder creation, configuration, deduplicated triggers, backup, registered-backup restore to a NEW review workbook, recovery and CSV/JSON import with source-bound preview. Portal code publishes/imports/returns status and authenticates lookup against the exact invitation, in a separate workbook/project. Portal timer installs only with BOTH Portal workbook ID and Portal Web App URL. Workbook creation alone does not deploy its Apps Script project. No signing secret returned to browser. No customer messages sent.

Server record pages use 50 rows; bootstrap max200/module declares partial sources; reports fetch remaining authorized chunks with stamp checks before calculation. Full CSV verified with 5,101 rows. Added printable vouchers/reports/recipe/production snapshots/payroll and posted-history reprint. Apps Script runtime/quota limits still apply.

Validation: 164 local Node/DOM/GAS-mock tests pass, syntax47 and build pass. Includes atomic failure/rollback, period guards, retry/revocation, least-privilege accountant writes, large payroll snapshots, import source changes/chunks/recovery, manual interest invalid/entered amount and UI, mocked two-book Portal/invitation isolation, private folder checks, restore copy and large pagination/export. Earlier local Chrome fixture desktop/390px/print captures are under output/operations-*. Latest manual-interest/trigger changes tested by DOM/API; no real Google browser UAT claimed.

**Deployment complete: both existing callback and app DEV deployments are @19.** Push completed, created version19, pulled that exact version to output/chifaa-dev/remote-workflows-version19/source; all four files matched local tested dist (manifest semantic). CLI confirmed each deployment update. deployment.json records version19, 164 tests, readback verified and Google activation/UAT still false. Remote HEAD before manual-interest push backed up in output/chifaa-dev/remote-before-manual-interest/source and matched version18. Version17 was deployed to both existing DEV IDs during this work; v18 prepared but not deployed. Historical separate @2 deployment must remain unchanged.

**Outstanding Google activation/UAT:** cua.getState returned apps:[], browsers:[], so no connected authenticated Google UI. No live initialization, Drive folder/Portal workbook creation, triggers, financial records, ACL updates or two-account UAT performed by agent. User must initialize and create private backup folder via Admin UI; Portal needs its own Apps Script deployment with APP_MODE=portal and matching signing key entered directly in Script Properties. See docs/NGHIEP_VU_LIEN_KET.md. No Production deployment, ACCOUNTING_APPROVED override, or full accounting acceptance. Remaining unrelated historical scope includes returns flow, depreciation/finished-goods cost allocation and final accounting rules in TASKS.md.

## Startup timeout fix — 2026-11-16

User screenshot shows branded boot error with generic uncertain-write message. Confirmed client rpcTransport imposed 25 seconds on all actions; restored bootstrap reads 17 permitted business tables, with repeated SpreadsheetApp.openById calls via db_/table_. Exact hosted latency/cause beyond the client deadline cannot be proven from screenshot; no connected Google browser measurement.

Fix: per-action timeout (bootstrap/workflow/mutate/oauthFinish 90s, maintenance180s, others60s), read/auth-specific timeout/network fallback text, preserving uncertain-write warnings for mutations. No automatic mutation retries or session-policy relaxation. Existing restoration keeps saved credentials on TIMEOUT/NETWORK and Retry restores via signed fresh bootstrap. db_ now reuses workbook handle keyed by spreadsheet ID only inside rpc; rpc resets map at entry and clears in finally on success/error. No persistent business/auth cache added, no sharing/data modifications.

166 tests pass (new fake-timer timeout/late-response test and real mock-RPC workbook open-count/reset test), syntax47/build pass. Remote HEAD backup output/chifaa-dev/remote-before-startup-fix/source matched version19 before push. Both existing callback and app DEV URLs deployed to version20; readback output/chifaa-dev/remote-startup-version20/source matched all four tested dist files (manifest semantic), each deployment CLI confirmed @20. deployment.json updated; historical separate @2 untouched. Google hosted cold-start timing and user reload verification remain pending.

## Professional shared UI refresh — 2026-11-16

User requests a substantially more professional login and consistent, readable application-wide design. Added src/client/theme.css as shared screen-only design system, included after structural styles in build for Index and Portal. Rebuilt login markup (compact brand header, three work areas, clear account card, actual four-color inline Google SVG, no forced heading break); preserved original transparent logo, OAuth/popup/session behavior and all element IDs. Updated app navigation/header, fonts/contrast/spacing, table numbers, forms/dialogs, reports/strategy, permission/maintenance panels, loading/toasts, public Portal and responsive breakpoints. Numeric table cells align right based on original numeric value; empty-state wording now gives user action. No backend business/authorization changes.

166 tests pass; syntax47/build pass; shared CSS parsed with cssomnom (six media groups). Main action copper #bf5117 / white contrast measured 4.77:1. No external font/CDN introduced; print styles unaffected by screen-only theme. See docs/GIAO_DIEN.md. No certification or full WCAG/5-star acceptance claimed.

Visual QA limitation: computer-use skill read and announced; cua.getState returned apps:[], browsers:[]; cua.createBrowserTab('iab', localhost) returned Browser not available. No alternate browser automation used. No actual new desktop/mobile screenshot review claimed; real layout/user design acceptance pending.

Deployed BOTH existing callback and app DEV URLs to @21; CLI confirmed each update. Backup output/chifaa-dev/remote-before-design/source matched version20 before push. Created21, pulled exact readback output/chifaa-dev/remote-design-version21/source; all four files matched tested dist (manifest semantic), server Code.gs unchanged from version20. deployment.json updated to21 with browser verification false. Keep historical separate @2 unchanged; no production deployment/data/ACL writes.

## Requirements reconciliation T00/T01 — 2026-11-16

Read all three supplied Markdown files in full; archived byte-identical inputs with SHA256 and extracted13 sections into docs/requirements (including nested AGENTS applies there; no root AGENTS was added). Created REQUIREMENT_MATRIX.md covering78REQ, GAP_REPORT.md, DECISIONS.md (D01–D28), TEST_REPORT.md covering93acceptance cases without relabeling mocks as Google tests, ROUTE_INVENTORY.md (36routes), docs/REPO_AUDIT.md and AUTH_FEASIBILITY.md. Generator scripts/requirement-audit.mjs validates coverage, links and baseline evidence; uses CHIFAA_AUDIT_HEAD when child git execution is restricted. Baseline166pass/0fail, syntax47/build pass; source working tree was already dirty at HEAD90f7925. Verifier deletions predate this task; do not stage/revert them.

Fresh read-only clasp HEAD pull at output/chifaa-dev/remote-requirements-baseline/source matched all four verified version21 files. CLI confirms two DEV deployments21, historical2 unchanged. No workbook/property/ACL/trigger reads or writes; no connected Google browser/Sheets tools. T00 local audit completed; source workbook/Google inventory partial. T01 live-two-Gmail/ACL gate remains BLOCKED_GOOGLE_UAT, not AUTH_ARCHITECTURE impossible. Do not share internal workbook or bypass auth to pass.

User confirmed D01: Food cost32.2% and SXlabor15% share net sales after discounts/legitimate revenue reductions, before operating costs; cash/bank received, old-debt collection and profit separate; missing→not0. D02: 10store-borne portions payable at discounted selling price. D03: recovery support is separate recovery expense. D28 interest remains manual. **Next implement G02 shared sales/report/targets/Strategy formula with cross-report tests**. Current targets wrongly subtracts cogs from labor headroom; old salesMetrics deducts recoverySupport/otherCost from net. Do not mark these fixed until tested.

Audit artifacts checkpoint commit to be recorded after commit. Broader release gates/legacy/source policies remain open. Do not falsely mark all78 requirements Done.

## G02 / T14,T18 — Confirmed net-sales policy implemented locally — 2026-11-16

T00 checkpoint commit ba0ad6c contains new audit/requirements artifacts; working tree source changes from earlier turns remained unstaged at that checkpoint. User explicitly confirmed D01 net revenue after discounts/legitimate reductions BEFORE operating expense as common base for FoodCost32.2%/SXlabor15%, separate cash/old debt/profit; D02 store-borne payable at discounted price; D03 recovery support separate expense. Implemented shared ACCOUNTING_POLICY version net-sales-2026-11-16 in domain.js. salesMetrics no longer deducts recovery/other expense from net; settlement due includes store-borne amount and excludes old debt; report expenses each separately once. Invalid/missing sales stays null. Targets labor headroom15%net less SXwages/allowances, no COGS subtraction; requires complete period, SXday sources and production target achieved. Strategy aggregates/readouts/donut and generic reports/targets use same base; cash kept separate. Existing productionCostCap column preserved, label now production budget; no schema header change/migration needed.

170 tests pass, syntax49/build pass; tests/accounting-policy.test.mjs adds4cross-model cases for100/80/10/10, recovery once, cash/debt independence, ratios/bonus and missing/#REF/SX guards. Test log output/requirements-policy-tests.txt; T00 baseline166 remains separately recorded. REQUIREMENT_MATRIX still1DONE/70PARTIAL/4MISSING/3BLOCKED: financial core fixed does NOT mean full settlements/returns/kiosk/AR/COGS/Google accepted. Missing legitimate revenue reductions beyond discounts and fully linked recovery-payment accounting remain; do not enter duplicate cash expense manually. Profit still provisional; no ACCOUNTING_APPROVED override. See docs/ACCOUNTING_POLICY.md.

No Google data/schema/ACL/trigger touched. Code not deployed at this entry; exact deployment status to be appended after verified readback. Next after G02: auth real-two-Gmail gate requires connected Google browser (fresh cua.getState again returned apps:[], browsers:[]), then G04 sync quarantine and G03 returns/kiosk/source mapping. No production readiness claim.

## Verified DEV22 deployment / requirements checkpoint — 2026-11-16

G02 source commit3896256 reproduced: git archive exported to output/checkpoint-3896256; build +170tests pass from committed source using installed workspace dependencies. Original3requirements archive byte hashes verified against received manifest. ExactGoogleversion22 readback matches all4tested dist files (manifest semantic); BOTH existing callback/appDEVdeployments now@22, CLI confirmed separately. Historical@2 unchanged; noProd/data/schema/ACL/trigger writes. No setup required for this read-model/UI-label change. deployment.json records22/170tests/readbacktrue, GoogleUATfalse.

Durable checkpoint docs/checkpoints/REQUIREMENTS_2026-11-16.md; T00ba0ad6c and source3896256. Source/test/build dependencies and prior verifier removal were captured in source checkpoint because tests require AppsScript-only/no verifier; unrelated previous docs/generator changes remain, do not reset. Matrix remains1DONE/70PARTIAL/4MISSING/3BLOCKED. Auth gate is BLOCKED_GOOGLE_UAT, source import gate BLOCKED_SOURCE. Browser inventory refreshed empty; never claim twoGmail/Cloud/ACL/trigger verified. User question on second accountant Gmail pending. Next: Googlegate then G04sync invalid-row quarantine and G03return/kiosk; do not invent unconfirmed D07–D27 policies. Stop broad external-account release at Gate1; safely completed D01/D02/D03 within existing DEV scope.


## G04 / T07 ? Source validation checkpoint ? 2026-11-16

Implemented shared sourceIssues in domain.js, full permitted-table bootstrap validation before pagination, client server/local issue merge and report gate; financialSummary non-disclosing DATA_INVALID; workflow and direct mutate source checks before linked writes. rawRows flags invalid deletion/checkbox values instead of silently accepting coercion. scan validates unchanged errors, preserves business cells, records SHEET_EDITOR_UNVERIFIED and private SOURCE_QUALITY count/time. No schema/header change or setup required. Existing reference permissions respected; no new data grants.

177/177 local/mock tests, syntax50/build pass. Added7tests in tests/source-quality.test.mjs, corrected3 incomplete prior fixtures to contain required business fields. output/g04-tests.txt is local evidence. See docs/SOURCE_QUALITY.md for exact coverage and limitations: G04 remains PARTIAL, no journal-wide/import/Portal quarantine, onChange/cursor/Google UAT yet. Scan retains original cells; validation can conservatively block an entire relevant table including out-of-period errors. Fresh remote backup remote-before-quality/source matched verified version22. Push/deployment status to be appended after readback. No Sheets business/ACL/trigger writes and no Production.

Next: finish verified DEV rollout, then remaining G04 incremental/onChange and G03 return/kiosk design following unresolved policies; two-Gmail/ACL gate remains pending connected Google browser. Preserve unrelated pre-existing docs/generator modifications.


## G04 verified DEV23 rollout ? 2026-11-16

Source checkpoint1e293cf; fresh remote-before-quality backup matched verified22 before push. Created23, exact pull remote-quality-version23/source matches Code.gs/Index.html/Portal.html byte-for-byte and manifest semantically. Callback and app existing DEV deployments each confirmed@23 by clasp. Historical separate@2 unchanged. deployment.json records23/177tests/readbacktrue/GoogleUATfalse. No setup/header migration, no workbook business/ACL/trigger/Production writes.

177 local/mock tests pass, syntax50/build pass; hosted Google trigger/ACL/two-Gmail/visual UAT still pending. G04 remains PARTIAL with exact gaps in docs/SOURCE_QUALITY.md. Cache bootstrap remains30seconds unless force sync. Scan behavior for malformed/missing metadata still needs incremental cursor/row-key handling; no claim of complete quarantine. Next independent task G04 incremental/onChange and G03 returns/kiosk; keep Gate1 real auth and missing legacy workbook gates explicit.

## Popup close timing ? 2026-11-16

User screenshot: verified Google popup remains open. Confirmed main client closes only AFTER session storage + Sheets bootstrap; moved close attempt immediately after oauthFinish confirms issued session, before either slow task. Existing popup test now asserts close occurred when bootstrap starts. 177tests/syntax50/build pass. No auth/policy/header changes. Callback top.close remains best effort; Google iframe/COOP can still prevent automatic close, actual hosted browser result unverified. Deployment pending this entry.

Popup timing deployed BOTH existing DEV deployments@24, clasp confirmed individually; exact version24 pull matches all4tested dist files (manifest semantic). Fresh backup matched23 before push. Source747896f. No schema/Sheets/ACL/trigger writes, historical@2 unchanged. Automatic close is best-effort, not yet verified in hosted browser; do not claim guarantee.

## Excel export/import — 2026-11-16

User requests all CSV downloads become polished Excel. Added src/client/excel.js using pinned ExcelJS4.4.0 browser bundle, build embeds it locally as inert script and initializes only on Excel action. Build replacement uses callback to preserve literal dollar sequences in bundled library; exact embedded payload and bundled application syntax verified. 948KB extra uncompressed HTML; no CDN/network business data. Existing module export buttons now download true XLSX, collect all signed authorized export pages, retain metadata including deleted/reverses, native date/numeric/boolean/string and null-vs-zero. Styled title/source/count/stamp, frozen header, filters, banded rows, print setup and explanatory sheet. No new financial calculations or implicit reference grants. Controls show loading/toast and abort pagination on session/stamp change.

Maintenance template now Excel Nhap_lieu + Huong_dan, formats/dropdowns/notes; parser supports same template back into existing preview/apply workflow. CSV/JSON old input retained. Import limits500rows/1MB, central-directory declared decompressed12MB/300entries; formulas/hyperlinks/rich cells rejected, no cached formula acceptance. Source data still backend validated. Export untrusted formula-like strings as native strings. Backup/restore remain native Google copies.

185tests pass, syntax52/build pass. Tests/excel.test.mjs6cases plus2client cases: real XLSX reload, 5101rows, types/Unicode/zero, typed template roundtrip, formula/link and ZIP guards, browser bundle initialization and pagination/session change. No Microsoft Excel desktop/hosted Google download visual UAT performed. ExcelJS license copied assets/licenses/ExcelJS-LICENSE.txt. docs/EXCEL_EXPORT.md records exact behavior/limits. Fresh remote-before-excel backup matched verified24 before push; rollout pending at this entry. Source/server/schema/Portal unchanged except generated Index includes client code. Preserve unrelated pre-existing files.

Excel deployed BOTH existing DEV URLs@26, CLI confirmed each. Fresh remote-before-excel backup matched24; candidate25 was never assigned, final26 includes numeric-error text preservation. Exact version26 readback matched all4tested dist files (manifest semantic). Source commits c200827/e83d68c; 185tests/syntax52/build pass, local embedded payload byte match and bundled syntax verified. No schema/setup/Sheets data/ACL/trigger/Production changes; historical@2 unchanged. Microsoft Excel desktop and actual hosted Google file download remain unverified. deployment.json records26/readbacktrue/UATfalse.

## Performance final local checkpoint — 2026-11-17

210tests/syntax58/build pass; compiled bundled code, runtime SHA256, offline preview runtime and original logo bytes verified. New tests preserve exact uncertain submission/key and ACK-before-refresh semantics; 8-account isolation is NOT actual Google concurrency. Workflow-only writes now invalidate derived production/debt/loan caches. Timings recorded in RAM CHIFAA_PERFORMANCE, no PII; server rpc_profile/scan_profile remain enabled. Client fixture extracted for repeatable 40-sample CPU benchmarks. Final metrics/risk/deploy guide: docs/PERFORMANCE_2026-11-17.md; Excel runtime docs corrected.

Mock25.004rows: material save59→11getValues/362.79→53.86ms; single edited cell95→3getValues/5140.74→21.30ms; shell3KB/3auth reads. Index1,031,063bytes vs3,575,997. Hot module Node DOM P95=22.78ms but max221.43ms; not real browser200ms acceptance. Output/performance-before.json, performance-after.json, performance-client.json hold evidence. Runtime deployment adds fifth file ExcelRuntime.html. Fresh remote-before-performance/source backup matches verified26 exactly before push. No schema/setup/business/ACL/trigger writes. Real Google latency/OAuth/browser/concurrency blocked by empty CUA inventory. Trigger reinstall required by Admin UI after rollout. Final DEV version appended later; preserve pre-existing unrelated dirty files.

## Performance PERF01/02 checkpoint - 2026-11-17

User requested full-system measured optimization. Added service counters and reproducible synthetic benchmark100/1000/5000, source dependency reads per mutation, request-only raw/table memoization excluding auth, contiguous batch writes/audit, module versions, timing logs and partial-write read guard. 190tests pass. Mock5000-row material save getValues59->11, cells470345->65052, time362.79->54.93ms (single run, NOT Google P50/P95). Reversal stays complete; delete includes all referring modules. Docs/PERFORMANCE_2026-11-17.md lists phases and remaining work. Baseline output/performance-before.json retained. No deployment yet; DEV remains26, no Sheets data/triggers/ACL changed. Next PERF03 shell/module cache/Dashboard, PERF04 scoped scanner, PERF05 RAM router/dedupe, PERF06 benchmarks/UAT. Preserve unrelated files.

## PERF03/04/05 checkpoint - 2026-11-17

206local tests pass. Added permission-scoped shell/bootstrap+module versions, list caches, Dashboard/Strategy aggregate endpoints, settlement pagination, bounded physical snapshot/export windows; cache RAM and read dedupe, Strategy chart DOM reuse, idle catalog prefetch. Scoped onEdit to changed business rows (or module fallback), incremental _Sync/audit, slice reconciler+onChange; trigger install code updated but NOT installed on Google. Public Excel runtime moved to new ExcelRuntime.html with SHA256 verified public CacheStorage/lazy RPC; logo payload shared3places, Index3.58MB->1.02MB uncompressed. Save pending/ACK/unknown-result preserves key and submitted snapshot; no optimistic financial totals. Source rules unchanged. See docs/PERFORMANCE_2026-11-17.md. DEV still26, not deployed yet, no Sheets data/ACL/trigger writes. CUA inventory apps:[],browsers:[]; real Google/browser/concurrent latency BLOCKED, independent benchmark work continues. Next finish repeated benchmarks, client latency and save regression tests; inspect publicAsset and cache scope before 5-file DEV rollout.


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
## Recipe cost-exempt CI follow-up - 2026-11-19

Fixed the standalone verify failure: the migration adds `recipe_items.cost_exempt`, so regenerated `web/lib/database/generated.ts` and included the new field. Related requirement: KH-01 (recipe BOM/cost). Validation: `npm run db:types`, typecheck, lint, 124/124 PostgreSQL tests and production build passed. CI's generated-file equality check will pass once this generated diff is committed. No cloud migration or deployment performed.
## Material verification without evidence text - 2026-11-19

For KH-01 material/recipe cost workflow, removed the mandatory free-text evidence prompt from Admin material price verification. `resolve_material` still requires Admin/manage and materials/approve, keeps effective dating, idempotency, version checks, immutable resolution history and audit; missing evidence is stored as an empty optional field. Zero-price verification remains valid when a price basis unit is selected. The form now gives a specific correction when package conversion values are invalid (including matching package/content units or text in the numeric quantity field). Added migration `202611190040_material_verification_no_evidence.sql` and regression coverage.

Evidence: typecheck, lint, 125/125 tests, material UI fixture at 320/390/768/1024/1440/1920 widths, production build passed. Cloud migration and deployment not performed; apply to intended DEV through release path before UAT.
## Material verification quick-entry UI - 2026-11-19

Follow-up to the owner's usability request (KH-01): grouped price and price basis, reduced conversion to one compact `1 [unit] = [quantity] [unit]` row, and removed both confirmation checkboxes and the free-text issue field. Entering a price with its basis confirms price; entering a valid conversion ratio confirms the conversion. Empty values remain unverified. Quantity must be numeric and the two units must differ. Historical records remain immutable; no database schema or RPC changes in this UI follow-up.

Verify local typecheck, lint, 125 tests, material UI fixture at 320/390/768/1024/1440/1920 widths, and production build before closing. No cloud migration or deployment performed.

## Executive dashboard connected to live modules - 2026-11-19

KH-07/KH-08 and cross-module KH-01/02/05/06/09: expanded the day-view `dashboard_summary` RPC to read posted sales/receipts, cash balances only when all active accounts have confirmed opening balances, production output and ingredient issues, production attendance/pay snapshots, posted expense categories, depreciation, active targets and stock below minimum. The page now renders source-backed KPIs, target comparisons and actionable data alerts. Missing inputs remain unknown; labor is labeled estimated from saved attendance/pay snapshots, and preliminary profit is hidden until every cost group is available. Added PGlite regression coverage proving dashboard revenue and targets come from the source tables. No cloud migration or deployment performed.

Evidence: `npm run typecheck`, `npm run lint`, `npm test` (128/128), `npm run build`, and `git diff --check` passed. Migration `202611190042_executive_dashboard_live_sources.sql` must be applied to the intended DEV database before the updated page can load the new RPC fields.

Focused PGlite regression passed again after selecting the most recent active target period when periods overlap. Cloud migration/deployment remains pending.

## Material verification database basis fallback - 2026-11-19

KH-01: address the server still returning `PRICE_BASIS_REQUIRED` after the UI supplied a price. New forward migration `202611190041_material_verification_defaults_basis_to_purchase.sql` makes `resolve_material` use the selected purchase unit only when the explicit price basis is missing; it keeps the entered amount, Admin permissions, version check, idempotency and immutable audit/history intact. Added a PGlite regression case for 12,000 VND with a missing basis and selected purchase unit. Cloud migration/deployment not performed; the migration must be applied to the intended DEV database before the live form can behave differently.
## 19/11/2026 — Nối dữ liệu Dashboard vận hành (KH-05/06/07/08/09/10)

Dashboard vận hành `/app/opsdashboard` thay nội dung blueprint tĩnh bằng bộ lọc ngày/tuần/tháng/quý/năm, tải snapshot theo dải ngày từ PostgreSQL, so sánh tuần trước/cùng thứ, bảng doanh thu từng ngày, KPI doanh thu/thực thu/mục tiêu/sản lượng/giờ công/năng suất, trạng thái tồn và các phần Food cost, điểm bán, P&L/dòng tiền có liên kết tới phân hệ nguồn. Ngày không có phiếu tiếp tục là NULL; tổng kỳ ghi rõ số ngày có phiếu. Sản lượng/năng suất chỉ cộng khi đơn vị sản phẩm thống nhất; Food cost trên doanh thu thuần chỉ ghi là tỷ lệ tham khảo do mẫu số KH-05 cần xác nhận. Báo cáo điểm bán chi tiết, trả/hủy/lỗi theo mục tiêu và P&L đầy đủ vẫn cần nguồn tương ứng.

Migration `202611190043_dashboard_operating_period.sql` thêm RPC đọc kỳ, yêu cầu quyền Dashboard, giới hạn kỳ tối đa 366 ngày và giữ quyền từng chỉ tiêu thông qua `dashboard_summary`. Không áp migration lên Supabase/cloud.

Bằng chứng local: `npm run typecheck`, `npm run lint`, `npm test` (129/129), `npm run build`, test PGlite `executive-dashboard.test.ts` (2/2), `git diff --check` đạt. Lần chạy test/build đầu bị Windows sandbox chặn tiến trình con (`spawn EPERM`); chạy lại ở quyền được duyệt đạt. Chưa có UAT kết nối Supabase cloud.
## 2026-11-21 — Căn chỉnh nút ngưỡng Dashboard (KH-06/07/10)

Đưa liên kết “Cài ngưỡng mục tiêu” từ hàng riêng lên cùng hàng tiêu đề bảng đối chiếu để bỏ khoảng trống thừa và thống nhất cấp bậc thị giác. Nút có icon dạng điều chỉnh, mũi tên, trạng thái hover/focus và chiếm hàng riêng trên màn hẹp. Không đổi dữ liệu, quyền, kỳ báo cáo hay công thức ngưỡng.

Đã đối chiếu KH-06/KH-07/KH-08 và quy tắc liên thông KH-05/KH-06/KH-10: so sánh tiếp tục dùng mục tiêu đang hiệu lực và dữ liệu kỳ hiện tại; phần thiếu vẫn giữ trạng thái chưa đủ dữ liệu. Typecheck, lint, 138/138 tests và build đạt. Fixture `node scripts/design-check.mjs --threshold-action` đạt tại 320/390/768/1440px, xác nhận nút ở trong header, đúng màu và không tràn; đã xem ảnh desktop/mobile trong `output/dashboard-threshold-design/`.

Giới hạn kiểm tra: fixture responsive tổng hợp dừng ở Strategy bị tràn ngang tại 320px (Dashboard trước đó đạt 320px); fixture design tổng hợp dừng ở form xác minh vật tư do timeout chờ nút lưu, sau khi các route desktop gồm Dashboard đã qua. Đây là lỗi ngoài phạm vi thay đổi hiện tại. Chưa có UAT xác thực với Supabase cloud.

## 19/11/2026 — Làm tròn hiển thị tiền Dashboard vận hành (KH-06/07/10)

Card kế hoạch doanh thu từng cộng các mục tiêu ngày được chia từ tổng kỳ, nên giá trị số học có phần lẻ lặp dài và UI hiển thị chuỗi thập phân. Thêm formatter tiền VND làm tròn đồng gần nhất (half-up) và dùng cho các khoản tiền trên Dashboard vận hành; formatter số lượng/giá có độ chính xác khác giữ nguyên. Test xác nhận `260000000.00000000006` hiển thị `260.000.000` và làm tròn âm/dương đúng.
## 19/11/2026 — Sửa căn hàng popup chỉnh vật tư (KH-01/10)

Popup kéo cao ô chọn Nhóm vật tư vì CSS grid stretch các label để khớp với hàng có dòng hướng dẫn xuống dòng. Đặt các ô trong `.material-dialog .form-grid` về chiều cao nội tại và canh nội dung từ trên; không đổi trường hoặc nghiệp vụ.

Kiểm tra fixture `node scripts/design-check.mjs --materials` đạt trên sáu kích thước (320–1920px); fixture không phải kiểm tra cloud. Chưa commit/push.

## 19/11/2026 — Same purchase and usage unit needs no conversion (KH-01/KH-10)

Updated material verification so when purchase and usage/storage units match (for example, a label bought and used by piece), the form explains that no package conversion is needed and submits null package conversion fields. The price remains tied to the selected price basis. Different units still require a positive ratio between distinct units. No schema or historical rows changed.

Local evidence: `npm run typecheck`, `npm run lint`, `npm test` (129/129), and `npm run build` passed. The material UI fixture passed at 320/390/768/1024/1440/1920 widths after updating its same-unit assertion. `git diff --check` passed. No cloud SQL or deployment.

## 19/11/2026 — Fix new material save when a price is entered (KH-01/KH-10)

Reproduced the form payload (new material, selected purchase unit, amount 11, same price basis, minimum 1) against local PostgreSQL/PGlite. `save_material_table` raised SQLSTATE `55000`: its create branch evaluated fields on the unassigned `current_price` record. Added forward migration `202611190044_material_table_create_price_record_fix.sql`, which compares scalar price fields only on edits and handles create separately. The UI now explains this server error and retains the same idempotency request for retry after DEV receives the migration. Regression coverage verifies the material, unit, price basis, minimum, and unverified price are saved correctly.

Evidence: `npm run typecheck`, `npm run lint`, `npm test` (130/130), `npm run build`, material UI fixture at 320/390/768/1024/1440/1920, and `git diff --check` passed. Migration not applied to Supabase/DEV; server behavior changes only after the migration is applied. No deploy.
## 19/11/2026 — Admin account list error state (KH-10)

When `admin-invite` list invocation fails, the employee account panel previously displayed “0 tài khoản” even though no list had loaded. Changed the count to an unavailable marker and explicit “Chưa tải được danh sách tài khoản” status while the existing retry/error panel remains visible. This prevents an outage from being mistaken for missing or deleted Auth users.

Evidence: inspected `web/features/admin/accounts.tsx`; the query calls `admin-invite` with `action: list`, and the toast is a generic wrapper for any Edge Function invocation error. The source Edge Function exists; historical audit notes record an OPTIONS 404, but I could not verify the current DEV endpoint because this workspace has no configured Supabase URL. No tests run. No Edge Function deployment or cloud changes made; the list still requires the DEV function to respond successfully.

## 19/11/2026 — Điều tra danh sách tài khoản Admin chưa tải được (KH-10)

So sánh lịch sử xác nhận giao diện cũ tải danh sách trực tiếp từ `profiles` qua RLS, còn bản mới làm toàn bộ danh sách phụ thuộc `admin-invite` để lấy thêm email/Auth. Đây là hồi quy ở client: Edge Function lỗi làm ẩn cả các hồ sơ có sẵn. Đã khôi phục truy vấn `profiles`, `user_roles`, `role_permissions` trực tiếp làm nguồn chính; `admin-invite` chỉ làm giàu email/trạng thái Auth. Nếu Edge Function lỗi, hồ sơ và quyền vẫn hiện; email/trạng thái xác nhận báo chưa tải được. Evidence: `npm run typecheck`, `npm run lint`, `git diff --check` đạt. Chưa chạy test suite, chưa probe lại endpoint live, chưa deploy/commit/push; sửa UI cần được đưa lên Vercel để có hiệu lực trên trang đang mở.

## 19/11/2026 — Connect business strategy to saved operating data (KH-05/06/07/08/10)

Replaced the strategy page's static reference panel with a live dashboard backed by `dashboard_period_summary`: date/week/month/quarter/year selection, current and prior equal-length periods, posted net sales, posted receipts, daily revenue/target chart, recorded ingredient cost and production-labor ratios, and a daily source table. Missing profit and cancellation rates remain explicitly unavailable because current summary sources do not establish complete cost coverage or confirmed cancellation denominators. Production totals are withheld when units cannot be confirmed consistent. Main executive dashboard financial values now use VND half-up rounding, including revenue change and estimated profit; estimated profit arithmetic uses Decimal.

Evidence: `npm run typecheck` passed; `npm run lint` passed; `git diff --check` passed. `npm run build` stopped with Windows `spawn EPERM` while Next.js created the production build, so build and live Supabase UAT remain unverified. No migration or cloud deployment performed. This UI depends on `dashboard_period_summary` (migration 202611190043) being present in the target database. Cancellation rate and full profit calculation remain future work until their source coverage and denominator definitions are available.

## 19/11/2026 — Hoàn thiện biểu đồ Chiến lược kinh doanh (KH-05/06/07/08/10)

Mở rộng `/app/strategy` thành lưới biểu đồ theo mẫu: đường xu hướng doanh thu 12 tháng, khung hòa vốn, xếp hạng điểm bán theo doanh thu, trạng thái tỷ lệ hủy chưa đủ nguồn, xếp hạng doanh thu theo món, donut tỷ trọng các nhóm chi phí đã có chứng từ, cột doanh thu/chi phí đã ghi nhận 12 tháng và mô phỏng doanh thu gộp theo giả định do người dùng nhập. Thêm RPC chỉ đọc `strategy_sales_breakdown` và migration `202611190045_strategy_sales_breakdown.sql` để tổng hợp doanh thu thuần theo điểm bán/món trong kỳ, chỉ trên phiếu posted; tên điểm bán/món theo quyền đọc tương ứng. Lượng trả vẫn riêng, không được gọi là hủy. Không tạo số lãi, điểm hòa vốn hoặc tỷ lệ chi phí trên 100đ doanh thu khi thiếu đầy đủ cơ sở; mô phỏng không thay đổi dữ liệu và không trừ giá vốn/chi phí.

Evidence cục bộ: `npm run db:types` thực thi toàn bộ 94 migration và sinh kiểu từ 69 RPC, gồm RPC mới; `npm run typecheck`, `npm run lint` và `git diff --check` đạt. `npm run build` chưa chạy qua do Windows trả `spawn EPERM` ở bước Next tạo tiến trình. Chưa chạy test suite, chưa áp migration lên Supabase/DEV và chưa kiểm tra UAT dữ liệu thật. Cần áp migration 045 lên DEV trước khi biểu đồ điểm bán/món hoạt động ở môi trường đó; các chart lãi/hòa vốn/hủy còn chờ nguồn nghiệp vụ đầy đủ.


## 20/11/2026 - Simplify inventory movement form (KH-01/KH-10)

Removed the required source/document/reason textbox from the quick receipt and issue dialog. The posting RPC still receives an automatically generated movement label and business date; user, timestamp, material, quantity, permission checks, idempotency and the immutable inventory ledger remain intact. Stock count behavior is unchanged.

Evidence: `npm run typecheck`, `npm run lint`, and `git diff --check` passed. No test suite run. No database changes, commit, push or deployment performed.

## 20/11/2026 — Receipt-level inventory pricing and correction (KH-01/KH-09/KH-10)

Migration `202611200046_inventory_receipt_prices.sql` stores each receipt's entered unit cost as a line snapshot, normalizes it to the standard inventory unit when the receipt uses a verified purchase-unit conversion, exposes dated receipt quantity/unit price/line value in inventory history, and adds a quantity-weighted receipt average to the material catalog. The catalog's verified recipe/reference price remains a separate field. The average is unavailable if any posted receipt through the selected date has unknown/legacy price.

Authorized users can correct a posted receipt's quantity and price from its history row with a reason. The original remains in the ledger; the RPC creates a linked reversal and replacement, stores the relationship/reason in `inventory_receipt_corrections`, uses version checks and idempotency, and respects closed periods and live inventory permissions. The UI fixture covers the filtered history and correction payload at 320–1440px.

Evidence: `npm run db:types` generated 95 migrated tables/70 RPCs; `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` (131/131), `node scripts/design-check.mjs --inventory` and `git diff --check` passed. No SQL was applied to Supabase/DEV; no deploy or authenticated cloud UAT was performed. Apply migration 046 to the intended DEV database before using the new fields/RPC there.

## 20/11/2026 — Live menu cost and redundant action buttons (KH-01/KH-11)

Migration `202611200047_product_catalog_live_recipe_cost.sql` removes the imported `catalog_sources.cost` value from the products catalog response and calculates `recipe_cost_vnd` from the product's effective linked recipe version and verified material prices on the selected date. Unlinked recipes and incomplete/unauthorized cost data return explicit status/null values; no legacy cost is substituted. The product catalog now labels this column `Giá vốn` and explains its source. Removed the product-row `Công thức` button and recipe-detail `Công bố / liên kết món bán` button/dialog at the user's request; the existing publish/link RPCs remain, but those two UI entry points are not available in this checkpoint. Apply migration 047 to DEV before using the live cost column there.

Evidence: local PGlite test confirms menu cost is computed from a linked recipe, changes with effective material price, ignores the imported legacy cost and stays null when unlinked. `npm run typecheck`, `npm run lint`, `npm test` (132/132), `npm run build`, `npm run test:commercial` (4 catalogs × 5 widths), `npm run test:recipes` (5 routes × 5 widths), and `git diff --check` passed. Tests use synthetic fixtures; no SQL was applied to Supabase/DEV and no deployment/cloud UAT was performed.

## 20/11/2026 — Attendance roster and date corrections (KH-02/KH-09/KH-10)

Replaced the attendance page's generic “Thêm mới” dialog with a date-based employee roster. Active employees come from the shared employee catalog; each row has worked status, start/end time, break minutes and computed hours. With valid times, checking “Đã làm” posts the shift; if times are incomplete, the row stays editable until saved. End times earlier than start are stored on the next calendar date. Existing shifts show checked and can be corrected on their selected date through `submit_entry` referencing the existing journal; unchecking asks for confirmation and uses the existing reversal/delete workflow. Payroll snapshots stay behind payroll permissions, departmentless staff are flagged, and server period/payroll locks continue to apply. No schema change was needed because `entry_workspace`, `submit_entry` and `delete_entry` already provide the required employee list, versioned corrections, idempotency, audit and lock checks.

Evidence: `npm run typecheck`, `npm run lint`, `npm test` (132/132), `npm run build`, `node scripts/design-check.mjs --entries`, and `git diff --check` passed. The browser fixture checked 50 page layouts at 320/390/768/1024/1440px, date reload, correction retry with the same idempotency key, overnight timestamps and no phone page overflow. Fixture data is synthetic; no Supabase/DEV SQL, deploy or cloud UAT was performed. Corrections remain blocked after payroll/month locking by the existing server rule.

## 20/11/2026 — Inventory Excel number formatting (KH-01/KH-09)

Exported stock quantity, minimum quantity and average receipt price as numeric workbook cells so Excel applies `#,##0.######`: integral values no longer display six trailing zeroes, while fractional values remain visible. Material codes remain text to preserve leading zeroes. The import parser accepts the numeric cells and continues to read only the dedicated additive receipt quantity for stock changes.

Evidence: `npm run typecheck`, `npm run lint`, `npm test` (137/137) and `npm run build` passed. The first sandboxed test attempt could not launch esbuild (`spawn EPERM`); the targeted Excel tests and full suite passed when rerun with subprocess permission. No schema/data changes, Supabase/DEV migration, deployment or cloud UAT.

## 21/11/2026 — Inventory Excel import review and confirmation UI (KH-01/KH-09/KH-10)

Restyled the import dialog as a review step with the selected file and business date, material/receipt/catalog-only/unpriced counts, additive quantity totals grouped by standard unit, a non-overwrite explanation, and an explicit unknown-price warning. The full preview table scrolls independently from the fixed confirmation footer. Each row labels “Cộng tồn” or “Danh mục”; an explicit 0 unit cost displays as `0 đ`, while a blank cost displays as “Chưa rõ”. The confirmation label distinguishes stock receipts from catalog-only updates. Mobile layout keeps the action visible and the table scrollable.

Evidence: `npm run typecheck`, `npm run lint`, `npm test` (137/137), `npm run build`, and `node scripts/design-check.mjs --inventory` passed. The Chromium fixture covered inventory routes at 320/390/768/1024/1440px and the import dialog at 320/1440px; it checked per-unit totals, missing-price text, explicit-zero vs null price payloads, a catalog-only row, confirmation, and no page overflow. The generic design command was first invoked without forwarding `--inventory` and stopped at a material-verification dialog; the direct inventory fixture passed. No schema/data changes, Supabase/DEV migration, deployment or cloud UAT.

## 21/11/2026 — Nhập số lẻ từ file Excel tồn kho (KH-01/KH-09/KH-10)

Workbook dùng định dạng số mặc định của Excel cho tồn, tối thiểu, giá và ô nhập để số nguyên không còn hiện dấu chấm thập phân thừa. Sheet Hướng dẫn nói rõ cột “Số lượng nhập thêm” nhận số lẻ tối đa 6 chữ số, ví dụ 1.2 và 3.32. Parser giữ nguyên số lẻ trong preview và RPC; chứng từ nhập vẫn cộng thêm, có idempotency và lịch sử.

Bằng chứng: `npm test` 138/138, `npm run typecheck`, `npm run lint`, `npm run build`, kiểm tra riêng parser/database 11/11 và `node scripts/design-check.mjs --inventory` đạt; fixture xác nhận preview tổng 1.2 + 3.32 = 4.52 và payload giữ từng số lượng. Không đổi schema/dữ liệu, không áp migration Supabase/DEV, không deploy/cloud UAT. Lần chạy sandbox đầu bị chặn tiến trình con (`spawn EPERM`); các kiểm tra được chạy lại và đạt.

## 21/11/2026 — Quản lý role tài khoản trực tiếp từ database (KH-10)

Trang Tài khoản & phân quyền chỉ dùng `profiles`, `user_roles`, `role_permissions` và `user_permissions` để liệt kê hồ sơ, role, quyền và trạng thái bật/tắt. Bỏ truy vấn liệt kê người dùng Auth gây cảnh báo và số đếm `—`; tìm kiếm theo tên/mã hồ sơ. Lưu quyền vẫn dùng `admin_assign_user`, giữ kiểm tra quyền server, audit, idempotency và bảo vệ Admin cuối cùng. Nút mời email vẫn dùng Edge Function vì đó là thao tác Auth riêng.

Bằng chứng: `npm test` 138/138, `npm run typecheck`, `npm run lint`, `npm run build`, và `node scripts/design-check.mjs --accounts` đạt. Fixture cho Auth list trả lỗi và xác nhận trang không gọi endpoint đó; role/quyền vẫn tải từ database, lưu qua RPC, mời mới làm mới danh sách profile và bố cục mobile đạt. Email/xác nhận Auth không được hiển thị trong màn phân quyền; schema không có cột email trong `profiles`. Không đổi schema, không áp migration cloud hay deploy; chưa UAT Supabase thật.

## 22/11/2026 — Nhập xuất Excel danh mục vật tư (KH-01/KH-09/KH-10)

Thêm **Xuất Excel** và **Nhập Excel** tại `/app/materials`. Workbook xuất toàn bộ danh mục theo quyền `materials.export`, kèm trang hướng dẫn và 10 dòng trống để thêm vật tư; các cột ID/phiên bản ẩn nhận diện bản ghi khi sửa. Workbook chỉ gồm trường danh mục (mã, tên, nhóm, đơn vị mua, cơ sở/đơn giá, tối thiểu, quy cách), không có tồn hiện tại và không thể tạo phiếu kho. Dòng mới để trống ID/phiên bản; dòng cũ giữ hai giá trị này. Xóa dòng trong file không xóa vật tư. Giới hạn 200 dòng, chống mã trùng và ô công thức; hộp thoại xem trước trước khi xác nhận.

Migration `202611220050_material_catalog_excel.sql` thêm `material_catalog_excel_export` và `import_material_catalog_excel`. Export yêu cầu quyền xuất. Import kiểm tra quyền tạo/sửa, đơn vị còn hiệu lực, mã/phiên bản optimistic lock; thực hiện toàn bộ file trong một transaction, ghi audit qua RPC lưu danh mục hiện có, chống gửi trùng và không đổi tồn. Bản ghi không đổi được bỏ qua; giá/đơn vị tính giá thay đổi phải qua quyền quản lý và duyệt, giá mới mang trạng thái `needs_verification`; lịch sử giá cũ giữ nguyên. Không xóa vật tư bằng Excel.

Bằng chứng: `npm run db:types` sinh kiểu từ 95 bảng/75 RPC; typecheck, lint, `npm test` (141/141), build và `node scripts/design-check.mjs --materials` đạt. Fixture UI xác nhận preview không tràn ở 320/390/1440px, retry dùng cùng idempotency payload; PGlite xác nhận import atomic, replay không tăng audit/trùng bản ghi, thay đổi giá chờ xác minh và không tạo chuyển động kho. Selector cũ trong fixture kiểm tra giá được đồng bộ từ “Xác minh giá” sang nhãn UI “Xác minh giá chuẩn”. Chưa áp migration lên Supabase/DEV; chưa deploy hay UAT cloud. Cần áp migration 050 và deploy ứng dụng trước khi dùng trên môi trường kết nối thật.

## 22/11/2026 — Sắp xếp danh mục vật tư (KH-01/KH-10)

Thêm sắp xếp thứ tự mặc định, tên A–Z, tên Z–A, mới nhất và cũ nhất trong bảng danh mục. RPC `material_catalog_sorted` sắp xếp trên toàn bộ tập kết quả đã lọc trước khi phân trang; đổi sắp xếp tự về trang đầu. Thời gian tạo vật tư quyết định “mới nhất/cũ nhất”; mã và ID phân định thứ tự khi trùng. RPC cũ được giữ lại; giá, tồn, quyền và lịch sử không đổi.

Bằng chứng: `npm run db:types` sinh 76 RPC; typecheck, lint, `npm test` (142/142), build, `node scripts/design-check.mjs --materials` và `git diff --check` đạt. PGlite kiểm tra thứ tự, phân trang trên thứ tự toàn cục, lọc, giá trị sort không hợp lệ, quyền và việc không lộ `created_at`; fixture Chromium kiểm tra lựa chọn gọi đúng RPC, reset offset và hiển thị từ 320 đến 1920px. Chưa áp migration `202611220051_material_catalog_sort.sql` lên Supabase/DEV; chưa deploy hoặc UAT cloud. Cần migration 051 và bản frontend mới trên môi trường dùng thật.

## 22/11/2026 — Quy cách vật tư bằng gam khi có lịch sử (KH-01/KH-10)

Vật tư có dòng kho hoặc công thức đã lưu không cho đổi đơn vị dùng/kho chuẩn ngay. Migration `202611220052_material_unit_lock_status.sql` bổ sung vào RPC cơ sở giá đơn vị chuẩn hiện tại và cờ khóa theo đúng điều kiện máy chủ; quyền xem vật tư vẫn được kiểm tra. Biểu mẫu khóa trường đơn vị chuẩn, giải thích lý do, đồng thời cho chọn gam làm đơn vị chứa của quy cách bao bì. Ví dụ `1 túi = 100 g` được quy đổi về đơn vị kho kg khi tính tồn/công thức. Quy tắc chặn đổi đơn vị chuẩn và các dòng lịch sử vẫn giữ nguyên.

Bằng chứng: `npm run verify` đạt, gồm type generation, typecheck, lint, 143/143 PGlite tests và production build. `node scripts/design-check.mjs --materials` đạt; fixture xác nhận trường kho bị khóa và xem trước `1 túi = 100 g`. Chưa áp migration lên Supabase/DEV, chưa deploy hoặc UAT cloud. Đổi hẳn đơn vị chuẩn của vật tư đã có lịch sử vẫn cần quy trình chuyển đổi/đối chiếu riêng.

## 22/11/2026 — Luân phiên bộ phận theo ca và tính lương theo vị trí (KH-02/KH-07/KH-10; liên kết KH-06)

Chấm công cho phép chọn bộ phận thực tế trên từng ca. Danh mục nhân viên lưu mức lương theo nhân viên, bộ phận và ngày hiệu lực; nếu chưa có mức lương cho bộ phận đã chọn thì chặn lưu để người quản lý khai báo, không tự lấy mức ở bộ phận khác. Ca lưu bộ phận thực tế, bộ phận chính tại thời điểm chấm và ảnh chụp mức lương; dữ liệu chấm công/lương cũ được giữ nguyên. Bảng lương tách dòng theo nhân viên và bộ phận, liệt kê mức lương/giờ công theo mức; chi tiết ca đánh dấu đổi vị trí và hiện bộ phận chính, bộ phận làm cùng lương đã áp dụng.

Bằng chứng local: `npm run verify` đạt (95 bảng/76 RPC, typecheck, lint, 144/144 test và production build); `node scripts/design-check.mjs --entries` đạt với 50 bố cục 320–1440px, lựa chọn bộ phận, mức lương và nhãn đổi vị trí; `git diff --check` đạt. Migration `202611220053_attendance_department_pay_rates.sql` chưa áp lên Supabase/DEV; chưa deploy hoặc UAT cloud. Việc còn lại: áp migration trong quy trình DEV được phép, deploy frontend và UAT; khai báo riêng các mức lương cho những bộ phận nhân viên có thể luân phiên.
## 22/11/2026 — Gọn bảng tổng hợp giá vốn (KH-01/KH-10/KH-11)

Trang `/app/cost` hiển thị cột “Cost nguồn” (không kèm chữ “tham khảo”) và ẩn nhãn “Bản nháp”; phần mô tả cũng chỉ nói cost tính từ BOM, giá vật tư và ngày hiệu lực. Bảng vẫn hiển thị cost đầy đủ hoặc “Chưa đủ dữ liệu”, kèm lý do khi chưa đủ. Đây là thay đổi giao diện: trạng thái phiên bản trong database, cost nguồn và lịch sử vẫn được giữ, không sửa dữ liệu. `npm run check`, `npm run lint`, `npm run build` và `git diff --check` đạt; không chạy test/fixture. Còn lại: UAT trên môi trường kết nối thật.

## 2026-11-22 — Quy tắc hiển thị số toàn web (KH-01/KH-09/KH-10/KH-11)

Đã chuẩn hóa formatter hiển thị số trên web: giá trị làm tròn half-up tối đa 2 chữ số thập phân theo locale vi-VN, bỏ số 0 tận cùng. Bao gồm tồn kho/kiểm kê, nhu cầu và đối chiếu nguyên liệu, sản xuất, công thức và cost, danh mục, chấm công/payroll, ki-ốt và dashboard. Không sửa phiên bản công thức/chứng từ đã lưu; khi lưu phiên bản công thức mới, sản lượng/mẻ làm tròn tối đa 2 chữ số như thành phần. Các formatter khác chỉ tác động lúc hiển thị; độ chính xác đã lưu và lịch sử chứng từ vẫn nguyên. VND hiển thị nguyên đồng ở formatter tiền nguyên đồng; tiền đơn vị lẻ tối đa 2 số.

Bằng chứng local: `npm run typecheck`, `npm run lint`, `npm run build`, `git diff --check` đạt. Không chạy test suite, không sửa schema hoặc dữ liệu; chưa làm UAT trình duyệt với tài khoản thật. Tiếp theo: commit/push checkpoint và UAT trên môi trường kết nối.

## 22/11/2026 — Sửa GitHub verify cho định dạng số (KH-01/KH-10/KH-11)

GitHub Actions run `45043505733` thất bại duy nhất ở `npm test`: test định dạng tiền vẫn mong đợi ba chữ số thập phân (`16.000,125`) sau khi giao diện được chuẩn hóa tối đa hai số. Cập nhật kỳ vọng thành `16.000,13`, đồng thời giữ kiểm tra độ chính xác bigint và parse/giá trị nhập. Bằng chứng local: `npm run verify` đạt — sinh kiểu DB không đổi (97 bảng/81 RPC), typecheck, lint, 150/150 test và production build. Commit `d1b59aa` đã push; GitHub Actions run `45044902023` đạt đủ `db:types`, diff sinh kiểu, typecheck, lint, tests và build. Không sửa schema/dữ liệu, không áp migration hoặc deploy.


## 2026-11-23 ? T?ng h?p ??n ??t h?ng, portal ?nh m?n v? giao h?ng (KH-12/01/03/04/05/10)

- Th?m RPC t?ng h?p theo ng?y: t?ng ??n c? m?, ?i?m b?n/?i?n tho?i, ng?y giao, s? l??ng, chi?t kh?u, chi ti?t, t?ng ph?i tr?, kho?n thu ?? c? v? ghi ch?; b?ng ma tr?n s? l??ng theo m?n ? ?i?m b?n. UI c? popup chi ti?t, Excel hai sheet v? in ngang c? logo.
- Danh m?c m?n cho t?i/x?a ?nh; portal c?ng khai ch? nh?n ?nh c?a m?n ?? c?ng b?. Th?m xem nhu c?u nguy?n li?u theo ??n approved/scheduled, t?nh qua BOM ?? c?ng b?, so v?i t?n ledger ?? hi?n thi?u. ??y l? d? b?o, kh?ng ph?i phi?u xu?t; nguy?n li?u v?n tr? l?c s?n xu?t.
- Giao ho?n t?t t?o ch?ng t? b?n h?ng li?n k?t v?i delivery v? kho?n ph?i thu t? snapshot gi?/chi?t kh?u, kh?a giao h?ng ch?ng tr?ng; th?c thu v?n b?ng ch?ng t? thu ri?ng. C?c quy?n sales/receivables c?n c? m?i b?t thao t?c giao.
- `npm run verify` ??t: sinh ki?u t? 97 b?ng/84 RPC, typecheck, lint, 152/152 test v? production build. `npm --prefix web run test:orders` ??t fixture responsive viewport 390px, kh?ng tr?n; ch? d?ng ph?n h?i fixture. CSDL d?ng c?c b? t? migrations; kh?ng ?p SQL Supabase/cloud, kh?ng deploy.
- C?n l?i: lu?ng h?ng h?y/h? tr? v? nh?n h?ng v?t l? v?o kiosk, gi? nh?n l?i v? c?n tr? n? ??n c? ch?a ???c n?i v? D04/D16 c?n ch?t. Hi?n summary hi?n th? ch?a ghi nh?n khi thi?u ch?ng t?, return support hi?n h?u kh?ng nh?p kho/kh?ng ghi thu chi/b? tr?.


## 23/11/2026 — Chốt giao đơn, trả/hủy và giá vốn kiosk (KH-12/01/03/04/05/10)

- Giao hoàn tất tạo chứng từ bán gắn với đơn/delivery, kiểm tra đủ thành phẩm và ghi giảm tồn một lần. Nguyên liệu tiếp tục bị trừ tại bước sản xuất; giao hàng không xuất nguyên liệu lần hai. Khi chốt giao chọn tiền mặt, chuyển khoản theo khoản thu thật hoặc để công nợ; khoản hàng trả trước đó tự cấn vào lần giao kế tiếp cùng điểm bán.
- Trả hàng có nhập số lượng, giá mua lại hoặc chiết khấu, ngày và kho kiosk đã nhận thực tế. Giá mua lại được lưu làm giá vốn của lô để kiosk hiển thị doanh thu, giá vốn, lãi gộp và giá trị tồn đã định giá. Lô lịch sử thiếu giá vốn vẫn để chưa xác định. Hủy tại điểm bán không nhập kho, giảm công nợ/doanh thu ngày ghi nhận và hiện riêng là hủy/lỗ; không cấn đơn sau. Các chỉnh sửa giữ chứng từ gốc và thêm dòng điều chỉnh/audit.
- Bảng tổng hợp đơn có mã/điểm bán và điện thoại/ngày giao/tổng số lượng/chiết khấu/chi tiết/trừ tiền đơn cũ/hủy-lỗ/thanh toán/hình thức thu/ghi chú; có ma trận số lượng theo điểm bán, tải Excel hai sheet có logo, in ngang. Có cảnh báo nhu cầu nguyên liệu dự kiến từ BOM và tồn; không tự ghi phiếu xuất hay thay thế bước sản xuất.
- Chỉnh kiểm tra giao diện đơn để kiểm tra luồng chốt công nợ, nhận hàng trả với giá nhập, popup tổng hợp/Excel/in và responsive 390px.
- Bằng chứng local: `npm run verify` đạt (DB types 99 bảng/87 RPC, TypeScript, lint, 153/153 test, production build); `npm run test:orders` đạt trên fixture (`cloudAuthTested=false`); `git diff --check` đạt.
- Còn lại: migration `202611230061_order_settlement_returns.sql` chưa áp lên Supabase DEV/production và chưa UAT với quyền/tài khoản/chứng từ thật. Kiosk gross profit hiện tính theo giá mua lại nhập cho từng lô; đây không phải lợi nhuận ròng toàn phần vì chi phí sản xuất/vận hành vẫn ở báo cáo riêng. Không áp SQL cloud, deploy hay sửa workbook/dữ liệu gốc.

## 23/11/2026 — Chỉnh giao diện popup tổng hợp đơn đặt hàng (KH-12/KH-10; hiển thị KH-04/KH-05)

- Thu gọn popup và tăng bề rộng desktop; gom ngày giao, Excel và in vào thanh công cụ; thêm số lượng đơn/món/điểm bán; chia bảng thành các khối rõ ràng, hướng dẫn cuộn ngang; ngày trống dùng trạng thái rỗng gọn. Logo chỉ hiện trên bản in. Bản mobile 320px/390px giữ trong màn hình.
- Chỉ thay cách trình bày. Nguồn đơn, trạng thái, số tiền, khoản thu, cấn trừ, hàng hủy/trả và nhu cầu nguyên liệu không đổi; không sửa database.
- Bằng chứng local: `npm run verify` đạt (99 bảng/87 RPC, TypeScript, lint, 156/156 tests, production build); `npm run test:orders` đạt với fixture tại 320px, 390px và 1280px, kiểm tra cuộn bảng và logo in; `git diff --check` đạt. Ảnh fixture nằm trong `output/design-parity/` (ignored).
- Còn lại: chưa UAT bằng tài khoản/dữ liệu thật, chưa áp SQL cloud hoặc deploy. Các migration giao hàng/trả hàng ghi ở checkpoint trước vẫn chưa được áp vào Supabase.

## 2026-11-23 — POS-style ordering catalog (KH-12/KH-10)

- Reworked the public ordering menu into compact product tiles: four columns on wide screens, three on medium layouts, two on phones, and one at very narrow widths. Each tile keeps the published image, name, price, and quantity controls; cart totals and order submission logic are unchanged.
- Verification: production build and `npm run test:orders` passed. Isolated public catalog fixture (`node scripts/design-check.mjs --public-portal --catalog-only`) passed grid-column assertions, quantity/cart totals, and no overflow at 320, 390, 768, 1024, 1440, and 1920px. The unisolated public portal fixture still times out later in an unrelated admin order-review step (`Xem đơn`). `git diff --check` passed. No database or live data changes.

## 2026-11-23 — Chẩn đoán lỗi tải ảnh món (KH-12/KH-10)

- Giao diện trước đây gộp mọi lỗi upload Storage thành một câu nên không phân biệt được bucket `product-images` chưa có, Storage RLS từ chối, lỗi mạng hay giới hạn tệp. Bổ sung ánh xạ thông báo cho upload và RPC lưu `image_path`; các thông báo khác giữ mã HTTP và phần lỗi ngắn để chẩn đoán. Giữ nguyên giới hạn JPG/PNG/WebP 5 MB, luồng RPC và kiểm tra quyền.
- Bằng chứng local: `npm run verify` đạt (DB types 99 bảng/87 RPC, TypeScript, lint, 158/158 tests, production build). Không chạy UAT Supabase Storage.
- Blocker: không có phiên Supabase trong môi trường hiện tại để đọc trạng thái project; chưa thể kết luận lỗi thật là thiếu migration 059 hay quyền Storage. Không áp SQL hoặc deploy.
- Bước tiếp theo: chạy truy vấn chỉ đọc kiểm tra `products.image_path`, RPC `save_product_image`, bucket và các policy `product_images_*` trong SQL Editor của đúng project; nếu cấu trúc đã có thì thử lại trên frontend đã nhận bản sửa để xem thông báo cụ thể và kiểm tra `products.edit`.

## 23/11/2026 — Giá vốn danh mục món và hộp nhập giá bán (KH-01/KH-11/KH-10)

- Đã đối chiếu luồng tính giá vốn: RPC `commercial_catalog` tính từ công thức đang liên kết/có hiệu lực và BOM; chỉ trả số khi đủ giá nguyên liệu, đơn vị và quy đổi hợp lệ. Không sửa công thức tính tiền, không biến thiếu dữ liệu thành 0.
- Bổ sung nút `Liên kết công thức`/`Công thức` ngay trong danh mục món, chọn công thức đã công bố và có hiệu lực đến ngày xem; tự điền lượng đầu ra hiện liên kết. Nhãn giá vốn thiếu dữ liệu giải thích các mục cần rà soát.
- Nút `Giá bán` mở trực tiếp form thêm giá; bỏ lịch sử giá và ô `Nguồn / lý do` khỏi luồng giao diện này. RPC vẫn nhận dấu nội bộ trung tính `Cập nhật trong danh mục món bán`; không xóa lịch sử giá đã lưu/audit vì giá là phiên bản bất biến theo ngày hiệu lực.
- Bằng chứng local: `npm run verify` đạt (99 bảng/87 RPC, TypeScript, lint, 158/158 tests, production build); `npm run test:commercial` đạt với fixture ở 320/390/768/1024/1440px cho bốn danh mục, gồm form giá không có history/reason và shortcut liên kết công thức; `git diff --check` đạt.
- Còn lại: không có phiên Supabase để xác định món nào thiếu liên kết công thức hay dòng vật tư nào chưa xác minh. Người quản lý cần dùng nút `Liên kết công thức` và bổ sung/xác minh công thức, giá vật tư hoặc quy đổi còn thiếu; chưa sửa dữ liệu cloud, chạy SQL hay deploy frontend.

## 23/11/2026 — Ma trận tổng hợp khách đặt hàng trong popup, Excel và bản in (KH-12/KH-01/KH-10)

Popup tổng hợp đã đổi để ma trận theo món và điểm bán là nội dung chính, kèm hàng tổng số lượng. Phần nhu cầu nguyên liệu từ BOM và đối chiếu tồn nằm ngay dưới, hiện trong popup, Excel và bản in. Ngày báo cáo định dạng ngày/tháng/năm. Excel mở ở tab “Bảng tổng hợp”; tab “Chi tiết đơn” giữ các trường số tiền, cách thu và ghi chú. Bảng duyệt đơn ngoài popup giữ nguyên theo yêu cầu.

Giữ bộ lọc hiện hành của nguồn: ma trận lấy đơn `approved/scheduled/fulfilled`; nhu cầu nguyên liệu lấy đơn `approved/scheduled` chưa gắn kế hoạch sản xuất. Đơn chờ duyệt vẫn hiện trong bảng duyệt nhưng không đi vào số lượng chuẩn bị hoặc nhu cầu vật tư, theo KH-01/KH-12. Không hardcode số trong workbook mẫu, không sửa nguồn workbook, schema hay dữ liệu cloud.

Bằng chứng: `npm run verify` đạt (DB types 99 bảng/87 RPC, typecheck, lint, 158/158 tests, production build); test Excel kiểm tra tab/ma trận/tổng/nguyên liệu; `npm run test:orders` đạt với fixture và xác nhận nội dung in/popup, cột tổng hiện trên desktop, bảng cuộn ngang trên mobile, không tràn ở 320px/390px/1280px; `git diff --check` đạt. Fixture không đăng nhập hay kết nối Supabase cloud.

Còn lại: chưa UAT dữ liệu thật hoặc triển khai frontend; không cần SQL migration cho thay đổi giao diện này.

## 2026-11-23 - Fix rejection of public guest orders (KH-12/KH-10)

- Root cause: the order-kiosk SQL bundle reapplied legacy migration 022 after the public portal migration 035. The old `review_order` always inserted a notification, but public guest orders have a NULL `customer_id`; `notifications.user_id` is NOT NULL, so review rolled back.
- Added migration `202611230062_public_order_review_guard.sql` to restore the public-order guards and avoid notifying a non-existent customer. The order-kiosk bundle now includes migration 062 after 061.
- The user's diagnostic query confirmed both test orders are public guest orders; `d4797aed` remains submitted and both review RPCs exist. The database hotfix has not been run from this environment; run migration 062 in Supabase SQL Editor, then refresh and retry.
- No SQL cloud execution or frontend deployment performed.

## 2026-11-23 — Sửa policy upload ảnh món (KH-12/KH-10)

- Ảnh chụp xác nhận tài khoản có `products.edit` và `products.view`; Storage có policy INSERT `product_images_edit`, cùng một policy INSERT chỉ dành cho bucket documents. Policy ảnh cũ truy vấn `public.products` trực tiếp trong điều kiện RLS của `storage.objects`, nên phép EXISTS còn bị RLS của bảng món áp thêm.
- Thêm migration `202611230063_product_image_storage_rls_fix.sql`: kiểm tra quyền, định dạng đường dẫn và ID món tồn tại bên trong hàm `SECURITY DEFINER` riêng; thay policy upload gọi hàm đó, vẫn chỉ cho `authenticated` có `products.edit` tải ảnh lên bucket `product-images`.
- Thông báo lỗi giao diện nêu đúng migration cần áp dụng thay vì chỉ yêu cầu kiểm tra lại quyền đã xác nhận.
- Bằng chứng hiện có: ảnh SQL Editor xác nhận quyền bật và policy tồn tại; ảnh Network ghi nhận lỗi Storage `new row violates row-level security policy`. Chưa chạy kiểm thử tự động hoặc áp SQL lên Supabase.
- Việc còn lại: chạy migration 063 trên đúng project `bpwqdwymqozgwfjyhseg` (nhánh `main`/PRODUCTION), deploy frontend, rồi thử tải ảnh lại. Chưa có quyền/phiên để tự áp thay đổi vào production.

## 2026-11-23 — Sửa quy cách bao bì dùng trong công thức (KH-01/KH-11/KH-10)

- Hộp xác minh vật tư luôn cho khai báo quy cách gói, kể cả khi đơn vị mua trùng đơn vị kho. Ví dụ giữ tồn theo `bì` và khai báo `1 bì = 100 cái`; công thức có thể chọn `cái`.
- Migration 064 sửa kiểm tra đổi đơn vị kho để tỷ lệ bao bì vừa nhập có thể xác minh lần đổi đó. Nếu chưa có tỷ lệ áp dụng được từ đơn vị cũ sang mới, thao tác vẫn bị từ chối; dữ liệu kho và công thức đã chốt không bị viết lại.
- Công thức tiếp tục dùng quy đổi theo ngày hiệu lực để tính nhu cầu/giá vốn; cập nhật thông báo lỗi và hướng dẫn trong biểu mẫu.
- Kiểm tra: `npm run typecheck`, `npm run lint` và `git diff --check` đạt. Fixture `npm run test:recipes` không khởi chạy được vì môi trường chặn tạo tiến trình con (`esbuild spawn EPERM`). Chưa áp migration lên Supabase hoặc triển khai frontend; cần UAT trường hợp kho dùng bì/công thức dùng cái.

## 23/11/2026 — Tách quy đổi công thức khỏi quy đổi nhập/kho (KH-01/KH-10/KH-11)

- Làm rõ điểm thiếu của checkpoint 064: quy đổi bao bì trước đó không đủ cho trường hợp vừa nhập vừa kiểm kho theo `bì`, nhưng công thức cần `cái`. Bổ sung ô riêng “Quy đổi riêng dành cho công thức” trong hộp xác minh vật tư; ví dụ `1 bì = 100 cái`. Sửa hướng dẫn ở màn tạo vật tư để phân biệt hai mục đích.
- Migration `202611230065_material_formula_specific_unit_conversion.sql` lưu tỷ lệ công thức bất biến theo phiên bản/ngày hiệu lực. Hàm chuyển đổi riêng chỉ được dùng khi xác thực/lưu BOM, xem chi tiết, tính nhu cầu và giá vốn công thức. Nhập kho, kiểm kê, tồn và sổ kho tiếp tục dùng đơn vị kho; không diễn giải tỷ lệ công thức như tỷ lệ tồn kho. Tỷ lệ tồn tại được giữ khi chỉ cập nhật metadata/giá, và cần xác minh lại nếu đổi đơn vị kho.
- Bằng chứng local: PGlite kiểm tra tình huống `1 bì = 100 cái` (lưu công thức 100 cái thành 1 bì, giá 12.000đ và tồn kho 2 bì vẫn là 2 bì), tỷ lệ được giữ sau cập nhật danh mục; migration được thực thi qua bộ test local. `159/159` test đạt; `npm run test:recipes` đạt ở 320/390/768/1024/1440px; fixture vật tư đạt ở 320/390/768/1024/1440/1920px và xác nhận payload giữ kho `bì`, gởi `100 cái` riêng cho công thức; `npm run typecheck`, `npm run lint`, `npm run build`, `git diff --check` đạt.
- Còn lại: chưa chạy SQL lên Supabase và chưa deploy frontend. Áp migration 065 sau migration 064 trên đúng project trước khi dùng giao diện mới, rồi UAT vật tư đũa với kho `bì` và công thức `cái`. Không sửa chứng từ hay snapshot cũ.

## 2026-11-23 — Cho phép xác minh chuyển đơn vị kho cũ khi mua và kho mới cùng đơn vị (KH-01/KH-10/KH-11)

- Ảnh UAT cho thấy vật tư đang có đơn vị kho lưu là `cái`, chọn đơn vị kho mới `bì`, nhưng hộp xác minh ẩn tỷ lệ vì đơn vị mua và kho mới cùng là `bì`. Máy chủ vì vậy chưa nhận tỷ lệ cần để quy đổi các dòng kho cũ.
- Hộp xác minh nay so sánh đơn vị kho đang lưu với đơn vị mới. Khi khác nhau, luôn hiện tỷ lệ nhập/kho, mặc định hướng từ đơn vị mua `bì` sang đơn vị kho cũ `cái`, và chặn lưu nếu chưa xác minh tỷ lệ. Tỷ lệ công thức vẫn là ô riêng.
- Bằng chứng local: test PGlite lưu 100 `cái` cũ, đổi chuẩn kho sang `bì` với `1 bì = 100 cái`, đồng thời lưu tỷ lệ công thức riêng; tồn cũ quy đổi thành 1 `bì`, định lượng công thức 100 `cái` quy đổi thành 1 `bì`. UI fixture xác nhận payload gửi cả hai tỷ lệ độc lập. `160/160` test, fixture vật tư ở 320–1920px, typecheck, lint và `git diff --check` đạt.
- Còn lại: chưa áp migration 064/065 lên Supabase hoặc deploy frontend; lỗi trên môi trường đang dùng sẽ còn đến khi cập nhật. Chưa ghi dữ liệu production.

## 2026-11-23 — Sửa độ rộng ô nhập quy đổi công thức (KH-01/KH-10/KH-11)

- Nguyên nhân: dòng quy đổi công thức có bốn phần tử nhưng dùng chung lưới năm cột của quy đổi bao bì; ô số lượng rơi vào cột dấu phân cách 20px và gần như không thấy.
- Tách lưới bốn cột cho dòng công thức và bố cục riêng ở màn hình hẹp; thêm kiểm tra hồi quy trên fixture trình duyệt để ô nhập rộng ít nhất 100px ở màn xác minh desktop.
- Bằng chứng: `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` (162/162), `node scripts/design-check.mjs --materials` (320/390/768/1024/1440/1920px) và `git diff --check` đạt. Fixture chỉ dùng dữ liệu tổng hợp, không ghi cloud.
- Còn lại: chưa áp SQL hoặc deploy frontend; giao diện đang dùng cần nhận frontend deployment theo quy trình bình thường.


## 2026-11-23 - Product catalog recipe cost auto-resolution (KH-01/KH-11/KH-10)

- Product catalog cost now prefers an existing effective product-recipe link; if absent, it resolves the latest published/effective product recipe with an exact matching product code. The exact-code fallback is read-only and does not create links or rewrite production/history.
- Removed the manual recipe-link action from the product catalog. Missing exact-code recipe remains "unlinked"; incomplete verified recipe/material pricing remains "incomplete".
- Added migration 202611230069 and a regression case covering automatic same-code matching with no link row, dated material cost, and existing unlinked behavior.
- Evidence: commercial-catalogs tests pass 7/7; full web suite had 161 passing tests and commercial test process failed to start due sandbox EPERM, then targeted commercial suite passed after approved child-process execution; diff check clean.
- Remaining: apply migration 069 to the intended Supabase database and deploy frontend through the normal deployment process. No cloud SQL or deployment was performed.


## 2026-11-23 - Store discounts and customer payment choice on orders (KH-05/KH-12/KH-10)

- Store-linked public orders load the effective discount for the link target and show the discounted total in the customer basket. The server recomputes the discount and stores it on order lines; clients cannot submit or override a rate. General anonymous orders without a store keep the public common-price/no-private-discount behavior.
- When an unlinked guest order is assigned to a store during review, the selected store's discount for the delivery date is snapshotted before approval. Reassigning a linked guest order also updates the snapshot; keeping the same store preserves the submitted snapshot. The approval queue then calculates discount and due total from saved order lines.
- Added customer payment preference (cash/bank) as a separate order snapshot. Review UI shows the customer's choice separately from posted receipt method and amounts; it does not record a receipt or mark the order paid. Idempotency fingerprints include the choice.
- Evidence: `web/tests/public-portal.test.ts` 9/9; full web suite 169/169; typecheck, lint and production build completed successfully for that checkpoint.
- Remaining: apply migration 070 to the intended Supabase database and deploy frontend through the normal process. No cloud SQL or deployment performed.


## 2026-11-23 - Fix customer order summary print layout (KH-12/KH-01/KH-10)

- Reworked print media layout for the approved order matrix and ingredient demand report. The modal and scroll container now print at natural height from the top of the page; the matrix can flow over pages and repeats its column headings. Removed the print-only blank space caused by the page behind the dialog remaining in document flow.
- Evidence: `npm run test:orders` passed in Chromium with a print-media regression assertion for top-of-page placement, natural overflow, repeated table headings, and inclusion of the ingredient demand section; full web tests 169/169; `npm run typecheck`, `npm run lint`, `npm run build`, and `git diff --check` passed. Build and Chromium checks used the local visual fixture only, without cloud writes.
- Remaining: visual check on the operator's actual browser/printer settings; no production deploy performed.


## 2026-11-23 - Fix inventory issue validation and shortage message (KH-01/KH-10)

- Root cause: the stock posting function rejected an issue if any daily balance anywhere in the material's history had ever gone negative. A later receipt could restore stock, but the historical negative day still blocked an issue even when the selected posting date showed enough stock.
- Migration `202611230071_inventory_issue_balance_diagnostics.sql` checks the projected balance from the entered movement date forward. Negative movements are rejected if they make the balance negative; positive receipts are allowed to repair existing deficits. Rejection details identify material, transaction date, requested/available/shortage quantities and first affected negative date.
- Inventory UI translates `INSUFFICIENT_STOCK` into a Vietnamese explanation with the material and exact quantities. Added SQL-history regression, error-message tests and a browser fixture for the insufficient-stock response.
- Evidence: targeted inventory tests 11/11; full web tests 173/173; Chromium inventory UI check passed at 320/390/768/1024/1440px including shortage copy; typecheck, lint, production build and `git diff --check` passed. Tests use local PGlite/browser fixtures only.
- Remaining: apply migration 071 to the intended Supabase database and deploy frontend through the normal process. No cloud SQL or deployment performed.


## 2026-11-23 - Align public menu quantity controls (KH-12)

- Root cause: product cards in the responsive grid have different content heights (name wrapping and optional store discount text). Their quantity controls followed the content instead of sharing a consistent bottom edge.
- Quantity controls now use the remaining vertical space in each stretched card, aligning across each menu row at desktop and mobile grid widths.
- Added a browser fixture assertion for quantity-control alignment across product rows.
- Evidence: `node scripts/design-check.mjs --public-portal --catalog-only` passed with the row-alignment assertion at 390/768/1024/1440/1920px and the one-column 320px layout; fixture-only, no cloud writes.
- Remaining: no production deployment performed.


## 2026-11-23 - Audit dashboard data sources and calculations (KH-06/KH-07/KH-08/KH-10)

- Audited `Tổng quan điều hành` (`dashboard_summary`), `Dashboard vận hành` (`dashboard_period_summary`), and `Chiến lược kinh doanh` (`dashboard_period_summary` plus `strategy_sales_breakdown`). All three implemented routes use authenticated Supabase RPCs; their SQL reads posted/source business tables and checks module permissions. Local fixture pages and test data are not the runtime data source for these routes.
- Confirmed local PGlite tests for posted sales, target, null-on-missing behavior and bounded period summaries: `web/tests/executive-dashboard.test.ts` 2/2 passed. No live Supabase/production connection or remote migration state was queried.
- Gaps found: strategy break-even, average portions/day, cancellation rate and profit are deliberately displayed as unavailable; the scenario calculator is local user-entered what-if math and is not saved. Strategy cost composition and 12-month cost history omit `recovery_expense_vnd` although the RPC returns it and the executive dashboard includes it in its conditional profit estimate. The Operations tab for store sales is explanatory text rather than a computed per-store breakdown; the strategy page has a separate per-store breakdown.
- The targeted order-return workflow test did not reach its strategy breakdown assertions because its local fixture inserts a production line with missing `recipe_version_id` (`23502`).
- Remaining: apply/confirm migrations on the intended Supabase environment and perform authenticated live-data UAT; clarify/fix the listed calculation gaps before treating these dashboards as complete. No cloud SQL or deployment performed.

## 2026-11-23 — Show revenue after recorded costs across dashboards (KH-05/06/07/08/09/10)

- Added migration `202611230072_dashboard_revenue_after_costs.sql`. The daily and period RPCs now compute sales revenue after discounts/valid revenue adjustments less recorded production material issues, estimated wages from posted SX/VP/BH shifts, posted office/fixed/marketing/recovery/other expenses, loan interest actually paid, and recorded depreciation. Principal repayments and cash receipts are excluded. Unknown or inaccessible cost sources keep the after-cost result unavailable; absent production-period costs count as zero only when the source is readable and there is no production activity needing that cost.
- Executive, operations, and strategy dashboards now label sales after reductions separately from revenue after all recorded costs. Period totals use the database aggregate, the strategy history uses complete period totals, and its cost composition includes recovery support, all-department wage estimates, and paid interest.
- Regression evidence: PGlite dashboard tests 2/2; full web suite 173/173; `npm run typecheck`, `npm run lint`, `npm run build`, and `git diff --check` passed.
- Limits/remaining: wages are estimated from posted shifts and saved pay snapshots; interest is included on payment date, not accrued date. Costs absent from the system or outside these tracked sources cannot be represented. Apply migration 072 to the intended DEV database and perform authenticated live-data UAT before relying on the updated KPI. No cloud SQL, production deploy, or live data access was performed.

## 2026-11-24 ? Optional topping recipes and order snapshots (KH-01/KH-10/KH-12)

- Added a separate `Topping` recipe kind using the same dated BOM and material cost calculation as other recipes. A dish recipe can configure which topping recipes are offered. The dish's displayed base cost stays separate; its detail shows each topping cost per output unit and per batch.
- The public order menu exposes only the published topping options for the effective dish recipe. Customer selections do not change the dish sale price. The order stores the chosen topping version, name/code, quantity and dated cost snapshot; the review view displays those lines separately.
- Added migration `202611230073_recipe_toppings.sql`; it has not been applied to Supabase. Frontend changes have not been deployed. No cloud SQL was run. No tests/typecheck/build were run for this checkpoint. Remaining: run project checks, inspect migration application in local DB, then apply to intended DEV and perform public-order UAT before deployment. Selected topping BOMs are not yet added to production plan material demand or stock issuance; that needs order allocation in production so multiple batches cannot consume the same topping demand twice.

## 2026-11-24 — Khôi phục chi tiết công thức và hiển thị topping (KH-01/KH-10/KH-12)

- Root cause từ Network: `recipe_detail` trả SQLSTATE 42702 vì migration 073 thêm truy vấn dùng bí danh `v`, trùng biến PL/pgSQL `v` đang giữ phiên bản công thức. RPC lỗi làm toàn bộ chi tiết và phần giá vốn topping bị ẩn.
- Sửa bí danh ở migration 073 và thêm migration 074 để sửa database đã chạy migration 073. Giao diện hiện giải thích cụ thể mã lỗi 42702 và migration cần áp dụng.
- Route/mục Topping đã có trong mã nguồn local tại `/app/toppings` và thanh điều hướng workspace. Bản trong ảnh chưa có frontend chứa thay đổi topping; cần cập nhật frontend để thấy mục này.
- Evidence: đối chiếu SQL của `recipe_detail`, migration 073, route map và `workspace-nav.json`; `npm run typecheck`, `npm run lint` và `git diff --check` đều đạt. Chưa chạy test, áp migration lên Supabase hoặc triển khai frontend. Áp 074 trên đúng DB và cập nhật frontend là bước cần thiết để khôi phục ứng dụng đang xem.

## 2026-11-24 — Khôi phục tải dữ liệu form sửa công thức (KH-01/KH-10/KH-11)

- Form sửa công thức tải recipe_versions cùng quan hệ nhúng recipes. Tách thành hai truy vấn bảng và ghép theo recipe_id để loại phụ thuộc schema cache/embedding ở PostgREST; giữ bộ lọc các phiên bản topping đã công bố.
- Lỗi truy vấn danh mục hiện kèm mã và message từ Supabase, giúp phân biệt lỗi truy cập/schema thay vì chỉ báo tên bảng.
- Kiểm chứng: `npm --prefix web run typecheck`, `npm --prefix web run lint` và `git diff --check` đạt. Chưa kết nối Supabase thật để xác nhận UI trên cloud; nếu query recipe_versions vẫn lỗi, thông báo mới sẽ cung cấp mã/message để xác định bước DB còn thiếu. Không áp SQL cloud hoặc deploy.

## 2026-11-24 — Sửa lưu lựa chọn topping trong công thức (KH-01/KH-10/KH-11)

- Xác định lỗi ở trigger audit dùng chung: private.record_change() cần cột id, version, updated_at, updated_by; bảng recipe_topping_options thiếu id và thông tin cập nhật nên INSERT lựa chọn topping bị lỗi. Bảng topping trong đơn hàng cũng thiếu version và thông tin cập nhật theo cùng hợp đồng trigger.
- Bổ sung đầy đủ cột ở migration 073 cho cài mới và migration 075 cho database đã cài 073; giữ nguyên audit, version và lịch sử các dòng topping. Khi RPC trả lỗi SQL có mã, form mở khóa dữ liệu và hiển thị message/mã lỗi để có thể sửa rồi gửi lại.
- Kiểm tra: typecheck và lint đạt; chưa áp migration lên Supabase hoặc deploy trong checkpoint này.


## 2026-11-24 - Order review revisions and print slip (KH-04/KH-05/KH-10/KH-12)

- Order review action buttons are compact SVG controls with accessible labels. Item counts display without trailing decimal zeroes.
- Added an audited RPC for add/edit/soft-remove of lines on submitted orders only. Removed lines remain in audit history; review, summaries, demand, delivery, and topping snapshots exclude cancelled lines. Existing approved/fulfilled orders stay locked.
- Added a printable order slip with seller branding, order code, delivery details, item quantities/prices and total. Per user choice it is explicitly an internal order slip, not a tax e-invoice.
- Verification: web typecheck and lint passed; git diff --check passed at initial checkpoint. Migration is not applied to Supabase and production was not deployed. Remaining: apply migration through the authorized release process and verify with live order data; legal e-invoice issuance needs company tax profile and provider integration.

## 2026-11-24 - 30-day audit log retention (KH-10)

- Added migration `202611240077_audit_log_30_day_retention.sql`: an admin-only RPC can delete audit rows older than 30 days, and a daily pg_cron job applies the same fixed retention rule automatically. Each purge that deletes rows records a new audit event with the cutoff and deletion count.
- The audit page now labels the policy and provides a confirmed admin-only cleanup button; it does not allow deleting recent logs or choosing a custom cutoff. Common action/table names remain translated for readability.
- Verification: `npm run typecheck`, `npm run lint`, and `git diff --check` passed. The migration has not been applied to Supabase; scheduled deletion will only start after the migration is applied to the intended database. No cloud SQL or deployment performed.

## 2026-11-24 - Automatic order-to-production planning (KH-01/KH-05/KH-10/KH-12)

- Added migration `202611240080_auto_order_production_plan.sql`. Approving a customer order now validates published product recipes and sale-unit ratios, creates or reuses the matching delivery-date/shift production plan, adds the ordered quantities, assigns the sole active ingredient warehouse, and marks the order scheduled. Topping BOM requirements follow the assigned plan warehouse.
- Approval creates planning demand only. It does not post production, inventory movements, delivery, sales, cash or receivables. Actual production and delivery RPCs remain the posting points. Orders without an effective recipe/ratio fail atomically. Multiple active ingredient warehouses without an already assigned matching plan also fail clearly; no arbitrary warehouse is chosen.
- Planning date assumption: when creating a new plan, production_date equals the order delivery_date because the app has no separate portal production-date rule. Existing matching plans retain their configured production date.
- Evidence: all migrations loaded in local PGlite; an end-to-end PGlite check approved a seven-unit order, created/linked a plan to the single active ingredient warehouse, reserved quantity 7, and confirmed zero inventory movements. `npm run typecheck` and `npm run lint` passed. Targeted TypeScript test execution was blocked by Windows `spawn EPERM` from esbuild; full tests/build were not verified.
- Remaining: resolve the production-date policy if production must precede delivery; configure a default or plan assignment rule if multiple ingredient warehouses are active; run the full web test/build suite in an environment that permits child process spawning; apply migration to intended DEV and perform live UAT. No cloud SQL or deployment performed.

## 2026-11-24 — Tự công bố topping cùng công thức món (KH-01/KH-10/KH-11/KH-12)

- Root cause: the recipe form listed only published topping versions; saving the product recipe rejected drafts; publishing a product recipe did not publish its selected topping; the public catalog independently looked up published topping versions. This forced a second publish action and could leave the customer catalog without the configured option.
- Added `supabase/migrations/202611240081_publish_toppings_with_product.sql`. Product-recipe revisions now retain the exact selected topping version. Publishing a product recipe validates and publishes selected draft topping versions in the same transaction; a failure leaves both unpublished. Legacy option rows are backfilled from the published topping version effective at the parent recipe date when available.
- Recipe editor now permits choosing saved draft toppings and explains that publication is automatic with the product recipe. Removed the standalone “Công bố topping” action. The public catalog returns only published topping versions tied to the effective published product-recipe version; it still requires the product to be published and its sale conversion/link to be effective.
- Evidence: PGlite recipe-catalog tests 12/12 passed, including draft topping save → parent publish → topping published → option present in the public catalog, and rollback of both publications when topping validation fails. `npm run typecheck`, `npm run lint` and `git diff --check` passed. No Supabase cloud migration or frontend deployment performed.
- Remaining: apply migration 081 through the authorized DEV release process and verify the real product conversion/link and public portal. If an existing option row has no topping version effective by its parent date, the legacy date-based published-version fallback remains in place; no cloud data was queried.
## 2026-11-24 — Sửa lỗi CI generated database types (KH-01/KH-10/KH-11/KH-12)

- GitHub Actions `CHIFAA standalone` dừng ở kiểm tra `git diff --exit-code -- lib/database/generated.ts`: migration 081 thêm `recipe_topping_options.topping_version_id` nhưng generated types chưa được cập nhật.
- Chạy `npm run db:types`, cập nhật generated output. Cập nhật test fixtures: selected product recipes publish before adding immutable lines; customer order approval now expects an auto-created plan and no revenue/stock posting; stable date assertions use SQL formatting.
- Evidence: 175/175 full web tests, `npm run db:types`, typecheck, lint, production build, and `git diff --check` passed. GitHub Actions has not yet rerun against the fix.
- No Supabase cloud migration or Vercel deployment was performed.

## 2026-11-25 - Recipe publication unit diagnostics (KH-01/KH-10/KH-11)
- Migration `202611250087_explain_recipe_publication_unit_blocker.sql` preserves the publication guard and reports the exact material code plus formula-unit conversion direction when BOM publication fails with `UNIT_NEEDS_VERIFICATION`. The recipe editor now translates this into Vietnamese instructions to verify the formula conversion in the material catalog. No ratio is inferred and no cloud SQL was applied.
- Evidence: added a PGlite regression asserting the missing material conversion is identified and the recipe remains draft. `npm test` ran 176 passing tests; the recipe-catalog test module could not start because Windows returned `spawn EPERM` (isolated retry failed before test execution). Typecheck and lint pass. Production build is blocked by the same `spawn EPERM`; rerun the recipe-catalog test and build when process spawning is available.
- Remaining: apply migration 087 to the target database before the editor can display the exact material and units. The reported conversion must be entered with verified evidence; this change does not invent it.

## 2026-11-25 - Order demand uses verified formula units (KH-01/KH-10/KH-11)

- The approved-order demand view had reused `private.bom`, whose output is intentionally in the material's stock unit for costing and inventory issues. That made a formula amount of 1 cái appear as 0.01 bì when the verified formula ratio is 1 bì = 100 cái.
- Migration `202611250088_order_demand_uses_formula_units.sql` changes only the customer-order demand summary: it converts BOM quantities to the effective, verified formula unit and converts available stock/minimum thresholds into the same unit for shortage status. Costing, production BOM snapshots, and posted inventory movements remain in stock units; existing snapshots are unchanged.
- Added a regression to `material-verification.test.ts` for 0.01 bag → 1 formula piece using the saved formula-only ratio. Validation: all 88 migrations loaded in a direct PGlite smoke run and the helper returned 1 formula piece for 0.01 bag; web typecheck and lint passed; `git diff --check` passed. The test runner itself remains blocked by Windows `spawn EPERM`. Migration is local only; do not expect the live page to change until the authorized database migration is applied. The formula ratio must be saved and verified with an effective date covering the order's delivery date.

## 2026-11-25 — Quy đổi công thức, công bố và báo cáo vật tư (KH-01/KH-10/KH-11/KH-12)

- Đối chiếu luồng Quy cách vật tư → lưu/công bố công thức nhiều tầng → duyệt đơn → tổng hợp/Excel nhu cầu → xem trước kế hoạch. Cột chi tiết đổi thành **Quy đổi công thức**, đọc trực tiếp tỷ lệ công thức đã xác minh theo ngày từ `material_resolutions`; hiển thị đơn vị nguồn, lượng công thức và ngày áp dụng. Chọn vật tư mới ưu tiên đơn vị công thức, giữ định lượng/đơn vị của dòng đang sửa.
- Thêm migration `202611250089_recipe_formula_conversion_and_reports.sql` (sau 087 và 088). Quy đổi công thức đi qua các đơn vị vật lý tương thích (kg/g, l/ml), cơ sở giá dùng cùng tỷ lệ; chặn tỷ lệ công thức mâu thuẫn quy cách đã xác minh. BOM dùng đơn vị kho của bản xác minh đúng ngày; phiếu kho và snapshot cũ không bị ghi lại. Phần giá chưa rõ vẫn là NULL.
- Khắc phục các lỗi phát hiện ở bước 087/088: chẩn đoán quy đổi chi tiết không còn làm sập toàn bộ catalog/báo cáo; nhu cầu giữ phần đã tính được và chỉ rõ món/topping thiếu dữ liệu; loại dòng đã hủy; đơn đã xếp kế hoạch vẫn được tính đúng một lần. Tồn sổ và mức tối thiểu được đổi sang đơn vị công thức sau khi lấy số liệu kho có nguồn; tỷ lệ công thức riêng không bị dùng làm thay đổi quy đổi nhập kho.
- Tổng hợp đơn và Excel ghi rõ tổng định lượng lý thuyết của đơn đã duyệt/đã xếp kế hoạch/đã giao; số này không tự thành nhu cầu sản xuất thêm. Xem trước kế hoạch hiển thị cùng đơn vị công thức cho lượng cần, tồn và quy cách mua; số nhu cầu đã lưu và snapshot sản xuất giữ đơn vị gốc.
- Giao diện hiện rõ trạng thái nháp/công bố và nút **Kiểm tra & công bố** có kiểm tra quyền, phiên bản mới nhất và chống gửi trùng. Lỗi ngày xác minh mới hơn ngày công thức con nêu cả hai ngày; cần tạo phiên bản con/món bắt đầu từ ngày có quy đổi, không tự áp tỷ lệ tương lai vào lịch sử. Sau xác minh/công bố, cache công thức và các báo cáo liên quan được làm mới.
- Bằng chứng: **196/196** kiểm thử local đạt, gồm 6 bài PGlite liên thông mới cho `1 bì = 100 cái`, kg↔gam, giá theo cái, công bố cây công thức, đơn duyệt có kế hoạch, đơn/dòng hủy, cộng món+topping, thiếu tỷ lệ, tồn chưa biết và snapshot bất biến. Do `tsx` bị Windows chặn spawn trong sandbox, lượt tổng chạy bằng Node với TypeScript loader local ở ignored `output/checks/ts-loader.mjs`; log ở `output/checks/formula-full-tests.log`. Typecheck, lint, sinh lại database types và build đạt (build chạy ngoài sandbox để tạo worker local). Kiểm tra trình duyệt `npm run test:recipes` đạt 5 route × 5 kích thước 320–1440px, kiểm tra cột/tỷ lệ/default đơn vị công thức, lỗi lệch ngày và gửi lại cùng khóa khi phản hồi công bố không chắc chắn; báo cáo/ảnh synthetic ở `output/recipe-design/`. `git diff --check` đạt. Đây là local PostgreSQL/browser fixture, chưa là Supabase live UAT.
- Chưa áp migration Supabase hoặc cập nhật frontend đang chạy. Cần áp 088 (nếu chưa có) rồi 089 và cập nhật frontend qua quy trình phát hành được phép; xác minh lại dữ liệu thực, tỷ lệ bán khác đơn vị đầu ra và ngày của các công thức con còn nháp. Không tự công bố bản nháp lịch sử hoặc đoán hệ số quy đổi.

## 2026-11-25 — Công bố cây nháp theo ngày chọn, sửa công thức nhận đúng phiên bản (KH-01/KH-10/KH-11/KH-12)

- Chẩn đoán từ ảnh: database trả `date=2026-11-17|formula_from=2026-11-25`; công thức món mới vẫn cố công bố công thức con nháp ở ngày cũ. Giao diện trong ảnh còn cột “Quy đổi kho” và thông báo cũ. Bước 089 trước đây chỉ chẩn đoán ngày; yêu cầu người dùng tự tạo lại từng công thức con chưa giải quyết trọn luồng lưu/công bố.
- Migration `202611250090_publish_recipe_tree_at_selected_date.sql` thêm RPC `publish_recipe_at(uuid,bigint,date,uuid)` có quyền edit/approve/materials:view, khóa cây công thức, optimistic version, idempotency và audit. Chuẩn bị bản sao forward của các nút nháp cần đổi ngày hoặc đổi liên kết con; giữ nguyên nội dung gốc, dùng chung một bản sao cho nhánh chia sẻ, giữ tham chiếu published, review issue, dòng chưa liên kết, tỷ lệ nguồn và cost_exempt. Công bố/lỗi rollback toàn transaction; không áp quy đổi tương lai vào ngày cũ. Bước lưu topping cũ cũng chuẩn bị cây nháp đúng ngày trước khi công bố.
- Bỏ giới hạn chỉ một bản published mỗi ngày; phiên bản mới hơn được chọn bằng ngày/revision và các bản cũ giữ nội dung/ID. Liên kết món bán cùng ngày cập nhật qua audit; các liên kết đang dùng công thức này (kể cả mã món khác) được giữ chính xác hệ số. Món đã đổi sang công thức khác không bị lấy lại; đổi đơn vị đầu ra không được kế thừa tỷ lệ không tương thích. Snapshot sản xuất, nhu cầu đã lưu và chứng từ kho không được ghi lại.
- Form gọi RPC mới cho mọi nhóm khi đủ quyền, nhận version_id/ngày thật được trả về, giữ cùng payload/key/expected version khi gửi lại phản hồi không chắc chắn. Sửa công thức con đang mở giữ đúng tên/nhóm và đọc lại recipes.version để lần sửa kế tiếp không xung đột giả. Danh sách công thức con hiện trạng thái, số phiên bản và ngày, không liệt kê phiên bản tương lai như lựa chọn hợp lệ. Thông báo thiếu RPC nêu bản cập nhật 090.
- Bằng chứng: **205/205** kiểm thử local đạt (`node --import ../output/checks/ts-loader.mjs --test --test-isolation=none tests/*.test.ts`, log ignored `output/checks/forward-publication-final-tests.log`), gồm 9 hồi quy PGlite mới về nháp cũ/quy đổi mới, shared graph, same-day edit, quyền/version/retry, rollback, topping cũ lúc lưu, tỷ lệ nguồn/liên kết khác mã và đổi đơn vị đầu ra. Ví dụ synthetic: 7 món × hệ số đã lưu 2 = 14 cái; tồn 2 bì × 100 = 200 cái. Bản nguồn cũ, snapshot sản xuất và kho không bị ghi lại. Sinh types từ 102 bảng/98 RPC, typecheck, lint, build cuối và `git diff --check` đạt. Browser `npm run test:recipes` đạt 6 route × 5 kích thước 320–1440px, không lỗi/overflow; kiểm tra lưu/công bố mọi nhóm, đổi ngày vẫn giữ đúng công thức con, bản forward được chọn, sửa tiếp dùng metadata version mới, thiếu 090 có giải thích và phản hồi không chắc chắn gửi lại cùng payload/key. Report/ảnh synthetic ở ignored `output/recipe-design/`. Build/browser cần quyền tạo worker ngoài sandbox Windows; toàn bộ kiểm tra local, chưa là Supabase Auth/Storage/Realtime hoặc dữ liệu live UAT.
- Chưa áp SQL cloud, chưa cập nhật frontend production. Cần áp 090 sau 089 và phát hành frontend cùng thay đổi này; giao diện cũ trong ảnh không tự có luồng mới chỉ nhờ chạy SQL. Dữ liệu thật cần kiểm tra lại trong môi trường phát hành được phép.
## 2026-11-26 — Owner duyệt mẫu PDF A5, xác nhận hóa đơn đã dùng mẫu (KH-05/KH-10/KH-12)

- Owner xác nhận `output/design-parity/sales-invoice-a5-long-fields.pdf` khá ổn và yêu cầu áp dụng cho hóa đơn. Đã đối chiếu component `SalesInvoice` được gắn vào chi tiết đơn, CSS in và ảnh render PDF: chính mẫu này đã được triển khai trong commit `c7922b3`; không cần sửa lại code hoặc quy tắc tiền. Bằng chứng kiểm thử code/PDF nằm ở checkpoint A5 bên dưới; lần này chỉ kiểm tra đọc và `git diff --check`, không chạy lại hay tuyên bố có kiểm thử mới.
- Nhánh local đang ahead origin 1 commit. Lần push trong sandbox không kết nối được GitHub; yêu cầu chạy ngoài sandbox bị automatic approval review từ chối vì lượt hiện tại chưa cấp quyền push rõ ràng và thao tác xuất nội dung repo lên remote. Không thử đường vòng. **Chưa push/chưa xác nhận triển khai bản A5**; cần owner cho phép rõ `git push origin chifaa-next-dev`, sau đó mới kiểm tra trạng thái Vercel. Không có SQL cloud hoặc dữ liệu nghiệp vụ bị sửa.

## 2026-11-26 — Đã phát hành hóa đơn A5 theo PDF owner duyệt (KH-05/KH-10/KH-12)

- Owner cấp quyền trực tiếp push trong lượt tiếp theo. Đã push `c7922b3` lên `origin/chifaa-next-dev`; Git xác nhận `ec61d75..c7922b3`. Không thay đổi runtime thêm sau các kiểm tra A5 đã ghi bên dưới.
- GitHub commit status xác nhận Vercel `success / Deployment has completed` lúc 13:21 ngày 26/11/2026 (Asia/Saigon). Deployment: https://vercel.com/thanhan10981s-projects/chifaa-combine-web/2GZyNwKj15kwPbgZfeXW2xVtAX4T ; bằng chứng ignored `output/checks/sales-invoice-a5-deploy.json`. Thông tin bị chặn push ở checkpoint trước là lịch sử, đã được giải quyết bằng quyền mới của owner.
- Còn UAT hóa đơn bằng phiên đăng nhập thật và máy in thật; chọn A5 dọc, tỷ lệ 100%. Không áp SQL cloud, sửa workbook hoặc ghi dữ liệu nghiệp vụ.

## 2026-11-27 — Chiết khấu gộp theo tổng đơn điểm bán (KH-05/KH-10/KH-12)

- Quyết định owner mới ghi đè quy tắc 26/11 theo từng món: cộng số phần của mọi món trong cùng đơn/link điểm bán. Tổng ≤50 áp dụng mức cài đặt ở Danh mục điểm bán; tổng >50 chỉ nâng điểm bán cấu hình 15% lên 17%, áp dụng cho tất cả món. Không cộng topping hoặc đơn của điểm bán khác.
- Đã thêm migration `supabase/migrations/202611270096_store_order_discount_tiers.sql`: server tính lại lúc gửi đơn link, gán điểm bán cho đơn công khai, và sửa đơn chờ/đã duyệt; giao diện giỏ hàng lấy cùng tỷ lệ. Audit giữ phần thay đổi snapshot, đơn/chứng từ đã chốt không tự thay đổi theo chính sách mới.
- Đã cập nhật helper frontend, kiểm tra PGlite cho tổng nhiều món, mốc 49/50/51, mức cấu hình 17%/0%, sửa đơn chờ/đã duyệt và snapshot cũ. Browser fixture xác nhận 49/50/51 = 15/15/17%, 25+25 giữ 15%, 26+25 chuyển mọi món lên 17%; giỏ khớp tổng tiền ở 390px và 1440px.
- Bằng chứng cuối: PGlite toàn bộ **239/239**, typecheck, lint, production build, browser fixture và `git diff --check` đạt. Một lượt test đầu có lỗi thứ tự fixture khi bỏ migration 092; đã cập nhật fixture để loại migration 096 trong kịch bản phục hồi rồi chạy lại toàn bộ thành công.
- Trạng thái: local implementation; chưa áp SQL cloud, chưa commit/push hoặc deploy. Giao diện/app và migration cần được phát hành cùng nhau; sau khi áp migration 096 mới kiểm tra UAT bằng link điểm bán thật.

## 2026-11-27 — Gọn màn hình sản xuất theo điểm bán (KH-03/KH-10/KH-12)

- **Trạng thái:** triển khai cục bộ; chưa áp migration Supabase, chưa deploy/commit.
- `/app/production` điều hướng sang `/app/entry-production`; bỏ mục khỏi menu và điều hướng nội bộ. `/app/entry-production` dùng bảng nhóm theo điểm bán, mặc định ngày giao tiếp theo là ngày mai; mở rộng xem đơn, số món, thành tiền, nhập sản xuất chính/thêm/lỗi và ghi qua `post_production_run` để tiếp tục snapshot công thức/xuất nguyên liệu/tăng thành phẩm một lần.
- Migration `202611260095_store_production_desk.sql` lưu xác nhận sẵn sàng append-only có audit/idempotency; xác nhận từng điểm bán và xác nhận tất cả kiểm tra tồn thành phẩm theo ngày. Giao hàng vẫn đi qua `fulfill_order_delivery_settle`, RPC hiện tại chặn thiếu tồn và ghi giao/thu/công nợ/trừ tồn nguyên tử.
- File chính: `web/features/operations/store-production-desk.tsx`, `web/features/operations/production-materials.css`, `web/app/app/[module]/page.tsx`, `web/components/app-shell.tsx`, `web/lib/navigation.ts`, migration 095, generated database types và kiểm tra deploy package.
- Đối chiếu yêu cầu: KH-03 giữ riêng chính/thêm/lỗi; KH-10 xác nhận có audit; KH-12 duyệt/chuẩn bị không ghi doanh thu và giao hàng không vượt tồn. “Lỗi SX” không gộp với hủy đơn khách/trả hàng.
- Kiểm tra: `npm run typecheck` đạt trước khi thêm RPC bulk; `npm run lint` đạt; `npm run db:types` đạt (103 bảng/104 RPC). Bộ `npm test` chạy 239 ca: 237 đạt; hai ca design-contract ở lượt đó đọc menu trước lúc khôi phục registry tuple `production` để giữ tương thích route, nên cần chạy lại test đích sau thay đổi. `npm run build` compile thành công nhưng typecheck khi đó phát hiện ký tự `\n` chèn nhầm ở test; đã sửa sau đó, cần chạy lại build. Lượt chạy sandbox báo `spawn EPERM`; lượt ngoài sandbox bắt đầu và migration package test đã đạt, nhưng test suite còn lại đã hoàn tất với hai lỗi design-contract cần xác minh lại.
- Limitation: readiness checks current stock but does not reserve it; order delivery rechecks inventory. Production batches persist store_id and source_order_ids linked to approved orders. Browser UAT has not been run.
- Bước kế tiếp: chạy typecheck/lint/build và test đích `design-contract` + `deploy-package`; kiểm tra diff; sau đó owner có thể yêu cầu commit/push hoặc áp migration môi trường DEV riêng. Không triển khai PROD.
- **Kiểm tra cuối (2026-11-27):** typecheck/lint/build đạt; test đích design-contract + deploy-package đạt 5/5; toàn bộ npm test đạt 239/239; git diff --check sạch. PGlite xác nhận SQL Editor bootstrap cài migration 095 và rollback thành công; chưa áp lên Supabase project nào. `spawn EPERM` chỉ xuất hiện khi chạy trong sandbox; lệnh ngoài sandbox chạy thành công.
## 2026-11-27 — Chỉ chiết khấu món được chọn trong chính sách (KH-05/KH-10/KH-12)

- Giữ nguyên migration 096 và thêm migration tiến `202611270097_order_discount_respects_selected_products.sql`: mức theo tổng số lượng vẫn xác định bậc chung, nhưng mỗi dòng chỉ nhận tỷ lệ khi chính sách đang bật và món có `eligible=true`. Món bỏ tick lưu `discount_rate=0`, kể cả khi tổng đơn vượt ngưỡng. Áp dụng khi khách gửi đơn, duyệt đơn, sửa đơn chờ duyệt và sửa đơn đã duyệt; đơn cũ không bị viết lại.
- Cổng đặt hàng tính/hiển thị theo `discount_eligible` của từng món; không hiện chiết khấu cho món bỏ tick. Bổ sung kiểm tra helper giao diện và sửa kỳ vọng PostgreSQL cho món được chọn/bỏ chọn.
- Kiểm tra: `npm run typecheck`, `npm run lint` và `git diff --check` đạt. Lệnh test gọi kèm filter nhưng npm script vẫn chạy toàn suite: 224 test thành công; hai file `public-portal` và `quantity-discount` không khởi chạy do Windows sandbox trả `spawn EPERM` ở esbuild. Chạy riêng file tiếp tục gặp cùng lỗi. `npm run build` cũng bị sandbox chặn `spawn EPERM`; cần chạy test mục tiêu/build trong môi trường cho phép tiến trình con.
- Chưa áp migration lên Supabase hoặc triển khai. Sau khi chạy kiểm tra mục tiêu, tiếp tục xác nhận migration 096 cài được trên schema local và UAT link điểm bán có cả món tick lẫn bỏ tick.

\n
## 2026-11-27 — Bảng tổng hợp giữ món phần và thêm dòng tổng nguyên cây (KH-01/KH-03/KH-10/KH-12)

- Đính chính commit `886961d`: không gộp/ẩn `CC` và `CCC`. Ma trận và Excel giữ nguyên hàng số phần đã đặt, hàng tổng ban đầu; thêm riêng hai hàng sau tổng: `Cơm cuộn TT (nguyên cây)` tính `CC × 12/14 + CC-NC`, và `Cơm cuộn chiên (nguyên cây)` tính `CCC × 10/16 + CCC-NC`, theo từng điểm bán.
- Tính phần quy đổi bằng Decimal; không cộng hai hàng bổ sung vào tổng số lượng món. Chi tiết đơn, lượng đã duyệt, nhu cầu nguyên liệu, kế hoạch và sản xuất không đổi.
- Kiểm tra: `npm run typecheck`, ESLint ba file sửa đổi, `git diff --check` đạt; `npx tsx --test --test-isolation=none tests/order-summary.test.ts` đạt 5/5. Test kiểm tra món phần vẫn còn, các món nguyên cây trực tiếp không đổi, hai dòng nguyên cây được cộng theo từng điểm bán và xuất sau dòng tổng trong Excel. Chưa áp SQL cloud, sửa dữ liệu đơn hay deploy.
## 2026-11-27 — Đồng bộ thứ tự món trên toàn bộ danh sách và bản xuất (KH-01/KH-03/KH-05/KH-10/KH-11/KH-12)

- Dùng chung menu theo ảnh: `CN-XXPM`, `CN-XXMY`, `CN-TERI`, `CN-GPM`, `CN-BV`, `CN-CNM`, `CC`, `CCC`, `CN-MY`; hai mã nguyên cây `CC-NC`, `CCC-NC` xếp cuối. Giữ món ngoài danh sách, không suy mã từ tên và không đổi tên/số lượng trong snapshot chứng từ.
- Áp dụng cho danh mục món và lựa chọn chính sách, cổng đặt hàng công khai/có tài khoản, giỏ hàng, chi tiết đơn, hóa đơn in, tổng hợp web/in/Excel và chi tiết đơn trong Excel, bảng bán hàng, sản xuất/kế hoạch theo điểm bán và danh sách công thức món/giá vốn. Danh mục công thức món và thực đơn công khai tải đủ các trang rồi sắp xếp trước khi cắt trang hiển thị.
- Tổng hợp khách đặt dùng chung `prepareOrderSummary`: giữ các món phần theo thứ tự ảnh; hai món nguyên cây chỉ nằm trong hai dòng tổng riêng sau `TỔNG SỐ LƯỢNG`, không lặp lại phía trên hoặc cộng vào tổng phần. Các tỷ lệ quy đổi ở checkpoint trước giữ nguyên; API nguồn/chi tiết đơn vẫn có đủ dòng đặt nguyên cây.
- Migration `202611270098_production_options_product_code.sql` bổ sung mã món vào JSON của `production_options` để màn nhập sản xuất cũ sắp xếp theo mã; giữ quyền, công thức và grants. Chưa áp lên Supabase/cloud. Các màn còn lại sử dụng mã đã có trong payload.
- Kiểm tra cuối: `npm run db:types` đạt (103 bảng/105 RPC), `git diff --exit-code -- lib/database/generated.ts` không có thay đổi; typecheck/lint/build và `git diff --check` đạt. Full suite `npm test` đạt 242/242, 0 fail. Log cục bộ được Git bỏ qua: `output/product-menu-tests-20261127.log`, `output/product-menu-build-20261127.log`.
- Full suite ban đầu phát hiện fixture test nâng cấp liên hệ bỏ 092/096 nhưng vẫn chạy 097 phụ thuộc helper của chúng. Đã sửa fixture `public-portal.test.ts` để bỏ cả 097 trong schema cũ; test đích và toàn suite chạy lại đạt. Không thay đổi logic chiết khấu hay migration 097.
- Còn lại: chưa kiểm tra giao diện bằng phiên đăng nhập thật; migration 098 chưa áp cloud. Chưa commit/push/deploy. Rollback giao diện bằng revert checkpoint; trường `code` thêm vào JSON của API là bổ sung tương thích với frontend cũ, không có dữ liệu nghiệp vụ cần đảo.
## 2026-11-27 — Sửa lỗi tải công thức sau sắp xếp menu; kiểm tra đơn và bản in (KH-01/KH-05/KH-10/KH-11/KH-12)

- Đã đối chiếu commit `3f88b5d` trên GitHub: workflow `45939874218` và deployment Vercel đều thành công. Lỗi công thức là runtime: frontend yêu cầu `p_limit=100` trong khi `public.recipe_catalog` chỉ cho phép 1–50 nên RPC trả `INVALID_QUERY`.
- Thêm `loadRecipeMenuPages` dùng đúng giới hạn 50; vẫn tải đủ dữ liệu rồi sắp xếp trước khi cắt trang 25 dòng. Không thay RPC/schema hay công thức/snapshot. Test mới gọi RPC PostgreSQL thật cho 56 công thức, kiểm tra hai lượt đọc 0/50 và thứ tự đầu/cuối.
- Chi tiết đơn sắp xếp tại thời điểm hiển thị để cả dữ liệu cache cũng theo menu; tương thích payload chưa có `return_supports` bằng danh sách rỗng. Giữ đủ món phần và nguyên cây trên chi tiết đơn/hóa đơn; tổng hợp và Excel giữ 9 món chính, dòng tổng, hai dòng nguyên cây theo ảnh.
- Browser fixture đã đạt: 6 trang công thức × 5 kích thước màn hình, tải 56 công thức trên ba trang hiển thị; danh mục 114 món sắp xếp toàn bộ trước phân trang; đơn/giao/thu hồi; thứ tự chi tiết; tổng hợp web và print khớp nhau; PDF tổng hợp 1 trang A4 ngang, hóa đơn 1 trang A5 dọc kể cả thông tin khách dài. Đã xem ảnh `output/design-parity/order-summary-print.png` và `sales-invoice-print.png`; dữ liệu giả lập, chưa UAT phiên Supabase thật.
- Kiểm tra cục bộ cuối: 25/25 test đích và full suite 243/243 đạt; lint, production build và `git diff --check` đạt. Log `output/recipe-order-fix-tests-20261127.log`, `output/recipe-order-fix-build-20261127.log` được Git bỏ qua. Bản sửa này không cần SQL cloud mới. Tiếp theo commit/push theo yêu cầu và đối chiếu CI/deployment của commit mới; chưa UAT dữ liệu thật.

## 2026-11-27 - Additional production after delivery readiness approval (KH-03)

- Page 04 now switches to a new run after the initial approval. It captures only additional production and defects; original main production is not resubmitted. `Duy?t s?n xu?t th?m` posts a separate batch through existing `post_store_production_run`, with recipe/material snapshots, idempotency key, store/order links, and readiness remains approved.
- Files: `web/features/operations/store-production-desk.tsx`, `web/scripts/store-production-check.mjs`. No new migration required.
- Evidence: `npm run typecheck`, `npm run lint`, `npx tsx --test --test-isolation=none tests/store-production.test.ts` (3/3), and `git diff --check` passed. Browser fixture was attempted but blocked by sandbox `spawn EPERM`. No cloud SQL applied and no live-account UAT.

## 2026-11-27 - VietQR bank receiving settings and transfer invoice QR (KH-05/KH-10)

- Added an administrator-only page under System Administration to configure BIN, account number and account holder for an existing bank account. The database RPC validates the fields, checks admin permission, uses an idempotency key and records changes through the existing audit trigger.
- At delivery settlement, selecting bank transfer and a configured account lets the operator print the invoice with a VietQR Quick Link image. The QR carries the entered payment amount and `THANH TOAN DON HANG <first 8 order ID characters>`; QR is omitted if required details or a valid amount are missing. No transfer is recorded merely by printing.
- VietQR's current documentation says the legacy `POST /v2/generate` endpoint stops on 2027-01-01; this implementation uses the documented Quick Link image endpoint instead. Account/payment changes remain local until the migration and frontend are released; no cloud SQL or production deployment was performed.
- Evidence: `npm run db:types`, typecheck, lint and production build passed; invoice/VietQR tests 4/4 and database tests 13/13 passed. Full browser print QA was not run.


## 2026-11-27 - Select VietQR bank from the live bank directory (KH-05/KH-10)

- Replaced the manually typed 6-digit BIN field with a bank selector populated from the official VietQR GET https://api.vietqr.io/v2/banks directory. The selector only includes banks marked transfer-supported, displays their short/full names and logo, and stores the selected bank BIN used by Quick Link.
- Added /api/vietqr/banks as a server-side proxy with a one-day cache; the browser no longer calls VietQR directly. Existing saved BINs are matched to the current directory; unmatched BINs are shown and must be replaced with a listed bank before saving.
- Evidence: typecheck, lint, production build, and targeted invoice/bank-list tests passed (5/5); git diff --check pending final review. The external list is parsed in tests, but no live-account UAT or cloud SQL/deploy was performed.

## 2026-11-27 - Compact bank receiving settings form (KH-05/KH-10)

- Tightened the bank settings card spacing and input heights. Bank selector and account number now share a row on desktop; account holder remains full width, and the layout collapses to one column on small screens.
- Evidence: `npm run typecheck`, `npm run lint`, `npm run build`, and `git diff --check` passed. No schema, QR, account, or payment behavior changed.

## 2026-11-27 - Select ingredient demand rows for printing (KH-01/KH-10)

- Added row checkboxes and a select-all control to the approved-order ingredient demand table. All rows remain selected by default; unchecked rows stay visible on screen but are omitted from print. If no materials are selected, the ingredient section is suppressed on paper. Changing delivery date resets selection to all. Excel export and demand calculations are unchanged.
- Evidence: `tests/order-summary.test.ts` passed 7/7; `npm run typecheck`, `npm run lint`, `npm run build`, and `git diff --check` passed. No SQL or cloud changes.

## 2026-11-27 - Show quantity times unit price in invoice subtotal (KH-05/KH-10)

- Split the invoice subtotal row so the previously blank quantity/unit-price area shows the grouped expression, such as `76 × 15.000`. Different prices or sale units render as separate addends to avoid combining unlike units. The subtotal amount, line rounding, discounts, and payable total are unchanged.
- Evidence: invoice tests passed 5/5, `npm run typecheck`, `npm run lint`, `npm run build`, and `git diff --check` passed. No SQL/cloud changes.

## 2026-11-30 - Clarify public order cart quantities and discounts (KH-05/KH-12)

- Each cart row now spells out quantity × unit price = gross line amount, the line discount rate and amount, and the payable line total. The overall discount and total remain based on the existing exact rounding rule.
- Added a focused unit test for 15% and 17% discounts and zero discount. Evidence: `npm run typecheck`, `npm run lint`, and `git diff --check` passed. Direct Decimal arithmetic check returned 2,250đ discount / 12,750đ payable at 15%, and 2,550đ / 12,450đ at 17% from 15,000đ. Full suite: 257/258 passed; the focused test could not start because esbuild was blocked by Windows `spawn EPERM`. `npm run build` was also blocked by `spawn EPERM`. No SQL/cloud changes or deployment.

## 2026-11-30 - Show public cart item count and total discount (KH-12)

- Added a bottom summary for total ordered quantity and total discount, retaining the payable total. Quantity uses the same aggregate used by the configured quantity discount rule.
- Evidence: `npm run typecheck`, `npm run lint`, and `git diff --check` passed. No SQL/cloud changes or deployment.

## 2026-11-30 - Public order slips and customer order history (KH-12)

- Public submissions now open a printable **Phiếu đặt hàng** using the saved order lines, prices, discounts, contact details, date, signature blocks and a VietQR account from bank settings when one valid receiving account is configured. Pending/rejected states are labeled so a request slip is not mistaken for proof of payment; QR is hidden for rejected/cancelled orders.
- Added an order-history RPC that reveals a public order only when both its UUID and the original random request key match the saved idempotency result. The browser stores these bearer keys locally; customers can view the last 50 orders submitted from that browser and see status changes on refresh/poll. This does not recover older orders or provide cross-device history without a customer sign-in/verification flow.
- Files: public shop UI/styles, shared sales invoice title/date/notice options, migration `202611300107_public_customer_order_history.sql`.
- Evidence: `npm run typecheck`, `npm run lint`, `npm run build`, and `git diff --check` passed. Database integration tests and customer UAT remain pending. Migration has not been applied to any cloud database; no deploy/commit/push.
## 2026-11-30 - Đổi ngày giao đơn chờ duyệt (KH-05/KH-10/KH-12)

- Thêm thao tác đổi ngày cho đơn `submitted` trong hàng đợi duyệt. RPC kiểm tra quyền duyệt, trạng thái, version và lý do; ghi cùng trạng thái vào lịch sử với ngày cũ/mới, lý do, đồng thời audit thay đổi bản ghi. Đơn đã duyệt không đổi được qua RPC này.
- Giá/chiết khấu snapshot của món được giữ nguyên; ngày giao mới sẽ được dùng cho kế hoạch khi đơn được duyệt. Migration `202611300108_submitted_order_delivery_date_changes.sql` chỉ chạy trong PGlite, chưa áp dụng lên Supabase/cloud hoặc production.
- Bằng chứng: test `approved-order-management.test.ts` 3/3; generated database types gồm RPC mới; typecheck, lint, production build và `git diff --check` đạt. Chưa UAT bằng tài khoản thật.

## 2026-11-30 - Khách xác nhận ngày giao trước khi gửi đơn (KH-05/KH-12)

- Bấm “Gửi đơn đặt hàng” mở hộp thoại xác nhận ngày. Khách có thể sửa ngày ngay trong hộp thoại; thực đơn, giá và topping được tải lại theo ngày mới, giỏ hàng được giữ nguyên, và món không mở bán ngày đó bị chặn. Chỉ gửi RPC sau khi ngày và dữ liệu ngày đó được xác nhận. Luồng gửi lại yêu cầu chưa rõ kết quả tiếp tục dùng cùng idempotency key, không hỏi lại/nguy cơ tạo đơn mới.
- Bằng chứng: `npm run check`, `npm run lint` và `git diff --check` đạt. Fixture `node scripts/design-check.mjs --public-portal --public-shop-only` khởi chạy được ngoài sandbox nhưng dừng ở bước topping catalog hiện có (đợi `.public-topping-options` quá 15 giây), trước khi chạy tới kiểm tra popup; cần điều tra fixture/UAT thêm.
- Không sửa SQL hay áp dụng migration/deploy. Yêu cầu còn mở: xác nhận popup và sửa ngày bằng trình duyệt fixture ổn định, sau đó UAT khách hàng.
## 2026-12-01 — Đặt điểm xem tồn ki-ốt dễ tìm hơn (KH-04/KH-10/KH-12)

- Trang `Thu hồi & ki-ốt` có nút `Xem tồn ki-ốt` ở đầu trang, cuộn thẳng tới bảng tồn theo lô. Nhãn ngày làm rõ tồn được xem tới ngày lọc; mô tả nhắc chỉ hàng thực nhận mới vào tồn và hàng tồn chưa phải doanh thu.
- Không đổi nguồn số liệu, công thức tồn, phân quyền, chứng từ hay migration. Bảng vẫn hiển thị theo lô (thực nhận, đã bán, còn lại) để truy nguyên nguồn; chưa có tổng hợp gộp theo món/kho.
- Đã đối chiếu `kiosk_report`: tồn lấy từ lô `received`, đến ngày lọc và trừ các lần bán đã ghi nhận. Chưa chạy kiểm thử giao diện trong checkpoint này; chưa áp SQL cloud hoặc deploy.
- Còn lại: nếu cần tổng tồn gộp theo món/kho, cần bổ sung truy vấn tổng hợp có phân trang/kiểm soát quyền; kiểm tra trình duyệt và UAT dữ liệu thật sau khi phát hành.
## 2026-12-01 — Thêm Thu hồi & ki-ốt vào sidebar (KH-04/KH-10/KH-12)

- Phản hồi owner xác nhận trang Ki-ốt chưa có lối vào sidebar. Thêm `Thu hồi & ki-ốt` dưới nhóm `Kho & tồn kho`, dùng route `/app/kiosk` và quyền `kiosk:view` hiện có; giữ nút nhảy tới bảng tồn ở đầu trang.
- Cập nhật design contract để menu mới là ngoại lệ được bổ sung ngoài danh sách phân hệ legacy. Không thay đổi nghiệp vụ, dữ liệu hoặc quyền truy cập.
- Bằng chứng: `design-contract.test.ts` đạt 3/3 khi chạy ngoài sandbox (sandbox ban đầu chặn tiến trình esbuild bằng `spawn EPERM`); `npm run typecheck` và lint file test đạt. Chưa deploy.

## 2026-12-01 - Rà soát bố cục trang Thu hồi & ki-ốt (KH-04/KH-10/KH-12)

- Đưa bảng tồn kho ki-ốt lên ngay sau bộ lọc ngày, trước hàng đợi phiếu; rút gọn tiêu đề bảng, phân cấp nội dung, làm gọn bộ lọc/phân trang và thêm màu trạng thái dễ quét. Bảng giữ cuộn ngang bên trong và giới hạn chiều cao trên màn hình nhỏ.
- Chỉ chỉnh cách trình bày và thứ tự hiển thị; không đổi phép tính tồn, nghiệp vụ trả hàng/bán, schema hay SQL.
- Bằng chứng: `npm run typecheck`, `npm run lint`, build và 9 bài test kiosk/design-contract đã qua; `git diff --check` sạch. `npm run test:design` (ngoài sandbox) đã đi qua các kiểm tra kiosk, sau đó dừng ở kiểm tra vật tư do timeout chờ nhãn `Đơn vị tính giá`; chưa xác nhận toàn bộ design suite. Chưa deploy.

## 2026-12-01 - Xuất hàng từ kho ki-ốt (KH-04/KH-10/KH-12)

- Theo xác nhận mới của owner, bổ sung phiếu xuất giảm tồn ki-ốt với lý do bắt buộc, liên kết theo lô thực nhận, lịch sử kiểm soát và hoàn tác quản trị có ngày nghiệp vụ. Xuất kho không tạo doanh thu; số tồn và giá trị tồn theo ngày trừ phiếu xuất còn hiệu lực. Bán hàng cũng kiểm tra số dư sau các lần xuất.
- Bằng chứng: kiosk workflow/PGlite 5/5, typecheck, lint, production build và `git diff --check` qua. Kiểm tra giao diện đã mở được biểu mẫu xuất; toàn suite dừng sau kiểm tra kiosk tại bước vật tư do timeout nhãn `Đơn vị tính giá`. Chưa áp migration lên cloud, chưa deploy.

## Checkpoint 2026-12-01 — Nhận hàng giao vào tồn ki-ốt, giá bán theo điểm bán

- Yêu cầu liên quan: KH-04 (tồn/nhận hàng ki-ốt), KH-05 (doanh thu, hóa đơn, chiết khấu), KH-10/KH-12 (quyền, lịch sử, giao diện). Yêu cầu mới của owner ưu tiên quy tắc cũ: đơn giao vào kho ki-ốt phải xác nhận số thực nhận; bán ra mới trừ tồn và tính hóa đơn theo giá/chiết khấu điểm bán.
- Đã thêm migration `202612010111_kiosk_delivery_receipts.sql`: lô nguồn giao hàng riêng với lô hàng trả, nhận hàng theo số thực tế, khóa đơn giao/dòng và kho ki-ốt, idempotency/audit, chống nhập lặp; mở rộng báo cáo tồn; bán ki-ốt dùng `commercial_offer` và `store_order_discount_rate` thay vì giá tùy nhập.
- UI `web/features/operations/kiosk.tsx` có danh sách đơn giao chưa vào tồn, hộp thoại xác nhận thực nhận theo món/kho, và xem giá/chiết khấu/thành tiền trước khi bán.
- Kiểm tra: `npm run db:types`, `npm run typecheck`, `npm run lint`, `npm run build`, `npx tsx --test --test-isolation=none tests/kiosk-workflow.test.ts` (6/6), `git diff --check` đạt. PGlite/build cần cho phép chạy tiến trình local sau lỗi sandbox `spawn EPERM`; không kết nối hoặc sửa Supabase cloud.
- Chưa hoàn tất quy tắc hạch toán đầu vào: `fulfill_order_delivery_settle` hiện tạo chứng từ bán/công nợ cho đơn giao đến `store_id`. Chứng từ nhận ki-ốt mới chỉ cộng tồn, không loại trừ hay đảo doanh thu/công nợ của chứng từ giao. Vì schema chưa liên kết `warehouse(kind='kiosk')` với cửa hàng/điểm bán và chưa có quy tắc đánh dấu đơn bổ sung ki-ốt, cần triển khai mapping và settlement riêng trước khi khẳng định không ghi nhận doanh thu trùng. Không tự sửa dữ liệu/chứng từ đã chốt; chưa áp migration cloud, chưa deploy, chưa commit/push.
# 2026-12-01 — P&L tháng lũy kế trên Dashboard vận hành (KH-05/KH-06/KH-07/KH-08/KH-10)

- `web/features/dashboard/operations-dashboard.tsx`: tải thêm tổng hợp từ đầu tháng tới ngày xem; hiển thị bảng P&L gồm doanh thu thuần, cost nguyên liệu, lãi gộp, nhân công ước tính theo ca, nhóm chi phí, lợi nhuận hoạt động trước lãi vay/khấu hao, lãi vay, khấu hao và lợi nhuận trước thuế.
- Công thức dự phóng: actual lũy kế ÷ số ngày đã qua × số ngày tháng; ghi rõ tuyến tính, không thay thế ngân sách. Tỷ lệ các khoản trên doanh thu thuần dùng Decimal. D01/D03 được giữ: doanh thu sau giảm trừ; hỗ trợ thu hồi là khoản chi riêng.
- Bằng chứng hiện có: `npm run typecheck`, `npm run lint`, `npm run build` và `git diff --check` đạt. Build lần đầu gặp sandbox `spawn EPERM`, chạy lại với quyền tạo worker thành công. Chưa chạy test ở checkpoint này. Chưa áp migration/cloud hoặc deploy.
- Còn thiếu để khớp toàn bộ mẫu Excel: tồn kho định giá theo nhóm và ngày kiểm gần nhất cần báo cáo định giá/tồn có nguồn; giá vốn, lợi nhuận theo món/điểm cần cost snapshot gắn lô/bán (không dùng công thức hiện tại để sửa ngược lịch sử); dòng tiền kinh doanh/đầu tư/tài chính cần phân loại ledger; ngân sách/forecast theo từng chỉ tiêu cần target amount đã xác nhận. Các ô chưa đủ nguồn phải tiếp tục hiện trạng thái thiếu dữ liệu.
## 2026-12-01 — Chỉnh hiển thị bảng Food cost (KH-05/KH-06/KH-08)

- `web/features/design/reference.css`: bảng có vùng cuộn ngang/dọc riêng; ghi chú nằm sau vùng cuộn, không bị dòng tổng che khi bảng rộng hơn màn hình.
- Chưa có kiểm tra trình duyệt ở kích thước người dùng; xác minh bằng lint/typecheck và diff check.

## 2026-12-01 — Chặn báo cáo tồn ki-ốt từ schema cũ (KH-04/KH-10)

- Rà luồng tồn: hàng trả được ghi thành lô `origin_kind=return`; hàng giao ki-ốt chỉ vào tồn sau khi xác nhận thực nhận và ghi lô `origin_kind=delivery`. Báo cáo trừ bán và phiếu xuất theo từng lô, giữ hai nguồn riêng.
- Phát hiện UI cũ cho phép thiếu `origin_kind`/`issued` và tự hiện mọi lô là “Hàng thu hồi”, khiến response từ RPC/schema cũ trông như dữ liệu hợp lệ. UI giờ yêu cầu cả nguồn lô, lượng xuất và danh sách đơn giao; nếu thiếu sẽ báo rõ cần áp dụng migration 110–112 theo thứ tự, thay vì hiển thị tồn sai.
- Bằng chứng local: kiosk workflow PGlite và contract tests 9/9 đạt; các bài hiện có kiểm tra riêng lô trả, lô giao thực nhận, bán trừ tồn, xuất trừ tồn và response schema cũ. Chưa truy cập/đối chiếu Supabase đang phục vụ ảnh, chưa áp migration cloud hoặc deploy.

## 2026-12-01 — Chi tiết Food cost theo món (KH-05/KH-06/KH-08)

- Thay phần tổng quan Food cost bằng bảng theo mẫu: giá/định mức mỗi phần, tỷ lệ và lợi nhuận gộp mỗi phần, đánh giá theo mục tiêu đã cài, lượng bán/doanh thu tháng, food cost và lợi nhuận gộp tháng, tỷ trọng doanh thu và tổng cộng.
- Doanh thu và lượng bán lấy từ phiếu bán đã chốt; giá và định mức lấy theo danh mục/công thức hiệu lực ngày xem. Định mức tháng là ước tính, không phải giá vốn snapshot lịch sử. Trường thiếu không quy về 0; thiếu mục tiêu hiển thị chưa đặt.
- Chưa xác minh typecheck hoặc dữ liệu thật trên Supabase; không áp SQL/deploy. Còn cần kiểm tra trên môi trường có quyền sales, products, recipes, materials và cấu hình mục tiêu.
## 2026-12-01 — Food cost thiếu cost theo món (KH-05/KH-06/KH-08)

- Sửa dashboard đọc thêm cost từ `recipe_catalog` khi `commercial_catalog` chưa trả cost món; chỉ dùng phiên bản công thức đã công bố và quy đổi `cost đầu ra × lượng bán / sản lượng đầu ra`.
- Trạng thái món thiếu cost phân biệt quyền, liên kết, công bố, quy đổi và cost vật tư/định lượng. Theo số trên ảnh, 1.915.892 / 4.541.800 = 42,2% Food cost; phần còn lại 57,8% là lãi gộp, không phải Food cost.
- Đã chạy `npm run typecheck`, `npm run lint`, `git diff --check`; chưa có kiểm tra runtime trên dữ liệu Supabase thật. Nếu fallback vẫn cho thiếu, tooltip mỗi món chỉ nguyên nhân trả về từ nguồn công thức.
## 2026-12-01 — Chẩn đoán chênh lệch tồn ki-ốt (KH-04/KH-10)

- Đã đối chiếu luồng hiện có: tồn phải lấy từ các lô `received` (hàng trả và hàng giao ki-ốt), rồi trừ bán ki-ốt và phiếu xuất còn hiệu lực tới ngày xem. Đơn giao chỉ vào tồn sau khi xác nhận thực nhận.
- Thêm `docs/standalone/KIOSK_STOCK_DIAGNOSTIC.sql`, chỉ đọc, gồm kiểm tra schema live, sổ chi tiết theo lô, tổng theo kho/món tách nguồn và đối soát nguồn giao/trả với lô nhập.
- Chưa chạy được SQL trên Supabase thật trong phiên này (không có kết nối DB/SQL Editor); vì vậy chưa có bằng chứng để sửa công thức báo cáo hoặc khẳng định dữ liệu đang phục vụ UI lệch ở đâu. Cần chạy script ở SQL Editor với ngày chốt khớp bộ lọc và gửi kết quả 4 phần trước khi viết migration sửa dữ liệu/công thức.
- Bằng chứng local: đối chiếu các migration `202611170021`, `202611230061`, `202612010110`–`112` và hợp đồng response của UI. Chưa áp SQL cloud, chưa sửa dữ liệu/chứng từ.
## 2026-12-01 — Hiện dữ liệu phiếu trả đã nhận ở Thu hồi & ki-ốt (KH-04/KH-10)

- Chẩn đoán theo kết quả SQL người dùng gửi: có 14 phần hàng trả đã vào các lô tồn nguồn `return`, nhưng khu vực xử lý phiếu không đọc các dòng này. Gốc lệch là khu vực chỉ lấy `sales_lines.returned` kiểu cũ; luồng mới ghi ở `order_return_supports`/`order_return_support_lines` và đã nhận hàng ngay.
- Thêm `return_history` vào RPC `kiosk_report` trong migration `202612010114_kiosk_return_history_report.sql`, lọc theo ngày nghiệp vụ trả, hiển thị điểm bán/món/số lượng/kho/trạng thái. UI ghép lịch sử đã nhận vào bảng xử lý; dòng lịch sử không có thao tác nhận lại nên không cộng trùng tồn. Giữ nguyên danh sách phiếu cũ đang chờ xử lý.
- Bằng chứng: typecheck/lint đạt; migration được nạp bởi PGlite và bài test xác nhận chứng từ trả thật xuất hiện với `received`/số lượng/kho; kiosk contract/workflow tests 9/9 đạt. Bài `workflows.test.ts` rộng còn lỗi có sẵn tại kỳ vọng 9.000 nhưng thực tế 8.500 (ngoài phần thay đổi này). `git diff --check` đạt.
- Chưa áp migration lên Supabase/cloud hoặc deploy frontend; cần phát hành migration 114 cùng web để dữ liệu hiện trên môi trường đang dùng.
## 2026-12-01 — Tự cộng tồn ki-ốt từ đơn giao hoàn tất (KH-04/KH-10/KH-12)

- Theo yêu cầu mới nhất, phiếu giao `posted` của đơn `fulfilled` tới điểm nhận DB09 tự tạo lô tồn `origin_kind='delivery'` theo đúng số lượng từng `delivery_item`, tại kho Ki-Ốt đã cấu hình trên cửa hàng. Đơn hủy/đơn điểm bán khác không tạo tồn. Migration `202612010116_kiosk_auto_receive_completed_deliveries.sql` backfill phiếu giao hoàn tất chưa có lô; lô nhận hiện hữu không bị nhân đôi hay thay số thực nhận.
- Nếu chỉ có một kho Ki-Ốt đang hoạt động, migration gán kho đó cho DB09. Nếu có nhiều hoặc không có kho, cấu hình để trống và luồng nhận thủ công hiện tại vẫn dùng được; không tự chọn một kho tùy ý.
- Báo cáo tồn giữ nguồn giao riêng và contract version 2; UI từ chối payload cũ. Test PGlite cập nhật để xác nhận đơn hủy không tạo tồn, đơn hoàn tất tạo đúng lô theo số giao, trừ bán và ẩn khỏi hàng chờ nhận.
- Chưa xác nhận dữ liệu Supabase live, chưa áp migration hoặc deploy. Chưa thay đổi hạch toán hóa đơn/công nợ; tiếp tục đối soát riêng việc doanh thu giao sỉ và bán lẻ ki-ốt để tránh kết luận sai.
## 2026-12-01 — Khắc phục chạy tiếp migration tự nhận tồn ki-ốt (KH-04/KH-10/KH-12)

- SQL Editor báo `kiosk_stock_warehouse_id already exists`; 12 dòng giao của hai đơn `383bf737`/`cfd31169` đang có 0 lô nhận. Migration 116 cho phép chạy tiếp khi cột đã có, giữ nguyên kho đã gán, tránh tạo trùng trigger/lô và chấp nhận report version 1 hoặc 2.
- Người dùng xác nhận cửa hàng có mã `ĐB09` (không phải `DB09`), cờ đích ki-ốt đã bật và kho Ki-Ốt `daea21b8-d475-4b04-90be-dbb8de418be0` đã gán. Migration 116 được sửa để dựa vào `kiosk_stock_destination`, không phụ thuộc mã cửa hàng bị sai.
- Chưa chạy lại migration trên Supabase và chưa xác nhận tồn sau backfill. Người dùng cần chạy toàn bộ migration 116 đã cập nhật một lần; sau đó đối chiếu từng `delivery_item` với lô `origin_kind='delivery'`.

## 2026-12-01 — Thu gọn thao tác bảng tồn ki-ốt (KH-04/KH-10)

- Trong cột thao tác bảng tồn, thay ba nút Xuất hàng, Ghi nhận bán và Hoàn tác thực nhận bằng icon SVG nội bộ; giữ tooltip và accessible name theo nhãn cũ. Các thao tác ở khu vực khác không đổi.
- Chưa chạy typecheck/lint hoặc kiểm tra trình duyệt trong checkpoint này.

## 2026-12-01 — Hiển thị giá gốc món trong tồn ki-ốt (KH-04/KH-10)

- Thay số liệu cột giá tồn bằng `product_prices.price_vnd` hiệu lực tại ngày nhận lô; giá trị tồn = giá gốc × lượng còn (thực nhận − bán − xuất). Giữ `unit_cost_vnd` riêng, không dùng giá thu hồi/giá vốn thay giá gốc.
- Migration 116 bổ sung `original_price_vnd`, `balance_original_price_vnd` và contract `kiosk_price_basis_version=1`; UI ghi rõ nhãn giá gốc.
- Chưa áp SQL lên Supabase. Chưa chạy typecheck/lint hoặc kiểm tra báo cáo với dữ liệu live.
- Lần chạy migration trên SQL Editor dừng ở `KIOSK_ORIGINAL_PRICE_PROJECTION_MISMATCH`; biểu thức giá vốn live không khớp chuỗi dự đoán. Patch được làm độc lập với `unit_cost_vnd`, chèn trường giá gốc sau lượng thực nhận. Cần chạy lại toàn bộ migration 116 đã cập nhật; chưa xác nhận kết quả live.

## 2026-12-01 — Báo cáo chi tiết tab 02 Sản xuất (KH-03/KH-06/KH-07/KH-08/KH-10)

- Thay nội dung tóm tắt tab `02 · Sản xuất` bằng bảng chi tiết theo mã/tên món, gồm sản xuất, lỗi và tỷ lệ lỗi trong ngày/tháng, bán thực tế, hủy sản xuất và tồn thành phẩm cuối ngày. Ngày lấy theo ngày tham chiếu; tháng tính từ ngày đầu tháng đến ngày tham chiếu.
- Migration `202612010117_operations_production_detail_report.sql` tạo RPC chỉ đọc, kiểm tra quyền dashboard và trả riêng nguồn sản xuất, phiếu bán điểm bán, bán ki-ốt, hao hụt sản xuất; tồn cuối ngày dùng `private.finished_goods_balance`. Sản xuất = chính + thêm; lỗi lấy `rejected_quantity`; tỷ lệ = lỗi / sản xuất. “Hủy” dùng bảng `production_waste`, không trộn hủy đơn hoặc hàng thu hồi. Dòng không có chứng từ giữ `—`; tổng phụ chỉ cộng cùng đơn vị món.
- Kiểm tra: `npm --prefix web run typecheck`, `npm --prefix web run lint`, `git diff --check` đạt. Chưa chạy migration trên PostgreSQL/Supabase, chưa xem giao diện trên trình duyệt hoặc xác nhận dữ liệu live.
- Còn thiếu: trong code hiện tại không thấy workflow ghi `production_waste`; vì vậy cột hủy sẽ là `—` cho tới khi nguồn này được ghi nhận. Cần quyền `sales` và `kiosk` để cột bán cộng đủ cả hai nguồn. Chưa áp migration/deploy.

## 2026-12-01 — Làm rõ KPI sản lượng nhiều đơn vị (KH-07/KH-08)

- Nguyên nhân KPI “Sản lượng sản xuất” không hiện số: `dashboard_period_summary` vẫn có sản lượng từng ngày, nhưng khi có hơn một `sale_unit` thì đặt `production_unit_consistent=false`; UI chủ động đặt tổng sản lượng kỳ thành `null` để không cộng phần/hộp. Không phải dữ liệu sản xuất bị xóa. Giờ công và chi phí lương lấy nguồn riêng nên vẫn có thể hiển thị.
- UI đổi giá trị KPI thành “Xem theo đơn vị”, kèm hướng dẫn xem bảng chi tiết tab Sản xuất; KPI năng suất ghi “Không tính chung” khi đơn vị hỗn hợp. Không thay cách tính nghiệp vụ hoặc SQL/RPC.
- Kiểm tra: `npm --prefix web run typecheck`, `npm --prefix web run lint`, `git diff --check` đạt. Chưa xác minh dữ liệu live hoặc giao diện trên trình duyệt.

## 2026-12-01 — KPI sản xuất đếm tổng sản phẩm (chỉ đạo mới nhất)

- Chủ dự án xác nhận KPI tổng cần đếm các món đã sản xuất như số lượng sản phẩm, kể cả mặt hàng có sale_unit khác nhau; yêu cầu này thay cách hiển thị “Xem theo đơn vị” vừa ghi ở checkpoint trước. UI giờ dùng tổng `produced` của dashboard và tính năng suất theo sản phẩm/giờ. Bảng chi tiết theo món vẫn giữ số lượng/đơn vị nguồn để kiểm tra.
- Kiểm tra cần chạy cho checkpoint này; chưa xác minh giao diện/dữ liệu trên Supabase live. Ghi chú: đây là tổng số lượng sản phẩm theo dòng sản xuất, không phải quy đổi khối lượng hay quy cách đóng gói.

## 2026-12-01 — Dashboard vận hành: tab 03 Kho (KH-01/KH-03/KH-07/KH-08/KH-10)

- Thay phần tóm tắt tab `03 · Kho` bằng bảng Nguyên liệu, Bao bì, Thành phẩm và Tổng; có số mặt hàng, giá trị, tỷ trọng, mặt hàng dưới tối thiểu và ngày kiểm kho gần nhất. Báo cáo snapshot theo ngày đang chọn, kể cả khi bộ lọc chung đang ở tuần/tháng.
- Migration `202612010118_operations_inventory_overview.sql` thêm RPC chỉ đọc. Vật tư lấy tồn sổ theo kho nguyên liệu duy nhất và nhân đơn giá danh mục đã xác minh trong đơn vị tồn chuẩn; thành phẩm lấy tồn sản xuất đã trừ giao, bán, hao hụt và điều chỉnh rồi định giá theo công thức/giá vật tư hiệu lực ngày xem. Thiếu tồn, giá, công thức, quyền hoặc kho duy nhất thì không giả thành số 0; tổng và tỷ trọng chỉ hiện khi định giá đầy đủ. Mốc kiểm kho gần nhất lấy từ phiếu kiểm kho đã chốt.
- Migration 116 được nới guard cho phép cài mới chưa có cửa hàng; vẫn chặn nếu đã bật đích ki-ốt nhưng kho đích không hợp lệ. Test contract ki-ốt cập nhật thêm `kiosk_price_basis_version=1`.
- Kiểm tra: typecheck/lint, sinh DB types, migration bootstrap và contract tests đạt; production build thành công. Full test trước khi sửa có 262/265 đạt; sau sửa, hai lỗi bootstrap/contract đã qua targeted tests, còn một test workflow độc lập kỳ vọng 9.000 nhưng hiện trả 8.500. Test/build sandbox ban đầu bị `spawn EPERM`; chạy lại test và build ngoài sandbox đã hoàn tất.
- Chưa áp migration lên Supabase, chưa deploy/kiểm tra dữ liệu thật. Giá trị thành phẩm là giá vốn công thức hiệu lực ngày xem, không phải định giá theo cost-lot sản xuất. Nguồn hao hụt dùng `production_waste`; kiểm kê thành phẩm/ngưỡng tối thiểu thành phẩm chưa có trong thiết kế này.

## 2026-12-01 — Dashboard vận hành: tab 05 Hiệu quả điểm bán (KH-05/KH-06/KH-10)

- Thay placeholder tab `05 · Điểm bán` bằng bảng đầy đủ các điểm bán đang hoạt động: doanh thu thuần hôm nay/tháng lũy kế, lượng bán, lượng/giá trị hủy, tỷ lệ hủy, giá vốn, lợi nhuận gộp, biên gộp và thứ hạng. Ngày/tháng lấy theo ngày tham chiếu; hạng xếp theo doanh thu thuần tháng giảm dần.
- Migration `202612010119_operations_store_performance_report.sql` thêm RPC chỉ đọc; ghép phiếu bán đã chốt, POS ki-ốt qua kho đích cấu hình và điều chỉnh doanh thu có ngày. Giá vốn tính theo công thức + đơn giá vật tư đã xác minh có hiệu lực từng ngày bán, cho lượng bán và lượng điểm bán chịu. Thiếu quyền hoặc giá/công thức thì giá vốn/lợi nhuận giữ trống.
- “Hủy” chỉ tính sự kiện hàng hủy tại điểm bán đã ghi nhận và chưa đảo từ chứng từ trả/hủy; tỷ lệ = lượng hủy / (lượng bán + lượng hủy); giá trị hủy là số tiền hỗ trợ lưu trên chứng từ. Không suy ra hủy từ giao trừ bán. Thiếu quyền Hàng trả được cảnh báo vì cả điều chỉnh doanh thu và phần hủy không đầy đủ.
- Kiểm tra: DB types, typecheck, lint, migration qua PostgreSQL nhúng và test `operations-store-performance.test.ts` đạt; production build thành công. Full test 265/266 đạt; còn một test cũ `workflows.test.ts` kỳ vọng 9.000 nhưng RPC hiện trả 8.500, ngoài thay đổi tab 05.
- Chưa truy vấn Supabase production, áp migration hoặc deploy; số điểm bán thật sẽ lấy từ các dòng `stores.active` trong DB khi migration 119 và web được phát hành. Cần xác nhận xem cấu hình `kiosk_stock_warehouse_id` của DB09 đã có trong production trước khi kỳ vọng POS ki-ốt xuất hiện trong bảng.
## 2026-12-01 — Tổng hợp tiền mặt/chuyển khoản thu từ đơn trên Dashboard vận hành (KH-05/KH-06/KH-10)

- Theo yêu cầu owner, thẻ trên Dashboard vận hành cần cộng tiền mặt + chuyển khoản đã thu từ đơn hàng; đây là tiền thu trong kỳ, không phải số dư quỹ cuối kỳ. Giữ `cash_balance_vnd` hiện có cho các màn hình/đối chiếu số dư và thêm `order_cash_bank_vnd` vào dữ liệu ngày.
- Migration `202612010120_dashboard_order_payment_totals.sql` cộng allocations của phiếu thu `posted` vào khoản phải thu gắn với sales document `posted`, phân loại tài khoản cash/bank; RPC chỉ trả chỉ tiêu khi có quyền payments, receivables, sales và kiosk để không trả tổng thiếu nguồn. UI tháng lũy kế cộng field này và đặt nhãn rõ là tiền thu từ đơn hàng.
- Test dashboard bổ sung tình huống một khoản thu tiền mặt và một khoản chuyển khoản được phân bổ đúng chứng từ; kỳ vọng tổng 30.000. Đã chạy test suite nhưng migration assertion đầu tiên sai do mảnh output; đã sửa fragment SQL sau lượt đó, cần chạy lại test targeted và verify. Typecheck/lint/build chưa chạy ở checkpoint này.
- Chưa áp migration Supabase/cloud hay deploy; số liệu live chỉ hiển thị sau khi migration và frontend cùng được phát hành.

## 2026-12-02 — Sổ tổng hợp bán hàng, thu hồi, hủy hằng ngày tại ki-ốt (KH-04/KH-05/KH-10)

- Thêm bảng theo ngày ở màn Thu hồi & ki-ốt. Mỗi ngày, đơn giao đã thực nhận đầu tiên vào cột nhận; những đơn sau chia sáng/chiều theo ca được lưu ở đơn. Ca không khớp hai nhóm được giữ riêng, không đoán ca. Thứ tự món theo mẫu: CN-XXPM, CN-XXMY, CN-TERI, CN-GPM, CN-BV, CN-CNM, Cơm nắm thường, CCC, CN-MY; món khác xếp sau.
- Bảng lấy danh mục món đang công bố và số liệu từ receipt lot giao, lot thu hồi đã nhận, phiếu hủy tại điểm bán, phiếu xuất kho ki-ốt và giao dịch POS ki-ốt đã chốt. Tiền bán cộng `round(số lượng × đơn giá snapshot)` từng dòng. Đơn giá chỉ hiển thị khi các dòng của món có cùng giá.
- Không gộp số lượng khác đơn vị ở dòng tổng. Cột xuất phản ánh phiếu xuất có lý do hiện có; schema chưa phân loại xuất sỉ. Cột hủy chỉ lấy chứng từ `destroyed` đã chốt, không suy hủy từ chênh lệch giao/bán.
- Migration `202612010121_kiosk_daily_product_summary.sql`; RPC chỉ đọc và kiểm tra quyền Ki-ốt, Món bán, Điểm bán, Hàng trả.
- Kiểm tra: sinh DB types (105 bảng/125 RPC), typecheck, lint, production build và test `kiosk-workflow.test.ts` 8/8 đạt, gồm đơn đầu tiên + ca sáng/chiều/chưa rõ ca trên PostgreSQL nhúng; `git diff --check` đạt.
- Chưa áp migration lên Supabase/cloud, chưa kiểm chứng dữ liệu live hoặc deploy. Cần áp migration 121 cùng frontend trước khi nghiệm thu trên dự án thật.

## 2026-12-02 — Sửa lỗi trang Thu hồi & ki-ốt khi phiếu nguồn đổi phiên bản (KH-04/KH-05/KH-10)

- Nguyên nhân: `kiosk_report` kiểm tra snapshot dòng bán trên mọi lô. Lô tự nhận từ giao hàng cũng giữ tham chiếu dòng bán, nên chỉnh sửa dòng nguồn hợp lệ khiến toàn báo cáo ném `KIOSK_SOURCE_CHANGED`; guard thao tác xuất/bán cũng áp nhầm kiểm tra đó.
- Migration tiến `202612010122_kiosk_delivery_lot_source_guard.sql` chỉ giữ kiểm tra snapshot cho lô thu hồi; lô `delivery` được bảo vệ qua trạng thái/quan hệ phiếu giao và đơn hoàn tất. Áp dụng cùng phạm vi cho báo cáo, bán/điều chỉnh lô và xuất kho; không cập nhật/xóa chứng từ hoặc tồn live.
- Kiểm tra: `kiosk-workflow.test.ts` 8/8 (gồm lô giao vẫn hiển thị và cho xuất/bán sau khi dòng bán đổi phiên bản; lô thu hồi cũ vẫn chặn xung đột), typecheck, lint và production build đạt.
- Chưa áp migration Supabase/cloud hoặc deploy; cần phát hành migration 122 cùng phiên bản frontend hiện hành để sửa trang live.

## 2026-12-02 — Gỡ thẻ Tồn thực nhận tại ki-ốt theo yêu cầu giao diện (KH-04/KH-10)

- Gỡ thẻ/bảng tồn thực nhận khỏi trang Thu hồi & ki-ốt theo ảnh người dùng gửi; giữ bộ lọc ngày, sổ tổng hợp bán hàng hằng ngày, danh sách đơn giao và xử lý phiếu thu hồi. Bỏ phân trang riêng của thẻ đã gỡ; RPC vẫn nhận offset tồn bằng 0.
- Kiểm tra mục tiêu: typecheck, lint, kiosk workflow PGlite và production build; chưa phát hành/deploy.
- Lưu ý chức năng: các nút xuất/bán/hoàn tác nhận vốn nằm trong thẻ tồn không còn hiển thị trên trang này sau khi gỡ thẻ.

## 2026-12-02 ? ??i t?n v? t?ch m?c ?i?m b?n ki-?t (KH-04/KH-10)

- ??i ti?u ?? trang v? nh?n ?i?u h??ng th?nh ??i?m b?n ki-?t?; chuy?n m?c t? nh?m ?Kho & t?n kho? l?n nh?m ?i?u h??ng ch?nh. Route `/app/kiosk` v? ki?m tra quy?n `kiosk:view` gi? nguy?n.
- ??i chi?u: `workspace-nav.json`, `routes.ts`, `app-shell.tsx`, trang kiosk v? `design-contract.test.ts`.
- Ch?a ?p SQL cloud ho?c deploy. Ki?m tra t? ??ng ?ang ch?y ? checkpoint n?y.
- K?t qu? checkpoint: `design-contract.test.ts` 3/3, `npm run typecheck`, `npm run lint`, `npm run build` v? `git diff --check` ??u ??t.


## 2026-12-02 ? B?ng t?ng h?p ng?y ki-?t: b? ghi ch?, n?i b?ng, s?p m?n (KH-04/KH-10)

- B? c?t Ghi ch? ?? n?i dung ghi ch? d?i kh?ng k?o gi?n chi?u cao d?ng; b?ng chi?m to?n chi?u ngang kh? d?ng v? gi?m min-width xu?ng 1.400 px.
- S?p x?p theo ?nh: CN-XXPM, CN-XXMY, CN-TERI, CN-GPM, CN-BV, CN-CNM, CC, CCC, CC-NC, CCC-NC; CN-MY v? m?n kh?c v?n hi?n ph?a sau. ?p d?ng ri?ng cho trang ki-?t, kh?ng ??i th? t? c?c m?n h?nh kh?c.
- Ki?m tra: `product-menu-order.test.ts` 3/3, typecheck, lint, build v? `git diff --check` ??t. Kh?ng s?a schema hay ?p SQL cloud.
## 2026-12-02 — Bổ sung tổng theo đơn vị, đủ số bán và sửa in bill cũ (KH-04/KH-05/KH-10)

- Bảng tổng hợp ki-ốt trước đó chỉ lấy doanh thu/số bán từ POS ki-ốt; bổ sung phiếu bán đã chốt của điểm bán được cấu hình nhận tồn ki-ốt, tránh đếm trùng phiếu đã gắn với POS. Doanh thu lấy từ `net_revenue_vnd` đã lưu, có fallback theo giá snapshot khi trường đó rỗng.
- Tổng số lượng hiển thị riêng theo từng đơn vị trong mỗi cột (ví dụ `3 Phần · 7 Hộp`), không cộng các đơn vị khác nhau; tổng tiền bán tiếp tục cộng chung. Migration `202612010123_kiosk_daily_product_summary_sales_totals.sql` là bản thay thế hàm 121; cần chạy sau migration 121 và các migration trước đó.
- Bill đặt hàng ki-ốt cũ bị trắng vì stylesheet hóa đơn mặc định ẩn `.sales-invoice`, trong khi trang lịch sử không nạp stylesheet và CSS in riêng không bật lại hiển thị. Nạp stylesheet hóa đơn và đặt hiển thị rõ cho bill trong màn hình/in.
- Kiểm tra: `kiosk-workflow.test.ts` + `kiosk-print.test.ts` 9/9 đạt trên PGlite và kiểm tra CSS; typecheck, lint, production build, `git diff --check` đạt. Full suite 268/269; còn lỗi đã biết ngoài phạm vi ở `workflows.test.ts:139` (kỳ vọng 9000, nhận 8500), thuộc luồng đối soát thu hồi.
- Chưa áp migration Supabase/cloud hoặc deploy; chưa kiểm tra máy in thật. Cần áp migration 123 cùng frontend trước khi kiểm tra dữ liệu thật trên trang.

## 2026-12-02 — Mục tiêu tùy chỉnh (KH-06)

- Thêm lựa chọn “custom” trong Kế hoạch & mục tiêu, nhập tên tự đặt (2–80 ký tự) và giá trị; tên trở thành mã metric ổn định trong kỳ để tiếp tục sửa đúng mục tiêu đã tạo. Bảng hiển thị tên tùy chỉnh. Không gán đơn vị hay ý nghĩa phân tích cho loại mục tiêu này.
- Migration `supabase/migrations/202612020124_custom_named_targets.sql` mở rộng validate RPC `submit_entry` cho metric `custom:<tên>` và bỏ giới hạn 100 chỉ với mục tiêu tùy chỉnh; metric hiện có vẫn giữ quy tắc cũ. Không áp migration lên cloud.
- Kiểm tra: `npm run typecheck` đạt. `npm run lint`, `npm test`, `npm run build` đang chạy/chưa có kết quả xác nhận ở thời điểm ghi checkpoint; `git diff --check` cần chạy lại sau dọn định dạng EOF. Chưa kiểm tra migration bằng PostgreSQL/PGlite hoặc UAT.
- Còn lại: chạy migration trước frontend khi phát hành; xác nhận với owner đơn vị và cách dùng mục tiêu tùy chỉnh trong dashboard/báo cáo nếu cần đưa vào tính toán.

## 2026-12-02 — Sửa migration mục tiêu tùy chỉnh sau lỗi source match (KH-06)

- Ảnh SQL Editor cho thấy migration `202612020124_custom_named_targets.sql` dừng tại `TARGET_FUNCTION_SOURCE_MISMATCH`: phép dò chuỗi đầy đủ phụ thuộc khoảng trắng/định dạng thân hàm `submit_entry`. Đã thay bằng tìm điều kiện có regex, báo riêng nếu không tìm thấy từng điều kiện, và không dựa trên whitespace cố định.
- Chưa chạy SQL trên database trong ảnh (đang gắn nhãn `main / PRODUCTION`). Migration cập nhật file vẫn cần được chạy/kiểm chứng bởi owner theo quy trình cloud; chưa xác nhận có phiên bản hàm `submit_entry` tương thích trên DB.
- Bằng chứng hiện có: diff xem xét; test suite đã khởi chạy nhưng chưa thu được kết quả trong checkpoint này. Chưa xác minh SQL bằng PGlite. Nếu database báo `TARGET_METRIC_CHECK_NOT_FOUND` hoặc `TARGET_VALUE_LIMIT_CHECK_NOT_FOUND`, cần lấy định nghĩa hiện tại của `submit_entry` để soạn migration khớp phiên bản đã deploy.

## Cập nhật 2026-12-02 — Thay cách lưu mục tiêu tùy chỉnh sau lỗi dò hàm lần hai (KH-06)

- Ảnh lỗi tiếp theo xác nhận regex không tìm thấy điều kiện trong định nghĩa `submit_entry` của DB. Đã bỏ hoàn toàn việc đọc/viết lại thân hàm đó. Migration 124 hiện tạo RPC riêng `save_custom_target`, dùng xác thực quyền, khóa kỳ, kiểm tra lịch sử `p_previous`, advisory lock, idempotency key, audit qua `entry_journal`, cùng lưu vào `target_periods`/`targets` trong một transaction.
- Frontend chỉ gọi RPC mới với mục tiêu tùy chỉnh; mục tiêu chuẩn tiếp tục dùng `submit_entry`. Hỗ trợ mở sửa mục tiêu tùy chỉnh đã lưu. Thêm test cho mục tiêu >100, sửa có tham chiếu, chống gửi trùng.
- Bằng chứng: `npm run typecheck` đạt. Test mục tiêu riêng chưa chạy được trong sandbox do Node/esbuild báo `spawn EPERM`; lint đang chạy, chưa có kết quả xác nhận. Chưa kiểm thử SQL/PGlite, chưa áp migration cloud. Không chạy trên `main / PRODUCTION`.

## Xác nhận 2026-12-02 — RPC mục tiêu tùy chỉnh độc lập (KH-06)

- Thay migration regex bằng `save_custom_target(...)`; không sửa `submit_entry`. Quyền targets:view/create/approve (và edit khi sửa), kỳ mở, `p_previous`, advisory lock, idempotency, `entry_journal`, `target_periods` và `targets` được xử lý trong một transaction. UI chuyển mục tiêu custom đến RPC này; mục tiêu chuẩn vẫn giữ luồng cũ.
- Bằng chứng cục bộ: `tests/connected-entry.test.ts` đạt 8/8 với PGlite; case mới xác nhận giá trị 250, sửa thành 275 qua tham chiếu, từ chối sửa không có `p_previous`, replay cùng key trả cùng kết quả. `npm run typecheck` đạt; `npm run lint` hoàn tất không báo lỗi; `npm run build` đạt sau khi chạy ngoài sandbox do worker báo EPERM; `git diff --check` đạt.
- Chưa áp migration lên Supabase/cloud hoặc deploy. Chưa UAT bằng tài khoản thật. Database trong ảnh trước đó có nhãn Production; không chạy SQL tại đó.

## 2026-12-02 — Sửa lỗi nhập mục tiêu tùy chỉnh (KH-06)

- Ảnh form cho thấy giá trị nhập `10.000.000`. Chuẩn hóa số trước khi gửi: dấu chấm nhóm hàng nghìn được bỏ, dấu phẩy thập phân đổi thành dấu chấm; `10.000.000` → `10000000`, `32,2` → `32.2`. Thông báo lỗi mục tiêu nay nêu định dạng/ quyền/ kỳ; lỗi PostgREST `PGRST202` báo rõ RPC chưa có trên database.
- Bằng chứng: typecheck và lint đạt; `connected-entry.test.ts` 9/9 (PGlite), có kiểm tra số nhóm hàng nghìn, dấu phẩy thập phân, thập phân dùng dấu chấm; build đang chạy ở thời điểm ghi. Chưa UAT trên Supabase.
- Do migration trước đó không chạy thành công, nhiều khả năng database chưa có `save_custom_target`; cần áp migration 124 bản RPC riêng lên project DEV rồi phát hành frontend tương ứng. Không chạy trên môi trường Production từ ảnh trước.
## 2026-12-02 — Dashboard vận hành hiển thị đầy đủ mục tiêu (KH-06/KH-07/KH-08)

- Bảng đối chiếu cuối Dashboard vận hành trước đây chỉ hiển thị bốn dòng cố định. Nay lấy tất cả chỉ tiêu đang hiệu lực trong các ngày của kỳ từ `dashboard_period_summary`, gồm chỉ tiêu tùy chỉnh; số thực tế chỉ hiển thị khi dashboard có phép tính nguồn hiện hữu (Food cost, nhân sự sản xuất, số dư tiền). Các chỉ tiêu chưa có phép tính tự động được ghi rõ, không gán số giả.
- Kiểm tra: typecheck và lint đạt. Bộ test web: 249/252 đạt; hai workflow suite không khởi tạo được do `spawn EPERM`, một test `entry-compact.test.ts` độc lập lỗi `INVALID_DEBT_NOTE` khi fixture công nợ thiếu ghi chú. Build cũng bị môi trường chặn `spawn EPERM`; `git diff --check` sạch.
- Còn lại: chưa chạy UAT màn hình với tài khoản thật; chỉ tiêu tỷ lệ hủy/lỗi/thu hồi, nhân sự quản lý, chi phí và lợi nhuận chưa có đối chiếu actual ở bảng này.
## 2026-12-03 — Làm rõ thao tác Sổ quỹ và đưa luồng tiền lên Tổng quan (KH-06/KH-08/KH-09/KH-10)

- Form quỹ cho phép ghi diễn giải phiếu; khi lưu lỗi, hiện thông báo theo mã nghiệp vụ, gồm trường hợp không thể ghi số dư đầu kỳ sau khi tài khoản đã có giao dịch, thiếu quyền, tài khoản ngừng hoạt động và kỳ đã khóa. Phiếu quỹ nhập tay sửa/hoàn tác theo cơ chế audit; giao dịch liên kết cần sửa tại phân hệ chứng từ nguồn.
- Dashboard Tổng quan đọc RPC `dashboard_cash_activity` để tổng hợp tiền vào/ra từ `cash_ledger` theo ngày và quyền `cash:view`. Số dư tổng vẫn để chưa đủ dữ liệu nếu còn tài khoản chưa có số dư đầu kỳ xác minh; tổng vào/ra không thay thế số dư hay doanh thu.
- Đã thêm test cho sửa/xóa phiếu quỹ có audit và tổng vào/ra khi số dư tổng chưa xác minh. Migration ban đầu gặp lỗi ghép định nghĩa dashboard; đã chuyển phần tổng hợp vào RPC riêng `dashboard_cash_activity`, giữ `dashboard_summary` và số dư tổng nguyên trạng. Đang chạy lại typecheck/lint/test/build; không áp migration cloud/deploy.
- Bằng chứng kiểm tra cuối checkpoint: typecheck và lint đạt; test tổng 236/241, trong đó 4 suite không khởi chạy vì spawn EPERM, 1 fixture payable cũ thất bại với INVALID_DEBT_NOTE. Test riêng Dashboard và build cũng bị spawn EPERM; chưa xác nhận thực thi migration trên PGlite/cloud hoặc UAT. Không áp migration cloud/deploy.

## 2026-12-03 — Chuẩn hóa số mục tiêu trên Dashboard vận hành (KH-06/KH-07/KH-08)

- Bảng “Ngưỡng vận hành” tiếp tục dùng mục tiêu hiệu lực từ snapshot `dashboard_period_summary` của PostgreSQL. Chuẩn hóa hiển thị: VND có phân nhóm hàng nghìn, phần trăm dùng một chữ số thập phân tối đa và không còn lộ scale 6 số (`32.200000%` → `32,2%`). Bao gồm tỷ lệ tùy chỉnh/nhân sự văn phòng và các giới hạn tiền.
- Thực tế chỉ lấy những phép đối chiếu đã có nguồn trên Dashboard: Food cost định mức, chi phí nhân sự SX và số dư tiền. Các KPI khác tiếp tục hiển thị chưa có đối chiếu; không thay bằng dữ liệu mẫu/0. Chưa có nguồn/mẫu số đã xác nhận cho một số ngưỡng như hủy/trả/lỗi và chi phí văn phòng/marketing trong bảng này.
- Files: `web/features/dashboard/operations-dashboard.tsx`.
- Kiểm tra: typecheck và lint đạt; test tổng 236 đạt/5 lỗi (3 file test và build helper bị `spawn EPERM`; 1 lỗi nghiệp vụ sẵn `INVALID_DEBT_NOTE` trong entry compact); production build bị `spawn EPERM`; chưa xác minh cloud/UAT.

## 2026-12-03 — Dashboard không đưa mục tiêu đã xóa vào đối chiếu (KH-06/KH-07)

- Xác định nguyên nhân: xóa mục tiêu được lưu lịch sử bằng `targets.active=false`; `dashboard_summary(date)` vẫn đọc mọi dòng hiệu lực theo ngày mà thiếu điều kiện `active`, nên mục tiêu tùy chỉnh đã xóa vẫn hiện.
- Thêm migration `202612030132_dashboard_excludes_inactive_targets.sql` để RPC chỉ chọn mục tiêu `active=true`, vẫn giữ lịch sử/audit. Test `executive-dashboard.test.ts` thêm mục tiêu tùy chỉnh inactive và khẳng định nó không xuất hiện trong JSON Dashboard.
- Kiểm tra: typecheck, lint, diff check đạt. Test tập trung không khởi chạy được do `esbuild spawn EPERM`; chưa xác minh migration với PGlite hoặc cloud. Cần áp migration 132 và phát hành bản web/database tương ứng để sửa trang đang chạy; chưa tự áp cloud/deploy.
# HANDOFF — 2026-12-03: Đối chiếu tự động mục tiêu vận hành

- Task / yêu cầu: Dashboard đối chiếu mục tiêu thực tế và trạng thái; KH-05, KH-06, KH-07, KH-08. Liên kết đúng doanh thu thuần, giao/thu hồi/hủy, lương theo bộ phận, chi phí, tiền và tồn kho.
- Đã làm: Dashboard dùng nguồn PostgreSQL hiện có cho Food cost, nhân sự SX/VP, doanh thu, chi phí cố định, lợi nhuận, tiền, tồn tối thiểu; bổ sung RPC lượng giao/thu hồi/hủy và nguồn lương VP. Tỷ lệ lỗi SX, hủy và thu hồi được nhóm theo từng đơn vị, không cộng cây/hộp/phần. Hiển thị mẫu số, lũy kế tháng và trạng thái so ngưỡng. Mục tùy chỉnh chưa có công thức vẫn báo thiếu định nghĩa.
- Files: `web/features/dashboard/operations-dashboard.tsx`, migrations `202612030133_operations_target_actuals.sql`, `202612030134_dashboard_management_labor_actual.sql`, generated DB types, `web/tests/target-reconciliation.test.ts`, `docs/standalone/TARGET_RECONCILIATION_DIAGNOSTIC.sql`.
- Công thức: tỷ lệ hủy/thu hồi = số lượng đã ghi nhận / số lượng giao, cùng đơn vị; lỗi SX = số lượng lỗi / tổng sản xuất; Food cost và nhân sự/chi phí = giá trị kỳ / doanh thu thuần theo nguồn dashboard. Tiền tháng là lũy kế đến ngày xem; số dư chỉ đối chiếu khi đã có số dư đầu kỳ xác nhận.
- Bằng chứng: `npm run check` đạt; `npm --prefix web run db:types` đạt (105 bảng, 131 RPC, migrations parse được); `npm --prefix web run lint` đạt; `git diff --check` đạt. Test PGlite mới bị chặn trước khi chạy vì Windows chặn esbuild (`spawn EPERM`). Người dùng gửi diagnostic kỳ 2026-12-01 đến 2026-12-03: có 20 chứng từ/118 dòng, doanh thu thuần 9.911.050 VND, 735 lượng giao, 29 lượng thu hồi, 3 lượng hủy; có nhiều đơn vị bán nên cần đối chiếu riêng mỗi đơn vị. Không ghi số liệu thực vào Git.
- Trạng thái: triển khai local chưa áp migration cloud/chưa deploy. Cần phát hành migrations 132–134 cùng frontend trước khi gọi RPC mới; diagnostic SQL chỉ đọc và trả aggregate, cần chủ dự án chạy trên Supabase SQL Editor rồi gửi JSON để kiểm tra dữ liệu/mẫu số thực tế.
- Cập nhật từ lần chạy diagnostic tiếp theo: tổng ca đã khớp 15; lượng theo Cây/Hộp/Phần đã tách được. Tỷ lệ hủy theo từng đơn vị đều dưới ngưỡng 2%; tỷ lệ thu hồi có số liệu theo đơn vị nhưng không có target `returnRate` đang hiệu lực để kết luận đạt/vượt. Số lượng legacy returned trong kết quả là 0, nên không thấy chồng lặp legacy với phiếu hỗ trợ thu hồi trong kỳ này. Không lưu số liệu kinh doanh chi tiết vào Git.
- Còn lại: migrations 132–134 và frontend chưa phát hành cloud; sau phát hành cần xác minh cùng kỳ trên Dashboard, đặc biệt quyền truy cập và đủ các nhóm đơn vị. Không đánh dấu UAT hoàn thành.
## 2026-12-03 — Bổ sung diễn giải và nhóm chi phí tùy chỉnh cho Sổ quỹ (KH-05/KH-08)

- Form phiếu chi hiển thị diễn giải chi tiết bắt buộc; phiếu thu/chi khác cũng có hướng dẫn ngắn. Giao diện tạo nhóm chi phí mới có tên và chọn dòng báo cáo nhận số liệu.
- Thêm bảng `expense_categories`, giữ 5 nhóm hiện có làm dữ liệu chuẩn, nhóm mới do RPC có quyền `expenses:manage` tạo và được audit. Không cho sửa/xóa nhóm để giữ nguyên ý nghĩa lịch sử của chứng từ; tên trùng không phân biệt hoa thường bị chặn.
- Dashboard gom chi phí nhóm mới theo dòng báo cáo đã chọn. Danh sách nhóm lấy trực tiếp từ PostgreSQL qua RLS; ghi phiếu vẫn đi qua `submit_entry`/`post_expense` và giữ diễn giải ở chi phí lẫn sổ quỹ.
- Migration: `supabase/migrations/202612030135_cash_expense_categories.sql`. Giao diện: `web/features/entry/entry-workspace.tsx` và CSS. Test hồi quy: `web/tests/cash-expense-categories.test.ts`.
- Bằng chứng: `npm run db:types` đạt (đã áp toàn bộ migration vào PostgreSQL nhúng); `npm run typecheck` và `npm run lint` đạt. Test hồi quy riêng không khởi chạy vì Windows trả `spawn EPERM` từ esbuild. Chưa áp migration lên Supabase/cloud, chưa deploy hoặc UAT dữ liệu thật.

## 2026-12-03 — Đối chiếu số lượng bán tại Điểm bán ki-ốt (KH-04/KH-05)

- Báo cáo ngày tính số bán theo từng món: nhận lần đầu + nhận thêm sáng/chiều/chưa rõ ca + cơm thu hồi đã nhận thực tế − xuất khỏi ki-ốt − hủy tại điểm bán. Các phép cộng tổng tiếp tục tách theo đơn vị.
- Giữ `recorded_sold` riêng để đối chiếu POS/chứng từ. Giá và thành tiền vẫn lấy từ chứng từ bán đã chốt; phép tính vật lý không tự tạo doanh thu hoặc chứng từ bán.
- Files: migration `202612030136_kiosk_sales_quantity_reconciliation.sql`, `web/features/operations/kiosk.tsx`, `web/tests/kiosk-workflow.test.ts`.
- Kiểm tra: `npm run db:types`, typecheck, lint và `git diff --check` đạt. Test kiosk và production build chưa chạy được do Windows trả `spawn EPERM` khi esbuild/Next cần tạo tiến trình con. Chưa áp SQL cloud, deploy hoặc UAT.
- Còn lại: sau khi phát hành migration cùng frontend, đối chiếu vài ngày thật tại ki-ốt, nhất là phiếu xuất (hiện nguồn ghi nhận là phiếu xuất kho có lý do) và hủy theo phiếu hỗ trợ; so số bán vật lý với POS và xác nhận nghiệp vụ nếu lệch.

## 2026-12-03 — Tạo điểm bán ki-ốt mới từ Danh mục (KH-04/KH-05/KH-10)

- Danh mục điểm bán có thao tác tạo cửa hàng con: tạo bản ghi điểm bán riêng, kho ki-ốt riêng và liên kết điểm cha. Điểm mới xuất hiện trên sidebar với trang ki-ốt riêng; báo cáo ngày, nhập nhận hàng, hàng trả, POS và luồng đơn giao dùng dữ liệu PostgreSQL hiện hữu theo cửa hàng/kho. Dashboard hiệu quả điểm bán đã tổng hợp theo store và kho đích đang hoạt động.
- Ngừng hoạt động dùng trạng thái active hiện có để ẩn khỏi sidebar/dashboard; không xóa vật lý chứng từ hoặc lịch sử.
- Migration `202612030137_store_kiosk_instances.sql`; không áp dụng lên Supabase/cloud, không deploy.
- Bằng chứng cục bộ: `npm run db:types` (106 bảng/136 RPC), `npm run typecheck`, `npm run lint`, `npm run test:db` (13/13), `git diff --check` đạt. Test kiosk workflow riêng chưa chạy được do Windows chặn esbuild `spawn EPERM`. Chưa UAT với tài khoản thật hoặc xác nhận dữ liệu Supabase.
- Còn lại trước phát hành: apply migration theo thứ tự trên môi trường DEV; kiểm thử tạo cửa hàng, nhận đơn giao tự động, hàng trả, xuất/bán, dashboard và ngừng hoạt động; xác nhận quyền người dùng cần có `stores:create`, `inventory:create`, `kiosk:view`.
## 2026-12-03 — Tách hiển thị cửa hàng và chọn nơi nhận hàng trả (KH-04/KH-05/KH-10)

- Sửa phản hồi sau UAT: bảng tổng hợp ngày ở trang cửa hàng con chỉ liệt kê món có biến động trong kho riêng, không đổ danh sách món công bố của ki-ốt chung. Lịch sử trả hàng hiển thị cửa hàng nhận theo kho đích.
- Trong duyệt đơn, luồng ghi nhận hàng trả yêu cầu chọn cửa hàng đang hoạt động có kho ki-ốt riêng và nhập số lượng thực nhận theo từng món. RPC phân giải cửa hàng thành kho đích và xác thực liên kết trước khi ghi sổ; nguồn đơn và khoản cấn trừ vẫn giữ nguyên liên kết.
- Cập nhật kiểm thử workflow để tạo điểm bán con, ghi hàng trả vào kho đã chọn và xác nhận báo cáo phạm vi điểm bán. Test workflow chưa chạy được do Windows chặn esbuild `spawn EPERM`; `npm run db:types`, typecheck, lint, `test:db` (13/13) và `git diff --check` đạt.
- Chưa áp migration lên cloud, deploy hoặc UAT lại trên trình duyệt/Supabase. Migration `202612030137_store_kiosk_instances.sql` cần chạy trên DEV cùng frontend trước khi kiểm tra.
## 2026-12-04 — Multi-item inventory purchase and linked finance (KH-01/KH-05/KH-09/KH-10)

- Added a grouped multi-item purchase dialog on current inventory. It collects quantities and unit prices, offers cash, bank transfer, or credit, and shows the calculated total. Cash/bank creates a named `purchase` expense and cash ledger outflow; credit creates one supplier payable with an optional due date.
- Added `post_inventory_purchase` to commit the receipt and its expense/payable in one database transaction with existing scoped permission checks, period validation, and an outer idempotency key. Added audit/version fields needed by the existing expense-category audit trigger and the `purchase` category in the `other` reporting bucket.
- Evidence: `npm run test:db` passed 13/13 with migrations applied through the new migration; `npm run typecheck` and `npm run lint` passed. Full `npm test` completed 218/230: 10 files could not start esbuild (`spawn EPERM`), one existing debt test failed `INVALID_DEBT_NOTE`, and the deploy-package test expects 105 tables while the current schema exposes 106. Focused purchase test also hit `spawn EPERM`; `npm run build` hit the same Windows process restriction.
- Remaining: run the focused purchase behavior test and visual browser review where process spawning is available. Migration is local only and has not been applied to Supabase/cloud; no deploy or real account UAT.
## 2026-12-04 - Resize multi-item inventory purchase dialog (KH-01/KH-05/KH-09/KH-10)

- Enlarged the purchase dialog to use nearly the full desktop viewport (up to 1480px), with larger material picker and purchase-line list, wider quantity/price columns, and larger controls. Kept the compact mobile layout.
- Evidence: `npm --prefix web run typecheck` passed; `npm run lint` passed; `git diff --check` passed. `npm test -- --runInBand` exercised many tests but exited nonzero because several test modules could not spawn esbuild (`spawn EPERM`) on Windows; it is not a clean full-suite pass. No visual browser UAT or build was completed.
- No schema/business workflow changes; no cloud migration or deployment.
## 2026-12-04 - Correct purchase dialog width override (KH-01/KH-05/KH-09/KH-10)

- The shared inventory dialog rule capped this dialog at 520px with higher CSS specificity, so the previous 1480px width was ineffective. Added a more specific width override up to 1600px (viewport minus 64px) and an explicit mobile width cap.
- Evidence: `npm --prefix web run typecheck`, `npm run lint`, and `git diff --check` passed. The previous full test/build attempts remain limited by Windows `spawn EPERM`; no new browser UAT performed.
- No schema/business workflow changes. Push follows the existing user request; Vercel behavior depends on its configured branch.
## 2026-12-04 - Give purchase lines the working width (KH-01/KH-05/KH-09/KH-10)

- Adjusted the dialog after review: the item entry list keeps the full dialog width and has larger row columns; the material picker is capped at 1080px and made shorter; total and payment sections are capped at 880px with more compact controls. Dialog is capped at 1480px. Mobile keeps a single-column layout.
- Evidence: `npm --prefix web run typecheck`, `npm run lint`, and `git diff --check` passed. No schema or business workflow change.
## 2026-12-04 - Fix retry of kiosk return migration (KH-04/KH-05/KH-10)

- The order review UI calls `record_order_return_event_for_store`, defined by migration `202612030137_store_kiosk_instances.sql`. The supplied Supabase SQL editor screenshot confirms migration execution stopped with `42701` because `stores.parent_store_id` already exists; therefore later RPC definitions in that run were not reached.
- Made the parent column and index additions idempotent, and changed the migration RPC definitions to `CREATE OR REPLACE` so the migration can be retried safely. Kept a specific PGRST202 UI message directing the operator to rerun the corrected migration on Supabase DEV; the same idempotency key remains available for retry after the RPC is installed. No cloud SQL was applied.
- Evidence: `npm --prefix web run typecheck`, `npm run lint`, `npm --prefix web run test:db` (13/13), and `git diff --check` passed. The order workflow test could not start because Windows blocked esbuild with `spawn EPERM`. No browser UAT or production build.
- Remaining: run the corrected migration on Supabase DEV, then retry this exact return flow and verify the created kiosk lot and next-order credit.

## 2026-12-04 - Simplify kiosk daily quantity display (KH-04/KH-05/KH-10)

- Removed the extra “Chứng từ bán”/“Phiếu” quantity sublabels from product and total rows so the reconciled sold quantity is shown by itself. Kept the per-unit total joined in one cell (for example Hộp · Phần) while retaining unit labels; different units are not arithmetically combined without a verified conversion.
- Confirmed the reconciliation formula already matches the requested definition: received + all additional receipt shifts + returned − kiosk issues − destroyed at store. Revenue remains based on posted sales documents.
- Follow-up per user clarification: footer totals now sum the numeric quantities across Hộp and Phần and display only the number, without unit names. Product rows retain their own item unit. This is presentation-only; ledger calculations and revenue are unchanged.
- Evidence: `npm --prefix web run typecheck`, `npm run lint`, `npm --prefix web run test:db` (13/13), and `git diff --check` passed. The focused kiosk workflow test and production build could not start because Windows returned `spawn EPERM` for esbuild/Next.js. No browser UAT.
- Remaining: confirm the visible summed totals in the browser with live data.

## 2026-12-04 - Align recipe and operations food cost (KH-01/KH-05/KH-07/KH-10/KH-11)

- Added dated per-linked-product recipe cost to `recipe_detail`, calculated with the same `recipe_cost(version, linked quantity, date)` used by the operations report. Restricted recipe-catalog sale-ratio lookup to links effective on the selected date.
- Operations Dashboard now labels `Food cost/lượng` as a period weighted average and explains its denominator: total dated recipe cost divided by sold + store-borne quantity. Recipe detail shows the linked product's dated per-sale cost beside the recipe's batch/output cost, clarifying the comparable figure and preserving dated historical cost behavior.
- Evidence: `npm --prefix web run typecheck`, `npm run lint`, `npm --prefix web run test:db` (13/13), `git diff --check` passed. The full test run reported 212/225 passing; 11 files could not start because Windows blocked esbuild with `spawn EPERM`; the deploy-package audit expects 105 tables but found 106; one existing payable workflow assertion raised `FORBIDDEN_PAYABLE`. The new direct recipe-to-dashboard integration assertion could not execute due the same esbuild restriction. Production build also failed to start (`spawn EPERM`). No browser UAT or cloud changes.
- Remaining: run the focused recipe workflow test and browser compare in a Windows environment that permits esbuild spawning; verify a single-day comparison and a multi-day period with effective price/revision changes. Do not apply the migration to Supabase until approved.

## 2026-12-04 - Food cost per sellable portion at selected date (KH-01/KH-05/KH-07/KH-10/KH-11)

- Corrected the Operations Dashboard unit-cost column after user clarification: `Food cost/portion (VND)` is the recipe cost for one sellable product quantity using the formula link and material prices effective on the selected view date. It is not a period average. The row shows its sale unit (for example `/ box`) where available.
- Added `food_cost_report_at(start,end,as_of)` while keeping the existing period report unchanged. Only the per-quantity field is replaced; period revenue, cost totals, food-cost rate, gross profit and dated detail retain their original historical basis. Relabeled gross profit per quantity as period average and clarified the mixed reference dates in the methodology note.
- Updated the recipe-to-dashboard integration assertion to use the selected-date RPC. Local migration type generation now includes the new RPC.
- Evidence: `npm --prefix web run db:types` passed (106 tables / 140 RPCs), `npm --prefix web run typecheck`, `npm run lint`, `npm --prefix web run test:db` (13/13), and `git diff --check` passed. Focused `recipe-formula-flow.test.ts` remains unable to start because Windows blocks esbuild with `spawn EPERM`; this means the direct new per-portion comparison is not yet runtime-verified. No browser UAT or cloud SQL/deploy.
- Remaining: verify the per-sellable-unit value against a real formula and selected date after the migration and web build are released together; for non-portion products the displayed value is per that product's sale unit.

## 2026-12-04 - Create primary expense groups (KH-05/KH-06/KH-08/KH-10)

- Removed the report-bucket picker from cash entry group creation. The user can create a primary named expense group and it is selected directly on the current expense voucher.
- Added `create_expense_group` with scoped `expenses:manage` permission, name validation, duplicate protection, idempotency, and audit through the existing expense-category trigger. It retains the group name on cash records and contributes to the existing general-expense total, preserving current dashboard totals.
- Added a regression assertion that a primary group can be created and used on an expense, and that its amount reaches the current general-expense summary.
- Evidence: `npm --prefix web run db:types` passed (106 tables / 141 RPCs); typecheck and lint passed; `npm --prefix web run test:db` passed (13/13); `git diff --check` passed. Focused `cash-expense-categories.test.ts` cannot start because Windows blocks esbuild with `spawn EPERM`; the migration was parsed by local type generation but direct RPC behavior needs that focused test. No cloud SQL/deploy or browser UAT.
- Remaining: run the focused expense-category test and visual review where Windows allows esbuild process creation; apply migration 142 only to the approved environment.

## 2026-12-04 - Refresh expense group picker immediately after creation (KH-05/KH-08/KH-10)

- Fixed the cash entry category picker staying stale after creating a primary expense group. On confirmed RPC success, the new category is inserted into the React Query cache immediately and selected on the active voucher; the category query and cash workspace are then invalidated for database reconciliation.
- Evidence: `npm --prefix web run typecheck`, `npm run lint`, `npm --prefix web run test:db` (13/13), and `git diff --check` passed. No browser UAT or cloud changes.
- Remaining: verify the new option appears without reload in the live browser after migration 142 is applied to the approved environment.

## 2026-12-04 - Allow dated cash opening balance before later activity (KH-05/KH-08/KH-10)

- Cash opening balance now checks for effective transactions strictly before the selected opening date. Transactions on or after that date are preserved and included in the balance as of their business date; a prior transaction still blocks the opening entry.
- Updated the error text to direct the user to choose a date before the first account transaction, or create a documented adjustment if that date is not appropriate. No history is deleted or rewritten.
- Added a database regression case for an opening amount before later activity, balance calculation on both dates, and rejection after prior activity.
- Evidence: `npm --prefix web run db:types` (106 tables / 141 RPCs), `npm --prefix web run typecheck`, `npm run lint`, and `git diff --check` passed. The focused and database test runners could not start this checkpoint because Windows denied esbuild with `spawn EPERM`; runtime regression remains unverified locally.
- Remaining: run `npm --prefix web run test:db` where esbuild can start; review the selected opening date against the account's first real transaction, then apply migration `202612040143_cash_opening_balance_date_guard.sql` only to the approved environment. No cloud SQL, deploy, or browser UAT was performed.

## 2026-12-04 - Let a verified opening balance anchor an account with prior ledger history (KH-05/KH-08/KH-10)

- The user-provided screenshots show migration 143 succeeded in the Supabase SQL Editor and the deployed page now displays its updated date-guard message. The account still has pre-December ledger rows, so migration 143 correctly rejects a December opening date under its original rule.
- Added migration `202612040144_cash_opening_balance_anchor.sql`: a verified opening balance now anchors the balance at its selected date. Prior cash rows remain in history but are excluded from the balance after the anchor; effective cash movements on that date and later remain included. Cash workspace and Operations Dashboard use the same rule. The one-active-opening constraint remains.
- Extended the database regression case for a December opening after existing November movements, same-day/later movements, and duplicate-opening rejection.
- Evidence: `npm --prefix web run db:types` passed (106 tables / 141 RPCs). Direct PGlite verification passed for opening anchor, exclusion of older rows, same-day and later movements, and Dashboard alignment. Typecheck, lint, and `git diff --check` passed. The normal Node test runner remains blocked by Windows `spawn EPERM` for esbuild.
- Remaining: apply migration 144 to the approved Supabase database and publish the matching application revision. Migration 144 has not been applied by this agent; no production change was made.

## 2026-12-04 - Repair custom target edit versioning and persistence (KH-06/KH-08/KH-10)

- The user's screenshot shows the custom target editor receiving `VERSION_CONFLICT`. Updated `save_custom_target` in migration `202612040145_custom_target_revision_identity.sql` to resolve edits against the exact current journal version, ignore voided versions, support renaming an existing custom target, and reactivate a soft-deleted target on a deliberate recreation. Stale concurrent versions still conflict.
- The UI refreshes the active target list when it receives a version conflict and explains that the dialog should be reopened; it now gives a clear message if the requested name already exists.
- Added regression coverage for editing the version attached to the displayed target row, renaming, recreating after a soft delete, and idempotent replay.
- Evidence: direct PGlite verification passed for the displayed-row journal ID, value update after reload, rename persistence, and recreation persistence. `npm --prefix web run db:types` (106 tables / 141 RPCs), typecheck, lint, and `git diff --check` passed. `npm --prefix web run test:db` could not start because Windows denied esbuild with `spawn EPERM`.
- Remaining: apply migration 145 and publish the matching web revision to the approved environment. No production DB change or deployment was made in this checkpoint.
# 2026-12-04 — Báo cáo kết quả kinh doanh theo kỳ (KH-06/KH-08/KH-10)

- Thay khu KPI trên đúng trang Tổng quan điều hành và bảng P&L ở Dashboard vận hành bằng trình bày theo thứ tự yêu cầu: doanh thu thuần, giá vốn, lãi gộp, nhân sự, từng nhóm chi phí, lợi nhuận hoạt động, tài chính, khoản khác, PBT, TNDN, VAT theo dõi riêng, PAT và biên lợi nhuận. Tổng quan điều hành có kỳ ngày/tuần/tháng/quý/năm và tự hiển thị tỷ trọng trên doanh thu thuần.
- Bổ sung khu vực số dư tiền mặt và ngân hàng riêng, đọc từ balances trong Sổ quỹ tại ngày tham chiếu; vẫn tách khỏi P&L.
- Nguồn hiện có chưa phân loại riêng được giao hàng, sửa chữa/bảo trì, và thu nhập khác. Các dòng chưa tách được ghi chú rõ. Operating Profit được suy ra bằng PBT cộng lãi vay và chi phí khác đã ghi nhận; PBT lấy tổng doanh thu sau toàn bộ chi phí đã ghi nhận, gồm lãi vay. Theo xác nhận của owner, GTGT = PBT × 3%, TNCN = (PBT − GTGT) × 1,5%, PAT = PBT − GTGT − TNCN. Chi phí nhân sự dùng tổng payroll estimate đã snapshot, hiện không có breakdown đủ tin cậy theo ba bộ phận. Chưa sửa schema hay gán lại chứng từ chi.
- Bằng chứng: `npm --prefix web run typecheck`, `npm --prefix web run lint` và `git diff --check` đạt. Chưa chạy test hay kiểm tra giao diện trình duyệt. Chưa áp SQL cloud/deploy.
- Bổ sung nút tải `.xlsx` cho kỳ tháng/quý/năm. Workbook có tiêu đề kỳ, 18 dòng kết quả kinh doanh, tỷ lệ doanh thu thuần, ghi chú nguồn và hai số dư tiền mặt/ngân hàng riêng; dữ liệu thiếu để ô trống kèm ghi chú. Chưa tạo file từ dữ liệu tài khoản thực vì task là triển khai nút xuất trong ứng dụng.

# 2026-12-04 — Sửa báo cáo tài chính quý/năm và hiển thị chi phí độc lập (KH-06/KH-08/KH-10)

- Ảnh người dùng cho thấy truy vấn kỳ năm báo lỗi, còn kỳ quý chỉ có doanh thu. Nguyên nhân trong code: `dashboard_period_summary` gọi dashboard đầy đủ theo từng ngày tới 365 lần và chỉ trả toàn bộ các nhóm chi phí khi mọi nguồn chi phí đều đủ, khiến một nguồn thiếu làm ẩn cả các nhóm khác.
- Thêm migration `202612040147_executive_finance_period_summary.sql` với aggregate theo kỳ trực tiếp trên chứng từ/doanh thu, phiếu xuất vật tư, snapshot lương, phiếu chi, khoản vay và khấu hao. Trả riêng giá trị từng bucket; PBT chỉ có khi toàn bộ nguồn chi phí cần thiết đủ. Mở giới hạn kỳ tới 10 năm để hỗ trợ xem năm không qua dashboard ngày từng ngày.
- Tổng quan điều hành gọi RPC mới; từng dòng chi phí hiển thị độc lập khi nguồn tương ứng đủ, thay vì bị che bởi completeness của nhóm khác. Database types sinh từ 106 bảng/142 RPC; typecheck, lint và `git diff --check` đạt. Chưa chạy database behavior tests, chưa áp migration lên Supabase/cloud hoặc deploy.
- Cần phát hành migration 147 và frontend cùng nhau để xác nhận kỳ năm/quý trên môi trường được chấp thuận. Các dòng thực sự thiếu quyền/dữ liệu nguồn vẫn để trống có ghi chú.

## 2026-12-04 ? Kh?i ph?c th? T?ng quan ?i?u h?nh theo th? t? (KH-06/KH-08/KH-10)

- Trang `/app` gi? ph?n th? ki?u T?ng quan c?, s?p theo th? t? doanh thu thu?n, COGS, l?i nhu?n g?p, c?c nh?m chi ph?, l?i nhu?n ho?t ??ng/PBT, thu?, PAT, bi?n l?i nhu?n, ti?n m?t v? ng?n h?ng. B? ch?n ng?y/tu?n/th?ng/qu?/n?m ?p d?ng cho ch? ti?u theo k?; s? d? ti?n t?ch ri?ng.
- B?o c?o P&L chi ti?t v? xu?t Excel v?n ? `/app/reports`. C?c nh?m ch?a ???c schema t?ch ri?ng ti?p t?c hi?n th? ch?a ?? d? li?u, kh?ng t? quy v? 0.
- B?ng ch?ng: typecheck, lint, `git diff --check` ?? ch?y sau thay ??i. Ch?a browser UAT, ch?a ?p migration l?n cloud v? ch?a deploy.

- 2026-12-04 (KH-08/KH-10): G? thanh tab n?i b? d? tr?n `/app/reports`; gi? tab d?ng chung t? AppShell (`context-tabs`). Typecheck/lint/diff check c?n ???c ghi nh?n sau khi ch?y.


## 2026-12-05 - ?ng l??ng t?i ch?m c?ng ghi v?o S? qu? (KH-02/KH-06/KH-08)

- B? sung ? ?ng l??ng tr?n t?ng d?ng ch?m c?ng v? ch?n t?i kho?n qu?/ng?n h?ng. Khi l?u ca c? ?ng, giao d?ch chi li?n k?t v?i ca ???c t?o c?ng transaction; retry kh?ng ghi tr?ng. S?a/h?y ca ??o d?ng ti?n ?ng c? v? gi? l?ch s?.
- B?ng l??ng hi?n th? kho?n ?? ?ng v? s? c?n ph?i thanh to?n. Chi ph? nh?n s? ghi nh?n t?ng l??ng ca m?t l?n; ?ng l??ng l? ph?n ?? tr? tr??c, kh?ng c?ng l?n hai.
- B?ng ch?ng: sinh ki?u DB (106 b?ng/142 RPC), typecheck, lint v? diff check ??t. ?p to?n b? migration chain trong PGlite v? x?c nh?n l?u ca 8 gi? v?i ?ng 50.000? t?o d?ng chi 50.000? li?n k?t ca. Test runner `tsx --test` kh?ng kh?i ch?y ???c do Windows `spawn EPERM` v?i esbuild; Next.js build c?ng b? Windows ch?n `spawn EPERM`. Regression test m?i ch?a ch?y b?ng runner.
- C?n l?i: regression test s?a/h?y ca trong runner, UAT giao di?n v? ph?t h?nh migration 148 + web revision l?n m?i tr??ng ???c duy?t. Ch?a ?p SQL cloud, ch?a deploy.
- 2026-12-05 (KH-02/KH-06/KH-07/KH-08/KH-10): Đã thêm số ứng lương làm dòng chi tiết trên Tổng quan điều hành, Dashboard vận hành và Báo cáo điều hành. Tổng chi phí nhân sự là lương gộp; khoản ứng không cộng lần hai. Dashboard vận hành dùng cùng RPC và cùng kỳ với Báo cáo điều hành.
- Bằng chứng: `npm run db:types`, `npm run typecheck`, `npm run lint` và `git diff --check` đạt. Đã thêm regression test đối chiếu lương 120.000đ, ứng 50.000đ và tổng chi phí giữa hai RPC; runner Windows chưa chạy được do `spawn EPERM`.
- Chưa xác nhận số liệu trên URL live do browser không khả dụng; migration 149 và frontend chưa được áp dụng/deploy. Cần UAT sau khi phát hành migration 148 + 149 và frontend đồng bộ.
- 2026-12-05 (KH-02/KH-07/KH-08/KH-10): Rà lại công thức: tổng nhân sự lấy lương giờ theo snapshot + phụ cấp ca/ngày + phụ cấp tháng của tháng trọn kỳ; khoản ứng chỉ trừ vào còn phải thanh toán, không cộng thêm vào chi phí. Kỳ lẻ có phụ cấp tháng hiện chi phí nhân sự là chưa đủ dữ liệu để tránh tự chia tỷ lệ. Bổ sung `payroll_advance_evidence` và nút xem chứng từ trên ba trang; bảng dẫn chứng đối chiếu số ứng với các ca và giao dịch chi có liên kết, kèm số còn phải trả theo ca sau khoản trừ.
- Bằng chứng PGlite trên dữ liệu synthetic: 8 giờ × 15.000đ = 120.000đ, phụ cấp tháng 30.000đ, tổng nhân sự tháng 150.000đ; ứng 50.000đ khớp Sổ chi, còn theo ca 70.000đ. Kỳ lẻ cho tổng nhân sự null nhưng vẫn trả đúng ứng 50.000đ. `db:types`, typecheck và lint đạt. Test suite và Next build bị Windows `spawn EPERM`; test file executive dashboard chưa chạy bằng test runner. Không có kết nối dữ liệu thật nên chưa thể xác nhận tổng 4.310.000đ trong ảnh.
- Còn lại: UAT tài khoản/dữ liệu thật và phát hành migration 148–150 cùng frontend; chưa áp SQL cloud hoặc deploy.
- Trạng thái mới theo ảnh Supabase người dùng cung cấp (project đang ở nhãn Production): chạy migration 150 trả Success; migration 149 lỗi `ADVANCE_REPORT_DECLARATION_MISMATCH` và transaction không áp dụng. Trạng thái migration 148 chưa xác định. Đã sửa local migration 149 để thêm biến theo regex whitespace-tolerant; `npm run db:types` áp toàn bộ chuỗi migration trên PGlite thành công, nhưng chưa chạy lại trên Production. Frontend chưa deploy.
- 2026-12-05 (KH-06/KH-07/KH-08/KH-10): Tối ưu Chiến lược kinh doanh sau ảnh trang tải lâu/lỗi. Thay 12 RPC lịch sử kiểu ngày (`dashboard_period_summary`) bằng RPC `strategy_finance_history` tổng hợp theo 12 tháng bằng `executive_finance_summary`; tách query chính, breakdown, food cost, tỷ lệ vận hành và history để lỗi phần phụ không khóa toàn trang. Lỗi hiển thị cố định kèm mã RPC và nút thử lại; các thẻ kỳ hiển thị lỗi thay cho loading vô hạn.
- Bằng chứng: `db:types` chạy toàn bộ migration trên PGlite (106 bảng/144 RPC); PGlite trực tiếp xác nhận history trả đúng 12 tháng, tháng đầu 2026-01 và tháng cuối dừng tại `2026-12-05`. Typecheck, lint và diff check đạt. Test runner Node bị Windows `spawn EPERM`; Next build cũng bị `spawn EPERM`. Chưa có đo p95 trên Production, chưa áp migration 151/deploy frontend.
- Cần phát hành migration `202612050151_strategy_finance_history.sql` trước frontend; kiểm tra trạng thái 148/149/150 theo checkpoint trên, sau đó UAT tại `/app/strategy` bằng vai trò người dùng thực tế. Chưa thay đổi database cloud.

## 2026-12-05 — Dẫn chứng hủy hàng ở thẻ #9 (KH-01/KH-07/KH-08/KH-10)
- Thẻ #9 trên Tổng quan điều hành trước đây chỉ đọc `recovery_vnd` từ chi phí đã ghi Sổ quỹ, nên không phản ánh số tiền hỗ trợ trên chứng từ hàng hủy tại điểm bán.
- Bổ sung truy vấn `operations_store_performance` theo ngày tham chiếu; thẻ giữ nguyên chi phí hỗ trợ ghi sổ ở số tiền chính, đồng thời hiện giá trị hỗ trợ từ chứng từ hủy như dẫn chứng riêng và ghi rõ không cộng thêm. Chuyển drill-down sang Dashboard vận hành để xem chứng từ/điểm bán.
- Xác minh: `npm run check` đạt; `git diff --check` đạt. Lint đã chạy nhưng tiến trình chưa trả kết quả tại thời điểm ghi chú. Không kiểm tra dữ liệu live, không áp SQL cloud, không deploy.
- Giới hạn: chứng từ trả giá trị hỗ trợ, không phải định giá hao hụt/hàng hủy; hao hụt sản xuất chưa được định giá trong số tiền thẻ. Số hỗ trợ theo RPC điểm bán tính từ đầu tháng đến ngày tham chiếu, trong khi chi phí chính theo khoảng thời gian đang chọn.
## 2026-12-05 — Hoàn thiện đủ ba nguồn cho thẻ #9 (KH-01/KH-03/KH-04/KH-07/KH-08/KH-10)
- Sửa phạm vi lần trước: thẻ #9 trên Tổng quan điều hành, Dashboard vận hành và Báo cáo điều hành nay gọi `dashboard_waste_support_evidence` để tách 3 dẫn chứng: hao hụt sản xuất theo món/đơn vị; lượng hủy tại điểm bán theo món/đơn vị; tiền hỗ trợ trên phiếu thu hồi/hủy. Chi phí tiền mặt chính vẫn lấy nhóm recovery đã ghi Sổ quỹ. Không cộng tiền hỗ trợ trên phiếu vào chi phí lần nữa vì phiếu không chứng minh đã chi tiền; cũng không quy đổi lượng hủy/hao hụt thành VND do chưa có quy tắc giá vốn đã chốt.
- RPC tôn trọng quyền production, returns, stores, products và trả trạng thái nguồn riêng; chỉ tính batch/phiếu posted trong tháng đến ngày tham chiếu, giữ các đơn vị riêng.
- Bằng chứng: `npm run db:types` áp tất cả migration trong PGlite, 106 bảng/145 RPC; gọi RPC bằng PGlite cho kỳ 2026-12-05 trả đúng cấu trúc, nguồn khả dụng và danh sách rỗng khi chưa có chứng từ synthetic. `npm run check`, lint và `git diff --check` đạt. Test suite có 138 passed, 26 test file lỗi `spawn EPERM` do esbuild/Node trên Windows; chưa xác minh dữ liệu synthetic không rỗng. Không truy cập DB cloud hoặc deploy.
- Còn lại: phát hành migration 152 và frontend rồi UAT bằng tài khoản/dữ liệu thật; giá trị hao hụt/hủy chưa định giá tiền.
## 2026-12-05 — Cộng hủy điểm bán vào giá trị hiển thị #9 (KH-04/KH-07/KH-08/KH-10)
- Theo yêu cầu mới, giá trị chính của #9 trên Tổng quan điều hành, Dashboard vận hành và Báo cáo điều hành bằng recovery đã ghi Sổ quỹ + `support_amount_vnd` của chứng từ `disposition='destroyed'`, status `posted`, trong tháng đến ngày tham chiếu. Hao hụt SX và lượng hủy tiếp tục hiện theo đơn vị, không tự gán tiền.
- Không cộng hỗ trợ của phiếu hủy vào tổng chi phí/lợi nhuận kế toán vì phiếu chưa chứng minh đã chi; vì expenses không có FK/reference tới phiếu hỗ trợ, hiện chưa thể tự khử trùng nếu cùng khoản đã được nhập tay vào Sổ quỹ. Thẻ ghi rõ hai nguồn trong dẫn chứng.
- Bằng chứng: PGlite migration/type generation (106 bảng/145 RPC), gọi RPC kỳ 2026-12-05 trả cấu trúc đúng khi không có chứng từ synthetic; typecheck, lint, diff check đạt. Test suite lần trước có 138 pass/26 file vướng `spawn EPERM` trên Windows; chưa chạy lại sau sửa công thức.
- Chưa áp migration 152 lên Supabase hoặc deploy; cần UAT đối chiếu số phiếu hủy thật và Sổ quỹ, đặc biệt kiểm tra có ghi trùng khoản support không.
## 2026-12-05 — Sửa liên kết drill-down thẻ #9 (KH-07/KH-08)
- Ảnh người dùng cho thấy `/app/operations` 404 vì slug này không tồn tại. Route đã đăng ký cho Dashboard vận hành là `/app/opsdashboard`; đổi link thẻ #9 sang slug hợp lệ để xem bảng phân tích và dẫn chứng vận hành.
- Kiểm tra nguồn route: `web/features/design/routes.ts` ánh xạ `opsdashboard` → `slug:'opsdashboard'`; `/app/[module]` xử lý slug tham chiếu đó.
- Chưa deploy frontend; lỗi trên production chỉ hết sau khi phát hành frontend mới.

## 2026-12-05 — Rút gọn thẻ và lọc drill-down theo kỳ (KH-06/KH-07/KH-08/KH-10)
- Rút ghi chú 20 thẻ Tổng quan điều hành còn một dòng; bỏ widget “Xem dẫn chứng” riêng ở thẻ #4. Thẻ #4 vẫn mở đúng dòng chi phí nhân sự trong Báo cáo điều hành theo kỳ.
- Gắn khoảng ngày/kỳ vào đường dẫn chi tiết. Thẻ chi phí #5–7 và #13 mở Sổ chi với nhóm chi đã lọc, danh sách phiếu đã chốt, số lượng và tổng tiền; #8 cũng thử lọc nhóm giao hàng nhưng báo rõ nếu chưa có nhóm riêng. #1 mở phiếu bán cùng điều chỉnh doanh thu; #12 mở khoản trả lãi; #19–20 lọc loại tài khoản. #2 mở tab Food cost với danh sách phiếu xuất SX, tổng từng phiếu và đối chiếu tổng các phiếu với giá vốn thực tế. #10 mở đúng dòng báo cáo và có danh sách bút toán khấu hao trong kỳ. Các chỉ tiêu dẫn xuất mở đúng dòng neo trong Báo cáo điều hành. #9 mở tab dẫn chứng hao hụt/hủy/hỗ trợ theo đúng khoảng ngày.
- Thêm `dashboard_waste_support_evidence_range` (migration `202612050153_dashboard_waste_support_evidence_range.sql`) để số lượng hao hụt sản xuất, lượng hủy tại điểm bán và hỗ trợ hủy trong tab #9 khớp chính xác kỳ đang chọn thay vì luôn tính lũy kế tháng.
- Bằng chứng: `npm run db:types` sinh types từ toàn bộ migration trên PGlite (106 bảng/146 RPC); `npm run check`, `npm run lint`, `npm run build` và `git diff --check` đạt. `executive-dashboard.test.ts` chạy lại: 6/6 đạt, gồm regression xác nhận hao hụt ngoài kỳ không xuất hiện và lượng trong kỳ được giữ đúng đơn vị. Toàn suite trước đó đạt 274/287; 13 lỗi trong các suite cash-expense-categories, commercial discount matrix, connected-entry receivables, payroll advances, cash opening balance, SQL Editor, legacy order, recipe formula (3), target reconciliation, KH-12 workflows và finished-goods corrections.
- Chưa có browser UAT thao tác bấm thẻ trên dữ liệu thật; các test hiện có chưa bao phủ tương tác UI lọc phiếu mới hoặc bảng khấu hao. Migration 153 chưa áp lên Supabase; frontend chưa deploy. Cần phát hành đồng bộ rồi đối chiếu tổng từng thẻ với danh sách nguồn thật.

## 2026-12-05 — Rút gọn tỷ lệ Dashboard vận hành (KH-03/KH-04/KH-07/KH-08/KH-10)
- Bỏ nhãn phụ “Báo cáo vận hành · dữ liệu PostgreSQL” trên đầu trang.
- Bảng ngưỡng vận hành giữ phần trăm và nhãn đơn vị khi cần phân biệt (ví dụ `Cây: 0% · Hộp: 0% · Phần: 1,4%`); bỏ số tử/mẫu khỏi tỷ lệ hủy/thu hồi và lỗi sản xuất. Công thức, nguồn, mẫu số và trạng thái đối chiếu không thay đổi.
- Bằng chứng: `npm run check`, `npm run lint`, `npm run build`, `git diff --check` đạt; `target-reconciliation.test.ts` 2/2 đạt. Sửa test fixture để ép kiểu tham số số lượng sang numeric rõ ràng cho PGlite.
- Chưa UAT trình duyệt hoặc deploy; thay đổi mới ở mã nguồn trong workspace.

## 2026-12-05 — Bảng tổng hợp kho theo kiểm kê gần nhất (KH-01/KH-07/KH-08/KH-10)
- Tab `03 · Kho` giữ 6 cột theo mẫu: nhóm, số mặt hàng, giá trị tồn, tỷ trọng, số dưới tối thiểu và ngày kiểm gần nhất. Nguyên liệu/bao bì tính từ phiếu kiểm đã ghi gần nhất của từng mặt hàng × đơn giá danh mục đã xác minh đến ngày xem; thành phẩm tính từ sản lượng tốt, giao/bán, hao hụt SX và điều chỉnh, định giá theo công thức hiệu lực.
- Thêm bảng dẫn chứng thu gọn dưới tổng hợp: từng mã hàng, số đếm, ngày/phiếu kiểm, đơn giá và nguồn đơn giá, giá trị; thành phẩm kèm phiên bản công thức. Số chưa có phiếu/giá/công thức giữ là chưa đủ dữ liệu. Không cộng giá trị một phần vào tổng/tỷ trọng; “dưới mức tối thiểu” là chưa đủ dữ liệu nếu mặt hàng có ngưỡng chưa có số đếm, còn nhóm không cài ngưỡng hiện “—”.
- Khi RPC lỗi, giao diện hiện mã, thông báo và hint từ Supabase cùng tên migration cần có, kèm nút thử tải lại.
- Bằng chứng: PGlite kiểm tra số đếm 12 kg × 1.000 đ, 3 cái × 500 đ = 13.500 đ; số dư sổ sau ngày kiểm không thay số đếm đã chọn; mặt hàng chưa kiểm không thành tồn 0; dẫn chứng giữ ID phiếu và đơn giá. `operations-inventory-overview.test.ts` đạt 2/2 sau cập nhật dẫn chứng. `db:types` đạt (106 bảng/146 RPC), typecheck, lint, build và `git diff --check` đạt.
- Toàn suite tại checkpoint đạt 278/290; 12 test lỗi nằm ở các suite `cash-expense-categories`, `commercial-catalogs`, `connected-entry`, `database`, `deploy-package`, `kiosk-workflow`, `recipe-formula-flow` và `workflows`. Chưa chạy lại toàn suite sau khi thêm payload dẫn chứng; regression kho chạy riêng sau thay đổi và đạt.
- Chưa xác nhận số liệu thật/phiếu thật trên Production, chưa áp migration `202612050154_operations_inventory_latest_count.sql` lên Supabase và chưa deploy frontend. Cần phát hành đồng bộ rồi kiểm tra tab Kho bằng quyền và dữ liệu thật; giá trị mẫu trong yêu cầu không được hard-code.
# 2026-12-07 — Chi tiết chi phí nhân sự sang Bảng lương tháng (KH-02/KH-08/KH-10)

- Thẻ chi phí nhân sự mở `/app/payroll` và giữ ngày/tháng đang xem. Bổ sung báo cáo tổng theo nhân viên: lương + phụ cấp, ứng, khấu trừ, còn phải trả; gom ca ở nhiều bộ phận vào cùng nhân viên. Giữ bảng dòng lương và danh sách phiếu ứng lương sẵn có.
- Kiểm tra: typecheck, lint, focused payroll summary test, production build và `git diff --check` đạt. Chưa UAT trên ứng dụng thật. SQL migration 158 về ngày sản xuất không có ca là phần độc lập, chưa áp dụng lên cloud.
# 2026-12-07 — Chi tiết đủ nguồn cho 20 thẻ điều hành (KH-08/KH-10)

- Các thẻ chứng từ #1, #2, #4–10, #12–13, #19–20 giữ/đưa tới phân hệ nguồn, với bộ lọc kỳ và bảng dòng liên quan (doanh thu, phiếu xuất SX, lương, phiếu chi, hao hụt/hủy, số dư). #10 có link tiếp sang bút toán khấu hao; #12 có link khoản trả lãi vay.
- Các thẻ phép tính #3, #11, #14–18 mở popup, thay số tiền thực tế vào công thức, liệt kê thành phần và link tới nguồn mỗi khoản. Thiếu đầu vào vẫn hiện “Chưa đủ dữ liệu”, không thay bằng 0. Tách phép tính thành `executive-card-formulas.ts`; hồi quy `executive-card-formulas.test.ts` đạt 2/2.
- Bằng chứng: typecheck, lint, test công thức, production build và `git diff --check` đạt. Chưa UAT bằng tài khoản thật.

# 2026-12-10 — Chẩn đoán tải hiệu quả điểm bán trên Dashboard (KH-08)
- Dashboard vận hành giữ nguyên dữ liệu PostgreSQL từ RPC `operations_store_performance`; báo lỗi kèm mã, message, hint Supabase và tên migration `202612010119_operations_store_performance_report.sql` để phân biệt thiếu quyền với function/migration chưa có trên database.
- Đối chiếu source: migration tồn tại và kiểm tra `private.can('dashboard','view')`; test PGlite của báo cáo đạt. Chưa có bằng chứng kết nối/trạng thái migration trên Supabase production, nên chưa xác nhận được nguyên nhân môi trường chụp ảnh và không tự áp SQL cloud.
- Bằng chứng: `npx tsx --test --test-isolation=none tests/operations-store-performance.test.ts` đạt 1/1. Việc còn lại: xem lỗi chi tiết mới sau khi frontend được phát hành và đối chiếu quyền Dashboard/migration trên DB đích.

# 2026-12-10 — Sửa số dư kiểm tiền tính cả bút toán đã hoàn tác (KH-05/KH-08)
- Nguyên nhân: các phép tính số dư ở `private.entry_workspace`, `cash_count_workspace` và `create_cash_count` cộng cả dòng `cash_ledger.effective=false`; bút toán đã đảo vẫn làm số dư sổ và chênh lệch sai.
- Thêm migration `202612100161_cash_balance_effective_entries.sql` để chỉ tính dòng còn hiệu lực ở Sổ quỹ, popup kiểm tiền và lúc xác nhận; yêu cầu số dư đầu kỳ chưa bị hoàn tác. Kiểm thử thêm dòng sổ đã hoàn tác và xác minh các số dư đều bỏ qua dòng đó.
- Bằng chứng: `cash-count.test.ts` đạt 3/3 sau migration; typecheck, lint và production build đạt. Các phiếu kiểm tiền sai đã ghi trên database thật cần được đối chiếu và điều chỉnh có tham chiếu/audit riêng; không xóa hoặc tự sửa chứng từ lịch sử. Chưa áp migration lên Supabase.

# 2026-12-10 — Hoàn tác phiếu điều chỉnh kiểm quỹ sai (KH-05/KH-08)
- Bổ sung RPC `reverse_cash_count_adjustment` và migration `202612100162_reverse_cash_count_adjustment.sql`; không xóa vật lý. Người có quyền ghi/duyệt Sổ quỹ nhập lý do, hệ thống đánh dấu dòng điều chỉnh cũ không còn hiệu lực, ghi dòng đảo không hiệu lực để lưu dấu vết/audit, và giữ biên bản kiểm tiền bất biến.
- Bổ sung nút hoàn tác tại dòng sổ quỹ được liên kết với lần kiểm và tại bảng lịch sử kiểm quỹ; đã hoàn tác thì không hiện lại thao tác. Sau khi hoàn tác các phiếu sai, kiểm tiền lại với số thực tế hiện tại.
- Bằng chứng: PGlite `cash-count.test.ts` đạt 3/3 (tính số dư đúng, hoàn tác/idempotency, kiểm tra stale preview và số đếm khớp); typecheck, full lint và production build đạt. Chưa áp migrations 161/162 lên Supabase; không tự ghi lên DB thật.
- Sửa nhãn nút xác nhận hoàn tác: chuỗi entity HTML trong biểu thức JavaScript được React in nguyên văn; dùng chuỗi Unicode để nút hiển thị “Hoàn tác phiếu”/“Đang hoàn tác…”. Sau sửa đạt typecheck, lint file và production build.

# 2026-12-11 — Đồng nhất số dư chip Sổ quỹ và popup kiểm tiền (KH-05/KH-08)
- Migration `202612110163_cash_count_use_ledger_balance.sql` đổi `cash_count_workspace` và `create_cash_count` sang dùng `private.entry_workspace('cash', today)` làm nguồn số dư; tránh hai truy vấn cộng sổ độc lập. Chip trên trang ghi rõ ngày đang chọn; popup luôn dùng ngày hiện tại.
- Bằng chứng: PGlite `cash-count.test.ts` đạt 3/3, gồm số dư và RPC xác nhận bỏ qua dòng sổ đã hoàn tác. Chưa áp migration 163 lên Supabase; kiểm tra UAT cần so chip và popup khi ngày lọc là hôm nay.

# 2026-12-29 — Cửa hàng ki-ốt riêng (KH-04/KH-05/KH-08/KH-09/KH-10)
- Migration `202612290175_kiosk_store.sql` chỉ thêm bảng `kiosk_shop_*` và RPC `kiosk_shop_action/day/result/home`; không sửa bảng, công thức hay dữ liệu cũ. Bảng bật RLS, không cấp quyền trực tiếp, có audit và khóa chống ghi trùng.
- Doanh thu cơm vẫn lấy từ đơn đã giao trừ hủy; hóa đơn POS chỉ đếm số cơm. Hàng riêng là dòng doanh thu cộng thêm, chỉ hiện ở trang ki-ốt. Quỹ ki-ốt tách khỏi Sổ quỹ chung; “Nộp về quỹ chung” ghi phiếu thu là chuyển quỹ.
- Người bán không cần quyền trong app: được ghi tên ở mục Chấm công, vào `/ban-hang`; database quyết định phần được xem và được sửa (hôm nay, hôm qua).
- Bằng chứng: `kiosk-shop.test.ts` đạt 8/8; `scripts/kiosk-shop-check.ts` bấm trọn một ngày bán trên Chromium với migration thật (PGlite), gồm mất mạng khi thanh toán và bản in PDF đúng khổ; typecheck, lint, build đạt. Toàn suite 358 đạt, 8 lỗi có sẵn giống hệt bản trước. Chưa in thử trên máy in thật, chưa áp SQL lên Supabase.
