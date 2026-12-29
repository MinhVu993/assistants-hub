# OPEN QUESTIONS — Các quyết định nghiệp vụ & hạ tầng cần Doanh nghiệp xác nhận

> **Trạng thái:** Chờ xác nhận từ HR & IT Doanh nghiệp  
> **Quy tắc:** Không tự suy diễn nghiệp vụ còn thiếu. Mọi hạng mục dưới đây đều được thiết kế qua cấu hình/adapter an toàn và gắn dấu `TODO: BUSINESS_DECISION` trong mã nguồn khi cần.

| # | Hạng mục cần xác nhận | Giá trị mặc định an toàn trong MVP | Bộ phận chốt | Trạng thái |
|---|---|---|---|---|
| 1 | Tên chính thức của ứng dụng, logo và bộ nhận diện thương hiệu (brand guideline) | Tên làm việc `Factory Employee Information Hub`, bảng màu Industrial Clarity cấu hình qua CSS variables (`--brand-*`) | HR / Truyền thông nội bộ | Open |
| 2 | Số lượng nhà máy, tên và mã tổ chức chuẩn | Hỗ trợ đa nhà máy qua bảng `Factory`; seed giả lập 2 nhà máy (`FAC-01`, `FAC-02`) | HR / Ban Giám đốc | Open |
| 3 | Hệ thống HRIS nào là nguồn dữ liệu nhân viên chính thức? | Lưu `sourceSystem` trên `EmployeeProfile`; chuẩn bị Sync Adapter | HR / IT | Open |
| 4 | Đồng bộ nhân viên/tổ chức qua API hay import Excel/CSV theo lịch/thủ công? | Hỗ trợ CSV/XLSX Preview + Commit trong MVP; giao diện `HrisSyncAdapter` sẵn sàng cho API | IT / HR | Open |
| 5 | Toàn bộ 7.000+ nhân viên có tài khoản AD/SSO không? | Thiết kế Dual Auth Adapter (OIDC/SSO + EmployeeCode Auth) | IT | Open |
| 6 | Công nhân không có email công ty đăng nhập bằng phương thức nào (Mã NV + PIN/OTP/SMS/Kiosk)? | Cấu hình `EmployeeCodeAuthAdapter` (chờ IT duyệt cơ chế xác thực yếu tố thứ 2) | IT / HR | Open |
| 7 | Những bộ phận nào được phép tự đăng thông báo? | Phân quyền theo `DEPARTMENT_ADMIN` + `UserScope` | HR / Ban Giám đốc | Open |
| 8 | Loại thông báo nào cần duyệt 1 cấp, nhiều cấp, hay quy trình khẩn cấp rút gọn? | Mặc định bật quy trình `Draft → Review → Approve → Publish` kèm Separation of Duties cho `POLICY` & `IMPORTANT/URGENT`; quy trình khẩn cấp là cấu hình riêng có audit bắt buộc | HR / Pháp chế | Open |
| 9 | Ai có quyền phát hành thông báo toàn công ty? | Yêu cầu đồng thời permission `announcement:publish_company_wide` và scope `COMPANY` | HR / Ban Giám đốc | Open |
| 10 | Cấu trúc phân cấp `Factory → Division → Department → Section → Line` có đúng với tất cả nhà máy không? | Hỗ trợ đầy đủ 5 cấp và cho phép `nullable` các cấp trung gian | HR | Open |
| 11 | Ngôn ngữ bắt buộc: Tiếng Việt, Tiếng Anh, Tiếng Trung (Giản thể / Phồn thể)? | Mặc định `vi-VN`, kiến trúc i18n sẵn sàng bật `en-US` và `zh-CN`/`zh-TW`; không tự dịch chính sách bằng AI | HR / Ban Giám đốc | Open |
| 12 | Danh mục thông báo nào bắt buộc xác nhận đã đọc theo từng nhân viên? | Tùy chọn `requiresAcknowledgement` trên từng thông báo, mặc định bật cho thông báo chính sách bắt buộc | HR / Pháp chế | Open |
| 13 | Thời gian lưu trữ (retention) cho thông báo, phiên bản cũ, feedback và audit log là bao lâu? | Không xóa tự động trong MVP; cấu hình biến retention theo chính sách công ty | Pháp chế / IT | Open |
| 14 | Có yêu cầu lưu trữ/audit tuân thủ tiêu chuẩn riêng (ISO, kiểm toán khách hàng, Luật Lao động) không? | Audit log append-only lưu actor, action, timestamp, before/after đã loại bỏ PII | Pháp chế / QA | Open |
| 15 | File lưu tại server nội bộ (MinIO) hay Object Storage cloud nào? | S3-compatible Private Storage Adapter (MinIO mặc định cho local/on-prem) | IT | Open |
| 16 | Có hệ thống Email / Web Push nội bộ nào được IT phê duyệt sử dụng không? | Mặc định chỉ bật `IN_APP`; `EMAIL` và `WEB_PUSH` tắt mặc định qua env | IT | Open |
| 17 | URL chính thức của ứng dụng Chấm công và ứng dụng Báo cơm hiện tại là gì? | Cấu hình động qua bảng `ExternalApplication` và biến môi trường `ATTENDANCE_APP_URL`, `MEAL_APP_URL` | IT / HR | Open |
| 18 | Hệ thống chỉ chạy trong mạng LAN/VPN hay cho phép truy cập từ Internet (điện thoại 4G của công nhân)? | Self-host toàn bộ font/assets, thiết kế bảo mật sẵn sàng cho cả LAN lẫn Internet qua HTTPS | IT | Open |
| 19 | Hạ tầng triển khai mục tiêu: on-premise, private cloud hay public cloud? | Đóng gói Docker container + `docker-compose.yml` chuẩn hóa | IT | Open |
| 20 | Ai là chủ sở hữu nội dung (Content Owner) và người phê duyệt cuối cùng cho từng nhóm chính sách? | Hỗ trợ gán `ownerDepartmentId` và `WorkflowDefinition` theo từng danh mục/loại nội dung | HR / Các phòng ban | Open |
