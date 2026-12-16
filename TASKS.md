## Xóa điểm bán và giữ lịch sử — 2026-12-16 (KH-04/KH-05/KH-09/KH-10)

- [x] Chốt yêu cầu giữ chứng từ/số tiền/tên cũ; migration 165 tách danh tính lịch sử khỏi danh mục, giữ FK và số liệu, thu hồi quyền/link, bảo toàn kho/cửa hàng con; cập nhật RPC báo cáo và hộp thoại xóa.
- [x] Kiểm thử xóa/rollback/idempotency/version/quyền, giữ số liệu báo cáo/công nợ/ki-ốt, mã dùng lại và private access; hồi quy danh mục/giá, typecheck/lint/build/db:types đạt. Chi tiết và giới hạn ở HANDOFF.md.
- [ ] Áp migration 165 lên cloud đã backup và phát hành frontend khi được phép; UAT ĐB10 trên dữ liệu thật. Chưa tự áp SQL/deploy/xóa dữ liệu thật.

## Xóa / ngừng hoạt động điểm bán — 2026-12-15 (KH-04/KH-09/KH-10)

- [x] Bổ sung lối mở form ngừng hoạt động từ hộp thoại xóa; hướng dẫn và chặn xóa lại sau STORE_REFERENCED, giữ bảo vệ lịch sử.
- [x] Kiểm thử PGlite xóa/ngừng hoạt động giữ liên kết, audit, quyền, idempotency và version đạt; typecheck/lint/build/diff check đạt. Suite danh mục 7/8: còn INVALID_ORDER khi test discount đặt ngày cũ.
- [ ] UAT trình duyệt, xác định FK cụ thể trên điểm bán thật và phát hành frontend khi được cho phép; chưa đổi dữ liệu cloud, không cần SQL mới.

## Giao diện Chi tiết trang 04 Sản xuất theo điểm bán — 2026-11-27 (KH-01/KH-03/KH-10/KH-12)

- [x] Bỏ khoảng trống do chiều cao tối thiểu chung khi mở `Chi tiết`; phần chi tiết mở ngay dưới điểm bán.
- [x] Trên điện thoại, đổi bảng điểm bán thành thẻ dễ đọc; bảng nhập giữ đủ cột chính/thêm/lỗi và có gợi ý vuốt ngang.
- [x] Browser fixture 390/1440px, typecheck, lint, 247/247 kiểm thử và production build đạt.
- [ ] UAT trên tài khoản và đơn thật sau khi phát hành frontend; không cần migration hoặc SQL cloud cho sửa giao diện này.

## Sửa số lượng đơn đã duyệt — 2026-11-27 (KH-01/KH-03/KH-10/KH-12)

- [x] Mở nút `Lưu thay đổi` khi số lượng và lý do hợp lệ trên đơn approved/scheduled; trạng thái tải danh mục chỉ khóa thao tác thêm món của đơn submitted.
- [x] Browser fixture, full 247/247 tests, typecheck, lint và production build đạt.
- [ ] UAT trên đơn thật chưa sản xuất/chưa giao sau khi phát hành frontend; không cần migration hoặc SQL cloud.

## Sửa tỷ lệ cơm cuộn chiên — 2026-11-27 (KH-01/KH-10/KH-12)

- [x] Dùng `Cơm cuộn chiên × 10 / 16 + Cơm cuộn chiên nguyên cây`; 16 phần quy đổi thành 10 cây.
- [x] Đồng bộ bảng, Excel, bản in và fixture; 6/6 focused tests, full 247/247, typecheck/lint/build và browser PDF A4 đạt.
- [ ] UAT với đơn thật sau khi phát hành frontend; thay đổi này không cần migration hoặc SQL cloud.

## Bảng tổng hợp khách đặt — đơn nguyên cây riêng — 2026-11-27 (KH-01/KH-10/KH-12)

- [x] Hiển thị `Cơm cuộn chiên nguyên cây`, rồi `Cơm cuộn nguyên cây` sau món số 8; lấy số đặt trực tiếp theo điểm bán, không tạo dữ liệu đơn hàng giả.
- [x] Giữ hai dòng `#` riêng cho tổng nguyên cây gồm số đặt trực tiếp và phần quy đổi 12/14, 10/16; đồng bộ màn hình, Excel và bản in.
- [x] Focused 6/6, full 247/247, typecheck/lint/build và browser fixture desktop/mobile, PDF A4 ngang 1 trang đạt.
- [ ] UAT với đơn thật sau khi phát hành frontend; chưa áp SQL cloud vì thay đổi này không cần migration.

## Duyệt sản xuất theo điểm bán — 2026-11-27 (KH-01/KH-03/KH-10/KH-12)

- [x] Truy vết điều kiện duyệt thành phẩm và ghi sản xuất/nguyên liệu; nêu rõ món/vật tư, số cần/tồn/thiếu và lỗi công thức/quyền/dữ liệu.
- [x] Chặn duyệt hàng loạt nếu tồn chung không đủ, giữ audit/idempotency/lịch sử; đơn đổi cần duyệt lại. Không dùng số đặt/lỗi0 làm sản lượng thực tế đã khai báo.
- [x] Kiểm tra local246/246 tests, 3/3 ca tập trung, typecheck/lint/build và browser390/1440px.
- [x] Đã push code `7b70f46`; GitHub verify45956449058 và Vercel đều success.
- [ ] Owner xác nhận099 (cần095) và UAT dữ liệu thật; agent chưa truy vấn/ghi Supabase cloud. Nếu đã chạy bản099 còn lỗi dấu, chạy lại bản hiện tại đã kiểm thử replay.

## Kế hoạch thủ công và sản xuất dùng đơn/công thức đúng nguồn — 2026-11-26 (KH-01/KH-03/KH-09/KH-10/KH-11/KH-12)

- [x] Truy vết kế hoạch thủ công về các phiếu kế hoạch lưu trong database; UI tách lượng ngoài đơn khỏi đơn đã duyệt, mặc định nhập bổ sung, hiển thị lịch sử/nguồn và lý do.
- [x] Đồng bộ lựa chọn công thức đã công bố theo ngày giữa kế hoạch và sản xuất; giữ chặn khi thiếu tỷ lệ chính xác; tính đơn đã duyệt chưa lập kế hoạch vào kho nguyên liệu duy nhất, không tự ghi kế hoạch/tồn.
- [x] Chuẩn bị migration 093 và owner package `output/CHIFAA_PRODUCTION_PLANNING_FIX.sql`; full tests237/237, typecheck/lint/build và browser responsive đạt.
- [x] Commit `df55d97` đã push lên `chifaa-next-dev`; GitHub verify và Vercel deployment thành công.
- [ ] Owner chạy SQL trên đúng Supabase project, xác nhận `production_planning_ready=true`; sau đó UAT bằng dữ liệu thật. Chưa đối chiếu thủ công liệu các số 21/66 cũ có chứa lại đơn khách.

## Bỏ qua món chưa đủ công thức trong đợt sản xuất — 2026-11-26 (KH-01/KH-03/KH-10/KH-11)

- [x] Món chưa có công thức hiệu lực/thiếu tỷ lệ không chặn món đủ công thức; payload chỉ gồm món hợp lệ.
- [x] Giữ yêu cầu nhập đủ chính/thêm/lỗi (số 0 được chấp nhận), thời gian và lý do cho từng món gửi đi.
- [x] Test fixture chứa cả món không công thức, thiếu tỷ lệ và món hợp lệ; 237/237 tests, typecheck/lint/build và production browser fixture đạt.
- [ ] Owner xác nhận migration 093 ready và UAT nguồn đơn/công thức bằng dữ liệu thật.

# Theo dõi công việc

## Sửa GitHub Actions schema drift — 2026-11-26 (KH-10/KH-12)

- [x] Xác định verify dừng ở generated.ts khác migrations; sinh lại file và kiểm tra regeneration ổn định.
- [x] Typecheck/lint/build và4/4 tests link/chiết khấu đạt.
- [x] Đã push `a0ea8dd`; GitHub verify run45784174288 (full tests/build) và Vercel đều success.

## Chiết khấu từng món đủ50 — 2026-11-26 (KH-05/KH-10/KH-12)

- [x] Owner chốt dưới50=15%, đủ50=17% toàn bộ SL riêng món; chỉ món bậtCK.
- [x] UI và server cổng công khai/link, sửa món submitted dùng đúng mốc; snapshot đơn cũ giữ nguyên.
- [x] Typecheck/lint/build,full234 tests,test cuối3/3,browser390/1440 và ảnh đạt.
- [x] Gói ownerSQL091+092 atomic/apply/replay/rollback đã kiểm tra; file `output/CHIFAA_ORDER_LINKS_AND_DISCOUNTS.sql`.
- [x] Owner xác nhận cả `persistent_store_links_ready` và `quantity_discounts_ready` bằngtrue.
- [x] Push631d2c6 lênchifaa-next-dev; Vercel success, portalHTTP200/bundle có code mới.
- [ ] UAT giỏ49/50 và đơn/hóa đơn thật sau tải lại mạnh trang.

## Link điểm bán cố định, popup gọn — 2026-11-26 (KH-10/KH-12)

- [x] Popup tối đa480px, lấy lại/sao chép link đã lưu; không tạo thêm khi đóng/mở hoặc reload, thu hồi thu gọn.
- [x] Migration091 bảo vệ link riêng, recovery legacy/reuse/idempotency/audit; tạo gói owner SQL, không áp cloud.
- [x] Typecheck/lint/build, full231 tests, test cuối1/1 và browser320/390/768/1440 đạt; đã xem ảnh cuối.
- [ ] Owner chạy `output/CHIFAA_PERSISTENT_STORE_LINKS.sql`, xác nhận `persistent_store_links_ready=true`.
- [ ] Push frontend sau xác nhận SQL, kiểm tra Vercel và UAT hai trình duyệt với link thật.

## Bỏ dòng chữ cuối hóa đơn — 2026-11-26 (KH-05/KH-10/KH-12)

- [x] Xóa footer mã đơn/chú thích và CSS dư; typecheck/lint/build, 7/7 tests liên quan và HTML render đạt.
- [x] Đã push `b97cd5f`; Vercel xác nhận triển khai hoàn tất, bằng chứng ignored `output/checks/sales-invoice-no-footer-deploy.json`.
- [ ] UAT phiên đăng nhập/máy in thật.

## Thu gọn phiếu bán hàng A5 — 2026-11-26 (KH-05/KH-10/KH-12)

- [x] Đổi A5 dọc, lề 7 mm, chữ 10 pt/ô bảng gọn; giữ toàn bộ nội dung và quy tắc tiền.
- [x] Typecheck/lint/build, 7/7 tests liên quan và browser đơn hàng đạt.
- [x] PDF thường và tên/địa chỉ/ghi chú dài đều 1 trang A5 420 × 594.96 pt; đã render/xem ảnh, không cắt chữ.
- [x] Push `c7922b3` lên `chifaa-next-dev`; Vercel xác nhận triển khai hoàn tất ngày 26/11/2026, bằng chứng ignored `output/checks/sales-invoice-a5-deploy.json`.
- [ ] UAT trên phiên đăng nhập/máy in thật.

## Mẫu hóa đơn bán hàng theo ảnh — 2026-11-26 (KH-05/KH-10/KH-12)

- [x] Đối chiếu phiếu in hiện tại, thứ tự 11 mã và quy tắc tiền làm tròn từng dòng của RPC PostgreSQL.
- [x] Thay mẫu in 6 cột, CK theo đơn, hai món nguyên cây ở cuối, tổng vàng/tiền bằng chữ/ký nhận; giữ dữ liệu nguồn và món chưa đặt trống.
- [x] Typecheck/lint/build, 230/230 full tests qua Node/loader đạt.
- [x] Browser đơn hàng và tổng hợp đạt; PDF đúng 1 trang A4 dọc, đã render/xem ảnh và ghi bằng chứng cuối.
- [ ] Phát hành frontend và UAT hóa đơn thật/máy in.

## Lỗi lưu chấm công INVALID_MONEY — 2026-11-26 (KH-02/KH-09/KH-10)

- [x] Đối chiếu lỗi HTTP 400 từ ảnh với RPC và tìm bốn khoản tiền bị thiếu trong payload ca mới.
- [x] Điền `0` cho khoản trống, giữ giá trị cũ khi sửa ca; typecheck/lint/build/browser `--entries` đạt.
- [x] Full test 227/227 đạt.
- [x] Push `377e93a`; Vercel xác nhận triển khai hoàn tất.
- [ ] UAT lưu ca thật qua phiên đăng nhập, xác nhận giờ công và bảng lương.


## Thứ tự Danh mục món bán theo ảnh — 2026-11-26 (KH-10, REQ-CAT-03)

- [x] Dùng chung thứ tự 11 mã đã đối chiếu; giữ hai món nguyên cây ở cuối và món mới sau danh sách.
- [x] Sắp trước phân trang 25, cache đầy đủ các trang RPC, giữ lọc/ngày/STT và các thao tác đúng sản phẩm.
- [x] Typecheck/lint/build, browser 4 danh mục × 5 widths và các ca thứ tự/114 món/phân trang/tìm/lọc/lỗi/quyền đạt; không ghi nghiệp vụ khi xem.
- [x] 227/227 full tests đạt, giữ hồi quy bảng tổng hợp/Excel khi dùng chung helper.
- [x] Push 4e9e45e; Vercel xác nhận triển khai hoàn tất. Không cần SQL cloud.
- [ ] UAT Danh mục món bán trong phiên dữ liệu thật sau khi tải lại.

## Cảnh báo/bổ sung theo đơn đã duyệt — 2026-11-26 (KH-01/KH-10/KH-12)

- [x] Xác định nguồn nhu cầu cũ chỉ đọc kế hoạch; dùng RPC đơn đã duyệt sẵn có theo ngày giao và quyền, giữ nguồn kế hoạch riêng.
- [x] Tính đề xuất theo tồn kho/ngày hiện tại, giữ null/partial/lỗi/khác ĐVT và truy món nguồn; lọc/phân trang sau khi ghép đủ dữ liệu.
- [x] 227/227 full tests và 7/7 liên quan cuối; typecheck/lint/build; browser 5 routes × 5 widths cùng ca nguồn/ngày/quyền/issue/lỗi/104 dòng, không ghi dữ liệu nghiệp vụ.
- [x] Push frontend eeee01e; Vercel xác nhận triển khai hoàn tất. Không cần migration/SQL cloud.
- [ ] UAT đơn/tồn thật đúng ngày giao; kiểm kê/cài tối thiểu cho các mã chưa có dữ liệu nguồn. ĐVT công thức khác ĐVT kho hiện được cảnh báo/chưa đề xuất mua, chưa nối API quy đổi có hiệu lực.

## Nhu cầu từ đơn đã duyệt chưa lập kế hoạch — 2026-11-25 (KH-01/KH-10/KH-12)

- [x] Đối chiếu nguồn planned với đơn approved/plan_id=null; giữ đơn hàng, kế hoạch và sản lượng thực tế riêng.
- [x] Mặc định nguồn đơn đã duyệt theo ngày giao, RPC/quyền hiện có; hiển thị nguồn món, thiếu dữ liệu/partial, tồn toàn bộ kho và lỗi/thử lại.
- [x] 222/222 full tests, typecheck/lint/build và browser30 tổ hợp + ca ngày/quyền/thiếu kho/partial/lỗi đạt; giữ kho/snapshot/audit trong hồi quy.
- [x] Push frontend `821ccd2`; Vercel xác nhận triển khai hoàn tất. Không cần SQL mới.
- [ ] Owner tải lại trang và UAT đơn thật đúng ngày giao; chưa có phiên đăng nhập được kết nối cho agent.

## Điền sẵn thông tin từ link điểm bán — 2026-11-25 (KH-10/KH-12)

- [x] Đối chiếu frontend prefill đang có và migration085; bundle public đang triển khai có linked catalog/store_contact.
- [x] Chuẩn bị owner SQL085 có guard/replay/readiness; kiểm chứng nâng cấp từ DB090 thiếu085, quyền/phạm vi liên hệ và không ghi dữ liệu nghiệp vụ.
- [x] 12/12 tests public portal, browser6 chiều rộng, giữ chỉnh sửa ba ô qua refetch, typecheck/lint/build đạt.
- [ ] Owner áp SQL, nhận `store_contact_ready=true` và UAT mở link riêng lấy đủ liên hệ từ Danh mục điểm bán; chưa chạy cloud từ agent.

## Thứ tự món tổng hợp khách đặt hàng — 2026-11-25 (KH-01/KH-10/KH-12)

- [x] Đối chiếu11 mã món và thứ tự theo ảnh mẫu, chỉ đổi dòng sản phẩm của ma trận tổng hợp.
- [x] Dùng chung thứ tự màn hình/in/Excel; giữ số lượng, tổng, cache và món mới ngoài danh sách.
- [x] 219/219 full tests, typecheck/lint/build và browser orders320/390/1280px đạt.
- [x] Push frontend `c302c3b`; Vercel xác nhận triển khai hoàn tất. Không cần SQL/migration; UAT dữ liệu thật trong phiên owner còn lại.

## Khai báo tỷ lệ món bán với công thức — 2026-11-25 (KH-01/KH-10/KH-11/KH-12)

- [x] Khôi phục nút Liên kết công thức ở Danh mục món bán; dùng RPC/quyền/phiên bản/audit hiện có.
- [x] Làm rõ đơn vị/hướng tỷ lệ, để trống tỷ lệ mới, lọc công thức theo ngày hiệu lực, làm mới nhu cầu sau lưu.
- [x] 214/214 tests và fixture trình duyệt 4 danh mục × 5 kích thước đạt; không tự sửa dữ liệu thật.
- [x] Phát hành frontend `5da32e9`; GitHub status xác nhận Vercel triển khai hoàn tất.
- [x] Owner xác nhận quy cách riêng của hai công thức và ngày giao25/11/2026; tỷ lệ cụ thể ở config riêng ignored `output/checks/confirmed-recipe-sale-links.json`.
- [x] Chuẩn bị SQL owner sửa đúng hai liên kết/ngày đã xác nhận, guard xung đột/kỳ khóa, replay và audit/provenance; 3/3 hồi quy giữ snapshot đạt.
- [x] Kiểm chứng tỷ lệ tiếp tục dùng ngày hôm sau/tháng sau/năm sau và sau sửa/công bố nguyên liệu mới; 4/4 hồi quy tập trung đạt, không ghi lại ngày cũ/snapshot.
- [ ] Owner chạy file sửa dữ liệu và UAT nhu cầu thật ngày25/11/2026; chưa có phiên quản trị kết nối để agent ghi/kiểm tra dữ liệu thật.

## Công thức dùng quy đổi mới, chuẩn bị phát hành — 2026-11-25 (KH-01/KH-10/KH-11/KH-12)

- [x] Đối chiếu ảnh gọi `publish_recipe` ngày cũ với code090 gọi `publish_recipe_at`; xác nhận hai commit089/090 chưa có trên remote tracking branch.
- [x] Kiểm thử hồi quy đơn vị kho cũ → mới với quy đổi công thức đã xác minh: báo đúng đơn vị/ngày cũ, công bố ngày mới thành công và giữ lịch sử.
- [x] Gói SQL087–090 có kiểm tra nền086, bỏ qua bước đã có, từ chối cài dở, replay không ghi dữ liệu và rollback nguyên tử khi090 lỗi; có SQL chẩn đoán chỉ đọc và hướng dẫn phát hành.
- [x] 213/213 tests, typecheck, lint, production build và `git diff --check` đạt; tạo hai file SQL phát hành/chẩn đoán trong `output/`.
- [x] Owner chạy gói SQL và gửi hai cờ sẵn sàng `true`; đã cho phép push và cập nhật frontend.
- [x] Push frontend tương thích và gói phát hành tại `041d416`; GitHub status xác nhận Vercel triển khai hoàn tất.
- [ ] Xác minh UI/request trong phiên đăng nhập và UAT công thức/nhu cầu thật. Chưa đánh dấu sự cố production đã hết; không có browser/session được kết nối ở lượt xác minh.

## Tổng hợp giá vốn công thức — 2026-11-22 (KH-01/KH-10/KH-11)

- [x] Hiển thị cost/mẻ và cost/đơn vị bán từ toàn bộ BOM đã có, làm tròn giá bán đến đồng; có phân trang.
- [x] Trình bày trạng thái/lý do cost chưa đủ; giữ cost nguồn là tham khảo; bỏ khung danh sách và chi tiết món dưới trang `/app/cost`.
- [x] Typecheck, lint, production build, `git diff --check` đạt. Không chạy test/fixture; không tạo migration hoặc áp dụng database cloud.
- [ ] Nhập và đối chiếu BOM thực tế cho các món thiếu dữ liệu (đặc biệt Mì trộn: nguồn chỉ có cost tham khảo 7.000); xác minh giá và quy đổi vật tư rồi kiểm tra lại cost trên DEV.

## Định dạng số lượng thành phần công thức — 2026-11-22 (KH-01/10/11)

- [x] Trong form thêm/sửa/sao chép, hiển thị số lượng thành phần tối đa 2 chữ số thập phân và làm tròn nửa lên khi mở, rời ô hoặc gửi; sản lượng/mẻ không đổi.
- [x] `npm run typecheck`, `npm run lint`, `npm run build` đạt.
- [ ] Chưa chạy test/fixture giao diện; cần UAT DEV với đơn vị/định lượng nhỏ. Không đổi DB/migration.

## Cổng đặt hàng công khai035 — KH-12/01/03/05/10

- [x] Public portal không login, món đã công bố +giá chung/ngày giao, số lượng/tổng tiền/địa chỉ/liên hệ; giữ cổng điểm bán riêng.
- [x] Anonymous RPC giới hạn dữ liệu, chống giá giả/gửi trùng/spam, giữ RLS nội bộ và snapshot; duyệt guest gán điểm bán nối workflow cũ.
- [x]118 tests, typecheck/lint/build, Chrome6 cỡ +503/retry/giá đổi/empty/duyệt và probe HTTP không login đạt.
- [ ] Owner cài034 rồi035_READY; chưa áp SQL cloud/commit/push/deploy hoặc UAT thật trong checkpoint này.

## Danh mục vật tư034 — 18/11/2026 (KH-01/10/11)

- [x] Theo làm rõ mới nhất: gỡ khối lịch sử/dữ liệu gốc khỏi giao diện vật tư, giữ DB; kiểm tra lại113 tests/types/lint/build và Chrome không có lịch sử đạt.

- [x] Một nút Sửa, form chỉ cột bảng, không ô chứng từ; cảnh báo chỉ ô trống,0 khác trống.
- [x] Tồn kho chỉ xem từ sổ Kho theo xác nhận owner, không cho sửa hoặc dùng số tham chiếu thay thế.
- [x] RPC lưu nguyên tử, append revision giá, giữ đơn vị/quy đổi/history, quyền/version/idempotency; giá sửa chưa tự xác minh.
- [x]113 tests, typecheck/lint/build và Chrome fixture6 cỡ +503/retry đạt, ảnh bảng/form đã xem.
- [ ] Owner áp SQL034_READY, rồi phát hành DEV và UAT authenticated; chưa chạy cloud/commit/push ở checkpoint này.

## Sidebar — 18/11/2026 (KH-10)

- [x] Thêm nút cạnh sidebar desktop để ẩn/mở lại; nội dung mở rộng, tooltip và bàn phím, giữ drawer responsive.
- [x] Typecheck/lint/build,109 tests và Chrome fixture8 cỡ màn hình đạt; ảnh mở/ẩn đã xem, bằng chứng output/sidebar-design/report.json (ignored).
- [ ] Phát hành và UAT authenticated chưa nằm trong checkpoint này.

## Checkpoint033

- [x] UI gọn, SVG, +/popup, bỏ điều hướng lặp/bằng chứng/tải lại/CSV/trang tài sản.
- [x] Sửa/xóa có audit, hoàn tác quỹ và cập nhật lương từ ca SX/VP/BH.
- [x] Verify109 tests,50 bố cục +14 popup nhập liệu và30 bố cục SX;33 dòng quỹ nguồn được nhập thật/replay local.
- [x] Owner xác nhận033_READY và033_DATA_READY; phát hành DEV theo output/entry-compact-release-status.json. Authenticated UAT còn lại.

## Checkpoint032 — Nhập liệu từ HTML và logic dùng chung

- [x] Đọc AGENTS/khách hàng, map KH-01..10 và kiểm kê nguồn HTML literal, không chạy script trong tệp.
- [x] Hub +9 mục dùng chung nguồn Kho/SX và các RPC bán/nợ/quỹ, ca/lương, vay, mục tiêu; snapshot, quyền, khóa kỳ, chống trùng và journal.
- [x] Gói SQL032 sau031 và import nguồn riêng; thử hai lần:132 dòng nguồn,2 vay,29 mục tiêu,33 dòng quỹ chỉ đọc, không tự tạo phiếu trống/demo.
- [x] Verify104 tests; Chrome50 tổ hợp; typecheck/lint/build cuối đạt. Chi tiết TEST_RESULTS.md, docs/standalone/CONNECTED_ENTRY.md.
- [x] Owner xác nhận032_READY và032_SOURCE_READY; probe API DEV nhận diện và chặn anonymous.
- [ ] Hoàn tất kiểm chứng Vercel theo commit/URL DEV và UAT authenticated (theo output/entry-release-status.json).
- [ ] UI điều chỉnh/đảo riêng chứng từ tài chính đã thu/chi, mở lại lương đã thanh toán còn ngoài checkpoint; các trường hợp này chặn sửa đè, chưa coi KH-09 toàn hệ thống hoàn tất.

## Checkpoint030 — kho liên thông danh mục

- [x] KH-01: toàn bộ vật tư, tồn theo kho/ngày, null/zero, nhóm/trạng thái/phân trang, nhu cầu và đề xuất cùng ĐVT.
- [x] KH-09/10: nhập thêm/xuất/kiểm kê từng dòng dùng RPC, token, retry, kỳ khóa, âm tồn, lịch sử người/ngày/nguồn.
- [x] 5 regression kho và Chrome25 tổ hợp đạt; owner xác nhận030_READY, API đã nhận diện.
- [ ] UAT authenticated số liệu thật sau deploy. Sửa/đảo riêng phiếu nhập/xuất ngoài phạm vi checkpoint này.

## Checkpoint029 — hoàn thiện để deploy DEV

- [x] KH-01: kiểm kê từ chứng từ, xác nhận hai mốc cuối ngày, phân loại luồng, token nguồn và snapshot; thiếu nguồn chặn, không thay bằng0.
- [x] KH-03/09/10: điều chỉnh SX khi có giao/bán trong giới hạn lượng giao, giữ tài chính; hủy số nhập sai về0 có đảo phiếu/journal/idempotency, số0 có nguồn.
- [x]87 tests + types/lint/build và30 tổ hợp Chrome fixture đạt. Chủ sở hữu báo patch028/029 đã chạy Success.
- [ ] UAT authenticated với dữ liệu/quyền thật sau deploy. Trạng thái API/deploy theo `output/production-release-status.json`.

Các mục còn thiếu028 dưới đây đã được xử lý trong phạm vi029; điều kiện đủ hai mốc, đủ chứng từ và không giảm dưới lượng giao là kiểm soát nghiệp vụ, không tự bỏ qua.

## Checkpoint028 — sản xuất/nguyên liệu (18/11/2026)

- [x] KH-01/03/09/10: UI/RPC kế hoạch và phân kho đơn duyệt; SX chính/thêm/lỗi, giờ thực tế/ngày giao; append/thay toàn ngày với đảo phiếu và lịch sử; nhu cầu BOM, quy đổi/thiếu dữ liệu; kiểm kê đối chiếu và báo cáo theo kỳ/snapshot/CSV.81 tests + types/lint/build và30 kiểm tra route/kích thước đạt; xem `PRODUCTION_MATERIALS.md` và `TEST_RESULTS.md`.
- [x] Đóng gói DEV028 riêng sau027, thử atomic/replay/rollback cục bộ; không chạy cloud.
- [ ] Chủ sở hữu áp patch028 trên DEV và UAT với quyền/nghiệp vụ thật; kế hoạch đơn cũ cần phân kho.
- [ ] Tự ghép chứng từ kho vật lý để điền số kiểm kê; hiện nhập đủ các luồng và dẫn chứng thủ công.
- [ ] Luồng điều chỉnh SX đã có giao/bán posted và hủy toàn bộ SX ngày về0; hiện chặn, không sửa ngầm lịch sử.

KH-11 / phần công thức của KH-01/03/10: đã làm catalogue027 năm route, thành phần đa tầng/đơn vị riêng, phiên bản, tạo/sửa/sao chép, công bố/liên kết món, giá theo ngày và nguồn chưa rõ. Chuẩn bị21 công thức nháp và SQL cập nhật/nhập riêng, kiểm chứng PostgreSQL cục bộ và25 trường hợp route/kích thước; chưa chạy cloud. Mở docs/standalone/RECIPE_CATALOG.md và HANDOFF.md để tiếp tục. KH-01 tổng hợp tiêu hao và đối chiếu kho theo tuần/tháng/quý chưa hoàn thành từ task này; các định lượng/giá chưa rõ được tổng hợp riêng, không tự xác minh.

Đối chiếu dự án cũ theo yêu cầu mới: runtime menu đúng src/client/navigation.js + src/shared/schema.js (7 nhóm/37 mục), bỏ nhóm tự thêm Quản trị & tiện ích, Ki-ốt trong Kho, Orders trong Khách hàng, Admin/Nhật ký trong Quản trị hệ thống, tài sản trong Nhập liệu. Cấu hình phụ chuyển thành context tabs; giữ Portal/font. Thêm ActivityLog đọc audit_logs qua RLS/phân trang. Port Ki-ốt migration021: lô từ sales_lines posted, approve/receive/reject/sell/undo, source/version/period guards, quantity locks, ghi sales/debt/receipt/allocation/cash atomic, hoàn tác chặn linked payments, COGS null. 022 sửa 5 probe audit (3 null version, null approval, aggregate plan capacity) và thêm save_catalog bank_accounts với khóa kind khi có lịch sử. 22 migrations/78 bảng/26 RPC. 47 tests + types/TS/lint/build đạt; Chrome fixture 37 menu + 4 configuration routes và 6 mobile/dialog Ki-ốt/quỹ đạt; 15 test tham chiếu legacy trên mock đạt. Không gọi Apps Script/Sheets runtime, không nhập dữ liệu lịch sử, KHÔNG áp SQL cloud từ công cụ. Chạy web npm run db:kiosk-update sinh output/CHIFAA_PATCH_KIOSK_DEV.sql (021+022, SHA256 aef329d3803ccbe5661d5c30b1e3617dd4f482618a759ac7fc660d1829aab3c8). Owner chạy file này trên DEV hiện có, không chạy lại bootstrap. Đã test giữ record hiện có, guard replay và rollback toàn bộ patch. Chưa UAT authenticated/concurrency cloud. Toàn bộ chức năng cũ CHƯA chuyển đủ, đặc biệt NEW/APPEND/CORRECT, nguồn sales UI, tài sản/lương/report/backup/session. Chi tiết docs/standalone/LEGACY_PARITY.md; bằng chứng output/legacy-kiosk-verify.txt, legacy-kiosk-design-check.txt, legacy-reference-workflows-tests.txt.


Nâng cấp trình bày theo yêu cầu mới: Be Vietnam Pro tự phục vụ (400/600/700, dấu tiếng Việt), navy–cam rõ hơn, thang chữ/khoảng cách/card/bảng/form đồng nhất, focus bàn phím, input mobile 16px. Giữ Cổng đặt hàng trên desktop và mobile. 37/37 tests + types/TS/lint/build đạt; Chrome fixture 32 route và 5 màn mobile đạt, xác nhận font thực sự tải. Đây là kiểm tra giao diện cô lập, không phải UAT cloud hoặc chứng nhận chất lượng. Không thay nghiệp vụ, schema hoặc dữ liệu. Chi tiết docs/standalone/UI_REFERENCE.md; log output/ui-polish-verify.txt và ui-polish-build-final.txt.


Giao diện phác thảo: đã áp style gốc có scope, sidebar 5 nhóm/32 mục, bố cục danh mục/tổng quan/công thức và bố cục chờ backend. 37/37 tests, types/TS/lint/build đạt; Chrome fixture kiểm tra 32 route desktop và 5 drawer mobile, không lỗi JavaScript/tràn ngang. Chưa nghiệm thu pixel 100%, chưa UAT authenticated cloud. Các editor kho/sản xuất/kiểm kê vẫn còn khác cấu trúc phác thảo; phân hệ chờ backend khóa thao tác. Chi tiết docs/standalone/UI_REFERENCE.md. Không đổi migration hoặc nhập dữ liệu thật.


## Ưu tiên mới: xây standalone Vercel + Supabase

BE/Admin ban đầu: Google provider đã bật, APP_URL callback hoạt động trên domain chính. Đã tạo SQL cấp Admin đầu tiên đúng email chủ sở hữu xác nhận, có kiểm tra owner/verified/manager/deny và audit/idempotency; 35 tests + TS/lint/build đạt. Cần người dùng chạy output/CHIFAA_FIRST_ADMIN_DEV.sql trong Supabase SQL Editor rồi kiểm tra/app. Tiếp theo tiếp tục BE kế hoạch/sản xuất/kho, giao/thu hồi, tài chính theo FEATURE_MATRIX; chưa đánh dấu các giai đoạn xong.

DEV đã online: screenshot SQL Success và Vercel Ready. Probe domain chính https://chifaa-combine.vercel.app/login200; alias -web chuyển307 sang domain chính. Việc cần làm ngay trên Dashboard: APP_URL Vercel + redeploy (callback hiện503), Supabase Site/Redirect URLs và bật Google (hiệnfalse), cấp Admin và UAT. Không chạy lại bootstrap hoặc nhập dữ liệu cũ. Authenticated workflow chưa được kiểm tra.

DEV online: người dùng đã tạo Supabase, cấu hình env hợp lệ; Auth 200, schema chưa cài (PGRST205). Đã chuẩn bị Vercel config và SQL Editor bootstrap từ 20 migrations; 33 tests + TS/lint/build đạt. Tiếp theo: upload nhánh DEV, người dùng chạy gói SQL trên Dashboard, import đúng nhánh/root web vào Vercel, đặt APP_URL online, OAuth/Admin và nghiệm thu cloud. Không yêu cầu chạy app local; không nhập JSON cũ.

Kiểm kê: đã nối màn hình nhập số đếm theo trang 50 vật tư, snapshot tồn và phiên bản trong cùng lần đọc, lưu điều chỉnh atomic và thử lại cùng mã yêu cầu. 20 migrations / 24 RPC / 31 tests; TypeScript, lint, build đạt. Còn thiếu browser/cloud UAT và nghiệp vụ chuyển/đảo phiếu. Hướng dẫn người dùng chưa có DEV: docs/standalone/SUPABASE_DEV_SETUP.md.

P2: 19 migrations, 77 bảng, 23 RPC, 30/30 tests; TypeScript, lint và build đạt. Đã thêm editor công thức, tạo phiên bản sửa, xem BOM/giá vốn, 7 danh mục và form xác minh giá/quy đổi. Chặn công bố công thức chứa phiên bản con chưa có hiệu lực. Lookup trên 200 dòng và cập nhật giá nháp còn cần hoàn thiện. Chưa có Supabase DEV; tiếp tục kiểm kê và thao tác kho cục bộ.

Mới nhất:13migrations/77tables/21RPC,22tests; TS/lint/build + HTTP local đạt. UI sản xuất/nhập-xuất đã nối thêm; dropdown danh mục, auth/cache boundary, public-shell PWA và stagingimport có source/tests. Bảo vệ audit/payroll/history đã bổ sung. Ma trận chính xác: docs/standalone/FEATURE_MATRIX.md. Những checkpoint6/11/16tests phía dưới là lịch sử. Chưa có cloud; toàn dự án vẫn đang làm, không đánh dấu giai đoạn hoàn chỉnh chỉ vì schema/RPC có tests.

Checkpoint tiếp theo:16tests PostgreSQL,77tables/11migrations. Backend production/count/period/order/payment/manualinterest/attendance đã có transaction+tests; PortalUI gửi/xemđơn, nội bộ review, Admincheckbox đã nối. Màn hình workflow còn thiếu vẫn placeholderchặntácđộng, không đánh dấu toàn giai đoạn hoàn tất. Không có Supabasecloud, không deploy thật/import thật. Bảng bên dưới là checkpoint nền tảng trước phần bổ sung này.

Đặc tả: web/MASTER_SPEC.md. Mục tiêu Apps Script/importSheets cũ được thay thế; không sử dụng trong runtime mới.

| Giai đoạn | Trạng thái có bằng chứng | Còn lại |
|---|---|---|
| P0 Audit | Đọc fullmaster, schema/domain cũ,2Excel read-only hashkhôngđổi, logo, ERD/mapping | Mapping lịch sử chi tiết theo từng chứng từ |
| P1 Foundation | Next/Auth source,76tables/RLS/RBAC,6PostgreSQLtests, typecheck/lint/build đạt | Supabase DEV chưa tạo; hostedAuth/Storage/Realtime/Edge/invite/rate limits/singleAdmin còn chờ |
| P2 Catalog/recipe |5catalog CRUD+RPC có version/idempotency/audit; BOM/cycleSQL | UI tham chiếu bằng dropdown, version editing, BOM tests đầy đủ |
| P3 Operations | Schema chuẩn hóa | RPC production/count/returns + UI, nghiệm thu |
| P4 Portal | Layout riêng | Catalog giá riêng, orderRPC/RLSisolation/realtime/UI |
| P5 Finance/HR | Schema chuẩn hóa | Tất cả posting/adjustments/payroll+UI và quyết định tài chính |
| P6 Dashboard | AggregateSQL với null/permissions + UI metrics | Charts/drilldown/report snapshots/strategy |
| P7 Migration/offline | Mapping nguồn | Importtransaction/reconcile/PWA/drafts/export |
| P8 Hardening/deploy | Localtests nền tảng | CloudRLS/AuthE2E,10users/p95,backuprestore,preview; PROD chưa được phép |

Checkpoint P1 chuyển tiếp sang tác vụ độc lập P2/P3; không đánh dấu cloud integration đã xong.

## RPC-v2 — lỗi chữ ký vẫn tái diễn trên Google

- Đã triển khai haiDEV@36 và readback5file khớp. Chưa nghiệm thu chữ ký trên Google; bản35 thất bại đã được ghi nhận, không đánh dấu bug done chỉ vì local tests đạt.

- V2 chuẩn hóa chính thông điệp ký sang ASCII, prefix/version có ràng buộc; backend chỉ định UTF-8. Không chỉ escape chuỗi truyền như34.
- Thêm chẩn đoán khớp nội dung cho maintenance, không lộ checksum/khóa hay dùng checksum cấp quyền; phiên/HMAC/nonce/RBAC giữ nguyên.
- 290tests/syntax91/build và mock91bản ghi đạt. Chưa tái hiện nguyên nhân gốc trên Google; đang rollout, chưa nghiệm thu.

## EXCEL-ASSET — tải mẫu Excel

- Đã triển khai haiDEV@35, readback5file khớp. Chờ xác nhận tải xuống trên trình duyệt người dùng; dòng “đang rollout” bên dưới là checkpoint trước triển khai.

- Sửa publicAsset_ đọc nguyên văn ExcelRuntime bằng HtmlTemplate.getRawContent, không dựng HtmlOutput cho JavaScript.
- 288tests/syntax91/build đạt, có regression endpoint→browser thực thi vendor thật→tạo mẫu. Giữ hash/cache/allowlist tài nguyên, không đọc workbook khi tải thư viện.
- Đang rollout DEV; tải tệp thực tế trên Google còn chờ xác nhận.

## RPC-WIRE — lỗi chữ ký khi xem trước nhập dữ liệu

- Đã rollout hai DEV hiện có@34, readback5file khớp, manifest không đổi quyền. Chờ người dùng thử lại preview trên Google; các dòng “đang rollout” dưới đây là trước khi hoàn tất gán deployment.

- Hoàn tất mã và kiểm thử local: signed RPC gửi JSON ASCII nguyên vẹn; server giải mã trước khi xác minh, vẫn nhận client cũ. Không bỏ HMAC/nonce/RBAC.
- 287/287 tests, syntax91, build và parse bundle đạt. Chính lô91 bản ghi đã đi qua client ký → server preview/apply trong mock:154effects,0stock. Chưa nhập Google.
- Đang rollout DEV; cần thử lại preview trên trình duyệt thật. Ảnh lỗi không đủ chứng minh chính xác biến đổi nào trong cầu nối RPC; chưa tuyên bố nguyên nhân gốc đã tái hiện trên Google.

## Hệ thống đơn vị dùng chung — checkpoint mới

- ĐÃ DEPLOY DEV33: source da46387,2deployment/readback5file khớp;285tests/syntax90/build/bundle đạt. Import91bản ghi chỉ là mock, chưa ghi Google. Những dòng candidate phía dưới là checkpoint trước deploy.

- Đọc2workbook gốc, giữ hash; áp dụng quy cách độc lập cơ sở giá, ngưỡng trống khác0; chuẩn hóa63vật tư, lô91bản ghi và63provenance. Không ghi/xóa nguồn hoặc đích Google.
- Shared unitFactor/materialUnitState, admin inspect/save, import provenance transaction, bảo vệ đơn vị lịch sử và read-model invalidation:285tests/syntax90/build/bundle đạt. Candidate chờ rolloutverified. Xem docs/UNIT_SYSTEM.md.
- Giá/quy cách chỉ còn các mã thật sự thiếu căn cứ ở cuối output/legacy-2026-11-17/KET_QUA_CHUAN_HOA.md. Tiếp tục các task độc lập; không hỏi lại các quy cách đã có chứng cứ.

## Nhập dữ liệu cũ — đang chờ nguồn/kết nối

- Mới nhất: nhận63vật tư, nối37/37mã công thức; lô57bản ghi rõ ràng và giữ riêng30vật tư/16nhóm công thức chờ.279tests/syntax87 đạt. `scripts/legacy-material-preparation.mjs` không gọi Google; chưa ghi dữ liệu thật. Các dòng bên dưới là checkpoint trước khi nhận danh mục.

- Chuẩn bị22bản ghi danh mục và staging công thức có dòng nguồn: đạt local,276tests/syntax85. Công cụ `scripts/legacy-catalog-preparation.mjs` không gọi Google.
- Đọc/backup/preview/apply trên DEV: CHƯA THỰC HIỆN, không có browser hoặc Google Drive đã kết nối. Chưa xác định dữ liệu đích trùng ID/tên.
- Nhận danh mục vật tư, xác minh unit sốt phô mai/hiệu suất cơm/giá thu hồi và sai khác cost: còn chờ. Chi tiết docs/LEGACY_IMPORT_2026-11-17.md. Không thay deployment32.

## Checkpoint master hiện tại — DEV32 — 17/11/2026

- M01 bảo mật/phiên, M02 thu hồi ki-ốt, M03 bốn chế độ nhập, M04 KPI, M05 nguồn/backup, M06 liên kết đơn, M07 UOM/schema: đã có mã và kiểm thử local theo phạm vi ghi tại docs/MASTER_AUDIT_2026-11-17.md.
- M08 tích hợp:273tests/syntax83/build/bundle đạt; hai DEV@32 và readback5file đã xác minh. Không đổi dữ liệu/ACL/trigger hoặc phát hành Portal riêng.
- M09: độ đầy đủ giá vốn/lợi nhuận, batch cấu hình tĩnh theo RPC, poll60s/focus và phản hồi kiểm chứng backup; xem docs/MASTER_M09_2026-11-17.md. Trạng thái pending RAM chưa thay durable draft/outbox.
- Chưa hoàn tất Google/visual/ACL/2–5–8user UAT, migration nguồn gốc, giá trị/lô/hạn ki-ốt, chính sách còn chờ. Matrix vẫn PARTIAL cho tiêu chí chưa đủ bằng chứng; không gán PASS tự động.
- Bàn giao và bước tiếp theo: docs/MASTER_RESULT_2026-11-17.md, HANDOFF.md, DECISIONS_REQUIRED.md. Các mục cũ bên dưới là lịch sử tiến độ.

Danh sách T00–T19 dưới đây được lập lại từ 3 prompt vì người dùng chưa cung cấp TASKS.md gốc. DONE_LOCAL chỉ nghĩa đã viết/kiểm tra tại máy; chưa thay cho nghiệm thu Google hoặc khách hàng.

| Task | Nội dung | Trạng thái |
| --- | --- | --- |
| T00 | Giữ đầu vào, kiểm kê 32 menu, mapping | DONE_LOCAL |
| T01 | Repo/module/build/check/test, logo | DONE_LOCAL; đã review Chrome cục bộ desktop/màn hình nhỏ |
| T02 | Schema/workbook/setup idempotent/protection | LOCAL; Google/import pending |
| T03 | Import preview/apply/rollback | IMPLEMENTED_DEV_CODE: CSV/JSON, mẫu CSV, xem trước ràng buộc trạng thái nguồn, chống trùng, liên kết kho, journal chunk/rollback; chưa nhập dữ liệu Google thật |
| T04 | OAuth Apps Script/RBAC/admin session | DEPLOYED_DEV v21; Admin workspace đã được người dùng xác nhận; hai Google accounts thật/ACL chưa nghiệm thu |
| T05 | Danh mục/quy đổi/chiết khấu | LOCAL; dữ liệu thật pending |
| T06 | Công thức nhiều cấp/giá theo ngày | Phiếu sản xuất liên kết có snapshot định lượng/giá vốn; legacy chưa snapshot cần đối chiếu |
| T07 | Kho/sổ giao dịch/bút toán đảo | Đã nối sản xuất xuất kho/kiểm kê điều chỉnh, đảo theo lô, khóa kỳ; tồn đầu và Google UAT còn chờ |
| T08 | Sản xuất chính/thêm/hủy/kế hoạch | Phiếu mới tạo hiệu ứng kho tự động, thiếu tồn/giá không ghi; giữ dữ liệu cũ, không tự backfill |
| T09 | Hàng trả/doanh thu/đối soát | PARTIAL; mô hình ki-ốt tự động & quy tắc khách pending |
| T10 | Ca qua đêm/phụ cấp/lương theo nhóm | Đã chặn giao ca kể cả qua đêm, chốt lương/thưởng tạo chi, snapshot/in lại/hoàn tác; Google UAT còn chờ |
| T11 | Sổ quỹ/nợ/vay/tài sản | Đã phân bổ nợ theo khoản/thu nợ cũ, chặn trả vượt, tự nhập tiền lãi và lập chi theo kỳ theo yêu cầu, summary theo quyền; khấu hao/tồn thành phẩm trong kết quả còn chờ quy tắc |
| T12 | Dashboard/KPI/cùng thứ hai tuần | PARTIAL; bộ cảnh báo/biểu đồ phác thảo chưa tương đương hoàn toàn |
| T13 | Chiến lược/hòa vốn/thưởng trong trần | Chiến lược đã làm lại theo phác thảo: 8 khối phân tích, bảng chi tiết, bộ lọc kỳ và mô phỏng 30 ngày; 127 test đạt. Xem docs/CHIEN_LUOC.md; Google UAT và quy tắc kế toán đầy đủ còn chờ nghiệm thu. |
| T14 | Cổng khách riêng/thư mời/duyệt | Đã có tạo workbook riêng/thư mời/đồng bộ lịch/đẩy trạng thái/khách tra cứu theo thư mời; cần URL dự án Portal và cấu hình Google thật |
| T15 | Đồng bộ edit/poll/version/conflict | LOCAL; Google trigger & multi-cell edits pending |
| T16 | Cache/UX/performance/responsive | PARTIAL; có server cache theo quyền, loading và IndexedDB cho khóa phiên; dữ liệu nghiệp vụ chỉ RAM; p95 Google chưa đo |
| T17 | Logs/health/backup/restore | Có màn hình khóa kỳ, cấu hình/lịch, backup riêng tư/restore bản mới/import/recovery; Google UAT và retention còn chờ |
| T18 | Browser/mobile/security/load/UAT | 164 kiểm thử local đạt, 5.101 dòng, rollback/chunk, Portal hai workbook mock, quyền ghi-only, desktop/390px/mẫu in; Google/hai tài khoản thật vẫn chờ |
| T19 | Deploy/bàn giao tài khoản khách | PARTIAL; hai link DEV đã triển khai v21; chưa nghiệm thu Production/bàn giao khách |

Đợt mới đã xử lý L01/L02/L04/L05 và snapshot cho phiếu sản xuất mới liên kết (L03 legacy không thể tự suy ra quá khứ). Hướng dẫn 7 nhóm tại `docs/NGHIEP_VU_LIEN_KET.md`. Tiếp theo khởi tạo trên DEV, cấu hình Portal/backup thật, đối chiếu dữ liệu cũ và nghiệm thu hai Google accounts/ACL/trigger. Luân chuyển hàng trả, phân bổ tồn/khấu hao và mọi quy tắc kế toán chưa duyệt vẫn không được đánh dấu nghiệm thu theo số test.
## Lộ trình chính thức từ bộ tài liệu mới — 16/11/2026

Các ID T00–T19 ở bảng cũ phía trên là lịch sử, **không trùng nghĩa** với T00–T25 trong docs/requirements/07_TASKS_LO_TRINH.md. Từ đây dùng bộ mới và matrix78REQ.

| Task mới | Trạng thái thực tế |
| --- | --- |
| T00 audit/matrix | LOCAL_AUDIT_DONE:78REQ/36route/93acceptance, baseline166pass; Google inventory/legacy blocked |
| T01 auth feasibility | CODE_MOCK_PARTIAL / BLOCKED_GOOGLE_UAT: chưa hai Gmail và ACL thật |
| T02–T06 foundation/schema/journal | PARTIAL: code/test có; chưa normalized lines, migration versioned/clean-checkout checkpoint đầy đủ |
| T07 two-way sync | PARTIAL: hash/versions có; thiếu quarantine/onChange/cursor và latency Google |
| T08–T12 catalogs/recipes/production/stock | PARTIAL: xem matrix; thiếu effective master/recipe lines/source policies |
| T13 returns/kiosk | MISSING chuỗi returnId→received→sale, không coi sales.returned là ledger kiosk |
| T14 revenue/settlement | NEXT_G02: D01/D02/D03 đã chốt, cần shared formula/tests trước nghiệm thu |
| T15 entry modes | PARTIAL/MISSING: chưa acceptance100→130→90, lý do backfill và draft/diff |
| T16–T18 HR/finance/targets | PARTIAL: policy allowance/expense, labor cap cũ còn trừ cogs phải sửa |
| T19–T21 dashboards/CEO/Strategy | PARTIAL: shared metrics cần G02, thiếu đầy đủ KPI/sources/alerts |
| T22 Portal | CODE_MOCK_PARTIAL / GOOGLE_CONFIG_PENDING |
| T23 performance/UI | PARTIAL: chưa Google P50/P95, 10users, visual theme mới |
| T24 legacy migration | BLOCKED_SOURCE: thiếu hai workbook source, không import phỏng đoán |
| T25 release | BLOCKED_GATES: authGoogle/source/accounting/UAT, không production-ready |

### Tiến độ G02 sau xác nhận D01/D02/D03

T14/T18 core formula đã LOCAL_TESTED: net trước chi phí, hỗ trợ thu hồi riêng, phần điểm chịu phải trả; Food cost32,2%/SX15% cùng mẫu số; sửa labor headroom không trừ COGS và không tính khi thiếu nguồn/không đạt kế hoạch. 170test đạt, syntax49/build đạt. T00 checkpoint ba0ad6c. Chưa đủ return/kiosk/AR/COGS allocation/giảm trừ khác và Google UAT nên không đổi toàn task thành DONE. Xem docs/ACCOUNTING_POLICY.md.

G02 đã DEPLOYED_DEV22 sau readback4file; source3896256 được xuất archive/build/test170đạt. Chưa GoogleGate1/legacy/UAT, không setup lại vì không đổi header. Checkpoint docs/checkpoints/REQUIREMENTS_2026-11-16.md.


### G04 / T07 checkpoint

LOCAL_TESTED_PARTIAL: shared source validation, paging coverage, financial/linked-write gates, repeated scan quality and unverified editor audit. 177test, syntax50/build pass. No header migration. Remaining quarantine UI/journal integrity/import/Portal/onChange/cursor/Google UAT in docs/SOURCE_QUALITY.md. Deployment tracked in HANDOFF.

G04 checkpoint1e293cf ?? DEPLOYED_DEV23, readback4files kh?p v? hai DEV URL x?c nh?n@23; kh?ng setup l?i. Google UAT v?n pending.

Popup timing: LOCAL_TESTED177, closes before bootstrap after verified oauthFinish; actual Google browser auto-close remains unverified, sandbox/COOP fallback retained.

Excel downloads: LOCAL_TESTED185, all prior CSV output buttons replaced with .xlsx, Excel import template roundtrip and RBAC pagination preserved. No schema migration. Hosted download/desktop Excel UAT pending. See docs/EXCEL_EXPORT.md; rollout status HANDOFF.

Excel DEPLOYED_DEV26 after exact4file readback, no setup required; local185tests pass; hosted/desktop download UAT pending.

## Performance final local checkpoint — 2026-11-17

PERF01–05 LOCAL_TESTED210; PERF06 local benchmarks complete, Google/browser/concurrency UAT pending. Syntax58/build/bundled syntax/SHA/logo/offline Excel verified. Final measured mock and 40-sample client CPU benchmarks: docs/PERFORMANCE_2026-11-17.md. Added submitted-snapshot/ACK regression tests, 8-account permission isolation and derived workflow cache invalidation. No guaranteed Google latency. DEV rollout pending this entry; see HANDOFF for final version. Required after rollout: Admin → Nhật ký & đồng bộ → Cài lịch scan, backup và Portal. No setup/schema reset.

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
## Bảng tổng hợp giá vốn — giữ cột Cost nguồn, bỏ chữ tham khảo và nhãn nháp (2026-11-22, KH-01/KH-10/KH-11)

- [x] Hiển thị cột `Cost nguồn` với giá trị nguồn; bỏ chữ “tham khảo” khỏi tên cột và ẩn nhãn bản nháp; giữ giá vốn BOM và trạng thái đủ/thiếu cost.
- [x] Không sửa status phiên bản hay dữ liệu database; `npm run check`, `npm run lint`, `npm run build` và `git diff --check` đạt.
- [ ] Chưa chạy test/fixture theo phạm vi checkpoint UI này.


## T?ng h?p ??n h?ng v? giao d?ch theo ?i?m b?n ? 2026-11-23 (KH-12/01/03/04/05/10)

- [x] B?ng t?ng h?p theo ng?y v?i m?, ?i?m b?n/?i?n tho?i, ng?y giao, t?ng l??ng, chi?t kh?u, chi ti?t m?n, kh?u tr? c? (ch? khi c? ngu?n), thanh to?n, h?nh th?c thu v? ghi ch?; popup chi ti?t, Excel nhi?u sheet v? b?n in ngang c? logo.
- [x] T?i ?nh m?n t? danh m?c v? hi?n th? trong c?ng ??t h?ng; m? nhu c?u v?t t? theo ??n ?? duy?t/?ang giao, ??i chi?u t?n hi?n t?i v? b?o thi?u. ??n h?ng ch?a t? xu?t v?t t?; xu?t nguy?n li?u ti?p t?c theo s?n xu?t.
- [x] Giao th?nh c?ng t?o ??ng m?t ch?ng t? b?n h?ng v? kho?n ph?i thu theo snapshot ??n/chi?t kh?u; kh?ng t? ghi phi?u thu.
- [ ] Ch?t/tri?n khai ri?ng lu?ng h?ng h?y t?i ?i?m b?n, h? tr? kh?ng nh?n l?i, nh?n h?ng v?t l? v?o kiosk v?i gi? mua l?i v? ?nh h??ng kho?n ph?i thu; ch?t quy t?c b? tr? c?ng n? ??n c? (D04/D16). Hi?n c?c m?c n?y kh?ng t? b? ti?n, kh?ng nh?p kho.
- [ ] ?p migration trong DEV ???c ph?p v? UAT b?ng t?i kho?n th?t; ch?a ch?y cloud ho?c deploy.
## Đồng bộ thứ tự sản phẩm toàn ứng dụng — 2026-11-27 (KH-01/KH-03/KH-05/KH-10/KH-11/KH-12)

- [x] Dùng menu chung theo ảnh cho danh mục/đặt hàng/chi tiết đơn/hóa đơn/bảng bán hàng/sản xuất/công thức món; giữ dữ liệu nguồn và món ngoài danh sách.
- [x] Bảng tổng hợp web, in và Excel có phần món chính theo thứ tự ảnh và hai dòng nguyên cây sau dòng tổng; không lặp hàng nguyên cây phía trên.
- [x] Thêm migration 098 đưa mã món vào `production_options`, kiểm tra quyền và mã trả về bằng PostgreSQL cục bộ.
- [x] Database types khớp GitHub Actions; typecheck/lint/build đạt; full suite 242/242 và `git diff --check` sạch.
- [ ] Áp migration 098 vào môi trường được owner cho phép và UAT đăng nhập thật ở task phát hành; chưa commit/push/deploy.
## Sửa regression công thức/đơn/in sau commit 3f88b5d — 2026-11-27

- [x] Xác nhận build remote; truy vết lỗi runtime `recipe_catalog` do yêu cầu 100 > giới hạn 50 và sửa loader dùng chung.
- [x] Kiểm tra PostgreSQL và Chrome: phân trang 56 công thức, 6 trang công thức × 5 widths; danh mục 114 món; chi tiết đơn và PDF tổng hợp A4/hóa đơn A5 đúng menu.
- [x] Full suite 243/243, lint/build và kiểm tra diff đạt; browser fixture có ảnh/PDF trong `output/` được Git bỏ qua.
- [ ] Commit/push bản sửa và đối chiếu GitHub Actions/Vercel trên đúng commit mới; báo kết quả phát hành cuối phiên.
## Tổng tiền mặt + chuyển khoản thu từ đơn — 2026-12-01 (KH-05/KH-06/KH-10)

- [x] Đổi thẻ Dashboard vận hành thành tổng tiền mặt/chuyển khoản đã phân bổ vào chứng từ bán hàng đã chốt trong tháng đến ngày xem; tách nghĩa với số dư cuối kỳ của sổ quỹ.
- [x] Thêm field `order_cash_bank_vnd` qua migration 120 và test tổng khoản thu cash + bank.
- [ ] Chạy lại test DB, typecheck, lint, production build sau khi sửa SQL patch; chưa áp Supabase/cloud và chưa deploy.
