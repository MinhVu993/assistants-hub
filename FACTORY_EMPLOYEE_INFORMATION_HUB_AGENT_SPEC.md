# FACTORY EMPLOYEE INFORMATION HUB
## Product Requirements, Functional Specification & AI Agent Implementation Guide

> **Tài liệu giao cho AI Coding Agent triển khai ứng dụng**  
> **Phiên bản:** 1.0  
> **Ngày:** 29/12/2026  
> **Ngôn ngữ tài liệu:** Tiếng Việt  
> **Đối tượng sử dụng:** Doanh nghiệp sản xuất có trên 7.000 người lao động  
> **Định hướng:** Internal Employee Information Portal + Content Management + Announcement Platform

---

# 0. HƯỚNG DẪN BẮT BUỘC DÀNH CHO AGENT

Tài liệu này là nguồn yêu cầu nghiệp vụ chính. Agent phải đọc toàn bộ tài liệu trước khi thiết kế hoặc thay đổi mã nguồn.

## 0.1. Nguyên tắc triển khai

1. **Không xây dựng lại hệ thống chấm công hoặc báo cơm.** Công ty đã có ứng dụng riêng cho hai nghiệp vụ này. Ứng dụng mới chỉ cung cấp liên kết đến ứng dụng hiện hữu, hướng dẫn sử dụng và điểm tích hợp trong tương lai nếu có API được phê duyệt.
2. Sản phẩm là **cổng thông tin chính thức cho người lao động**, đồng thời là công cụ để trợ lý HR và các bộ phận được phân quyền cập nhật nội dung.
3. Lấy **quản lý nội dung có phiên bản (Versioned Knowledge Base)** làm trung tâm; kết hợp với **bảng tin thông báo (Announcement Center)**.
4. Nội dung cũ phải được lưu để tra cứu lịch sử. Không ghi đè hoặc xóa âm thầm một phiên bản đã phát hành.
5. Nội dung được phát hành phải có người chịu trách nhiệm, thời điểm phát hành, thời gian hiệu lực và trạng thái rõ ràng.
6. Mọi API, Server Action, truy vấn dữ liệu và thao tác file đều phải kiểm tra quyền ở phía server. Ẩn nút trên giao diện không được xem là cơ chế bảo mật.
7. Không tự suy diễn nghiệp vụ còn thiếu. Đánh dấu các giá trị chưa được doanh nghiệp xác nhận bằng cấu hình hoặc `TODO: BUSINESS_DECISION`, ghi lại trong `docs/OPEN_QUESTIONS.md` và chọn cách triển khai an toàn nhất.
8. Ưu tiên kiến trúc dễ bảo trì, dễ kiểm thử, module hóa theo nghiệp vụ. Không tạo Microservices trong MVP.
9. Không đưa dữ liệu nhân viên, file nội bộ hoặc dữ liệu thử nghiệm chứa thông tin thật lên dịch vụ bên ngoài nếu chưa được cho phép.
10. Không sử dụng dữ liệu cá nhân thật để seed hoặc demo. Dùng dữ liệu giả lập.

## 0.2. Quy trình làm việc bắt buộc

Trước khi code:

1. Kiểm tra repository hiện tại, cấu trúc thư mục, package manager, framework, quy ước coding, database, authentication và các component đã có.
2. Nếu repository đã có ứng dụng, **không khởi tạo lại hoặc ghi đè dự án**. Đề xuất migration/refactor tối thiểu.
3. Tạo `docs/IMPLEMENTATION_PLAN.md`, liệt kê các phase, file/module sẽ tạo hoặc sửa, phụ thuộc và cách kiểm chứng.
4. Tạo `docs/OPEN_QUESTIONS.md` cho các quyết định nghiệp vụ chưa rõ.
5. Trình bày ngắn gọn phát hiện về codebase và kế hoạch trước khi thay đổi các phần nền tảng.

Trong khi code:

- Triển khai theo từng phase tại mục 17, không tạo một PR/commit khổng lồ cho toàn bộ ứng dụng.
- Sau mỗi module, chạy formatter, lint, typecheck, unit test và integration test có liên quan.
- Không để TODO giả, nút bấm không hoạt động, dữ liệu hard-code trong production UI hoặc trang chỉ có giao diện tĩnh.
- Mọi trạng thái loading, empty, error, success, permission denied và offline phải có UI phù hợp.
- Sử dụng transaction cho thao tác nghiệp vụ liên quan nhiều bảng.
- Dùng pagination/filter phía server cho danh sách lớn.
- Cập nhật tài liệu kỹ thuật và changelog khi thay đổi thiết kế.

Khi hoàn tất:

- Chạy toàn bộ test suite, lint, typecheck và production build.
- Cung cấp danh sách chức năng đã hoàn thành, chức năng còn thiếu, quyết định còn chờ, lệnh chạy local, cách cấu hình môi trường và kết quả kiểm thử.
- Không tuyên bố đã kiểm thử tải hoặc bảo mật nếu chưa thực sự chạy các bài kiểm thử đó.

## 0.3. Quy tắc xử lý xung đột yêu cầu

Thứ tự ưu tiên:

1. Các quyết định được người dùng/doanh nghiệp xác nhận sau cùng.
2. Tài liệu này.
3. Quy ước và kiến trúc đang có trong repository (nếu không xung đột với mục tiêu sản phẩm).
4. Best practice chính thức của framework và thư viện đang sử dụng.

Nếu phát hiện xung đột, ghi vào `docs/OPEN_QUESTIONS.md`, không tự ý thay đổi phạm vi sản phẩm.

---

# 1. TỔNG QUAN SẢN PHẨM

## 1.1. Tên sản phẩm

Tên làm việc: **Factory Employee Information Hub**.

Tên hiển thị, logo, màu sắc và thương hiệu phải có thể cấu hình. Không hard-code tên công ty vào logic nghiệp vụ.

## 1.2. Mục tiêu

Xây dựng một cổng thông tin nội bộ giúp:

- Trợ lý HR cập nhật thông báo, chính sách, quy định, hướng dẫn, biểu mẫu và tài liệu chính thức.
- Các phòng ban liên quan có thể gửi nội dung đến đúng nhóm người lao động.
- Người lao động dễ dàng biết nội dung mới, nội dung thay đổi và nội dung đang có hiệu lực.
- Người lao động tra cứu lại thông tin cũ, phiên bản trước và tài liệu đã từng áp dụng.
- HR theo dõi người đã đọc/chưa đọc và người đã xác nhận/chưa xác nhận đối với thông báo cần xác nhận.
- Công ty có một nguồn thông tin nội bộ thống nhất thay cho việc lưu trữ phân tán qua email, nhóm chat, file chia sẻ và thông báo giấy.

## 1.3. Định vị sản phẩm

Đây **không phải** HRM tổng thể, hệ thống chấm công, hệ thống báo cơm, hệ thống tính lương hoặc hệ thống tuyển dụng.

Sản phẩm là sự kết hợp của:

- Employee Information Portal.
- Internal Announcement Platform.
- Versioned Knowledge Base.
- Document & Form Center.
- Read/Acknowledgement Tracking.
- Basic Employee Feedback & FAQ.

## 1.4. Người dùng mục tiêu

- Công nhân viên sản xuất.
- Nhân viên văn phòng.
- Trợ lý HR.
- Nhân viên HR/C&B được cấp quyền đăng nội dung.
- Đại diện các bộ phận liên quan như Admin, IT, EHS, Production, Finance, Union hoặc bộ phận khác.
- Người duyệt nội dung.
- Quản trị viên hệ thống.

## 1.5. Quy mô

- Quy mô dữ liệu ban đầu: trên 7.000 người lao động.
- Có thể mở rộng 10.000–20.000 tài khoản mà không phải thay đổi kiến trúc căn bản.
- Nhiều nhà máy/division/department/section/line.
- Sử dụng đồng thời trên desktop, tablet và smartphone.
- Hỗ trợ các đợt truy cập cao điểm khi có thông báo quan trọng.

## 1.6. Nguyên tắc sản phẩm

- Mobile-first cho người lao động; desktop-first cho trang quản trị.
- Nội dung chính thức phải có nguồn phát hành và ngày hiệu lực.
- Phân biệt `đã xem` với `đã xác nhận`.
- Phân biệt nội dung đang soạn, đang chờ duyệt, đã phát hành, hết hiệu lực và đã thu hồi.
- Lịch sử phiên bản phải bất biến sau khi phát hành.
- Nhân viên chỉ xem nội dung thuộc đối tượng được phép nhận hoặc nội dung công khai nội bộ.
- Dữ liệu nhân viên và cơ cấu tổ chức được lấy từ nguồn HRIS chính thức khi có thể.
- Ưu tiên giao diện tiếng Việt; chuẩn bị kiến trúc đa ngôn ngữ, có thể bật tiếng Anh/tiếng Trung theo quyết định của công ty.

---

# 2. PHẠM VI SẢN PHẨM

## 2.1. In Scope – Phải triển khai

1. Đăng nhập và quản lý phiên.
2. Quản lý người dùng, vai trò và quyền.
3. Đồng bộ/import danh sách nhân viên và cơ cấu tổ chức.
4. Trang chủ Employee Portal.
5. Announcement Center.
6. Content/Policy/Knowledge Base có quản lý phiên bản.
7. So sánh phiên bản cũ và mới.
8. Document & Form Center có quản lý phiên bản file.
9. Phân phối nội dung theo đối tượng nhận.
10. Notification Center trong ứng dụng.
11. Đánh dấu đã đọc và xác nhận đã đọc.
12. Báo cáo mức độ tiếp nhận thông báo.
13. FAQ và phản hồi/câu hỏi cơ bản.
14. Workflow soạn thảo – duyệt – phát hành.
15. Audit log cho các thao tác quan trọng.
16. Liên kết đến ứng dụng chấm công/báo cơm hiện tại.
17. Responsive/PWA-ready.
18. Tìm kiếm, lọc, phân trang.
19. Dashboard cho người quản trị nội dung.

## 2.2. Out of Scope – Không triển khai trong dự án này

Agent không được tự thêm các module sau vào MVP:

- Chấm công bằng vân tay, khuôn mặt, GPS, QR hoặc Wi-Fi.
- Ghi nhận giờ vào/ra và tính công.
- Tính lương, tính OT hoặc tính phép.
- Đăng ký, hủy hoặc quản lý suất ăn.
- Quản lý thực đơn, nhà ăn hoặc cấp phát cơm.
- Quản lý tuyển dụng.
- Quản lý hợp đồng lao động đầy đủ.
- Quản lý hồ sơ y tế chuyên sâu.
- Giải quyết quyền lợi BHXH trực tiếp.
- Quản lý ký túc xá, xe đưa đón hoặc tài sản.
- Chatbot AI tự trả lời chính sách như một nguồn chính thức.

Các chức năng trên chỉ được xem xét cho giai đoạn khác nếu có yêu cầu mới được xác nhận.

## 2.3. Tích hợp với ứng dụng đang có

Trong MVP:

- Hiển thị shortcut/link đến ứng dụng chấm công hiện tại.
- Hiển thị shortcut/link đến ứng dụng báo cơm hiện tại.
- Cho phép quản trị viên cấu hình URL, tên hiển thị, biểu tượng, mô tả, thứ tự và đối tượng được nhìn thấy.
- Hỗ trợ mở cùng tab hoặc tab mới theo cấu hình.
- Có thể hiển thị hướng dẫn sử dụng hoặc thông báo liên quan.

Không giả định đã có API hoặc SSO. Chỉ phát triển tích hợp dữ liệu khi doanh nghiệp cung cấp tài liệu API, thông tin xác thực và chấp thuận phạm vi tích hợp.

---

# 3. NGƯỜI DÙNG, VAI TRÒ VÀ PHÂN QUYỀN

## 3.1. Vai trò mặc định

| Role | Mô tả | Quyền chính |
|---|---|---|
| EMPLOYEE | Người lao động | Xem nội dung được phân phối, tìm kiếm, tải tài liệu, gửi phản hồi |
| CONTENT_CONTRIBUTOR | Người soạn nội dung | Tạo/sửa draft trong phạm vi bộ phận được cấp |
| CONTENT_EDITOR | Biên tập viên | Kiểm tra nội dung, chỉnh sửa draft, gửi duyệt |
| CONTENT_APPROVER | Người duyệt | Approve/reject nội dung trong phạm vi được giao |
| PUBLISHER | Người phát hành | Phát hành hoặc lên lịch nội dung đã duyệt |
| HR_ADMIN | Quản trị nghiệp vụ HR | Quản lý nội dung HR, biểu mẫu, đối tượng nhận và báo cáo được cấp |
| DEPARTMENT_ADMIN | Quản trị nội dung bộ phận | Quản lý nội dung thuộc bộ phận được giao |
| ORG_ADMIN | Quản trị cơ cấu tổ chức | Quản lý đồng bộ/import tổ chức và nhân viên theo quyền |
| SYSTEM_ADMIN | Quản trị kỹ thuật | Cấu hình hệ thống, tài khoản và tích hợp; không mặc nhiên được đọc tài liệu nhạy cảm |
| AUDITOR | Kiểm tra/đọc báo cáo | Đọc lịch sử và báo cáo trong phạm vi được cấp, không sửa dữ liệu |

Vai trò là bộ quyền mẫu. Hệ thống vẫn phải hỗ trợ permission-based access và phạm vi dữ liệu (scope), không chỉ kiểm tra role name.

## 3.2. Quyền theo phạm vi tổ chức

Cấu trúc tổ chức mặc định:

`Company → Factory → Division → Department → Section → Line → Employee`

Cần hỗ trợ thiếu một số cấp hoặc cấu trúc tổ chức khác nhau theo từng nhà máy. Không bắt buộc mọi nhân viên phải có đầy đủ tất cả cấp.

Mỗi tài khoản quản trị có thể được giới hạn theo:

- Toàn công ty.
- Một hoặc nhiều nhà máy.
- Một hoặc nhiều division.
- Một hoặc nhiều department.
- Một hoặc nhiều section/line.

Quyền phải được kiểm tra tại server trong mọi thao tác đọc/sửa/xóa/xuất dữ liệu.

## 3.3. Ma trận quyền sơ bộ

| Chức năng | Employee | Contributor | Editor | Approver | Publisher | Admin |
|---|---:|---:|---:|---:|---:|---:|
| Xem nội dung được phân phối | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Tạo draft | - | ✓ | ✓ | Tùy quyền | ✓ | ✓ |
| Sửa draft thuộc phạm vi | - | ✓ | ✓ | Tùy quyền | ✓ | ✓ |
| Gửi duyệt | - | ✓ | ✓ | - | - | ✓ |
| Duyệt/từ chối | - | - | - | ✓ | - | Tùy cấu hình |
| Phát hành | - | - | - | - | ✓ | Tùy cấu hình |
| Quản lý đối tượng nhận | - | Tùy quyền | Tùy quyền | - | ✓ | ✓ |
| Xem báo cáo xác nhận | Của mình | Hạn chế | Theo phạm vi | Theo phạm vi | Theo phạm vi | Theo quyền |
| Quản lý user/role | - | - | - | - | - | ✓ |
| Xem audit log | - | Hạn chế | Hạn chế | Hạn chế | Hạn chế | ✓ |

Agent phải biến ma trận này thành permission code cụ thể và viết test cho từng quyền.

## 3.4. Quy tắc phân quyền quan trọng

- Người dùng không thể tự nâng quyền.
- Không lấy `userId`, `employeeId`, `role` hoặc `scope` từ request body để tin tưởng trực tiếp; phải lấy danh tính từ session và quyền từ database/authorization service.
- Người dùng không thể xem danh sách người nhận hoặc báo cáo của một thông báo nếu không có quyền quản lý nội dung tương ứng.
- Nhân viên chỉ được xem hồ sơ tài khoản tối thiểu của mình; không cần hiển thị dữ liệu nhân sự nhạy cảm.
- `SYSTEM_ADMIN` không mặc nhiên được truy cập nội dung/file nhạy cảm nếu không có permission phù hợp.
- Các thao tác export danh sách người đọc phải có permission riêng và được audit.

---

# 4. THIẾT KẾ NGHIỆP VỤ CỐT LÕI

## 4.1. Hai loại đối tượng nội dung khác nhau

Phải phân biệt rõ:

### A. Knowledge Content – Nội dung chính thức lâu dài

Ví dụ:

- Chính sách nghỉ phép.
- Quy trình xin nghỉ bệnh.
- Quy định nghỉ cưới/nghỉ tang.
- Hướng dẫn hồ sơ thai sản nam/nữ.
- Nội quy lao động.
- Hướng dẫn sử dụng hệ thống.
- Hướng dẫn liên hệ HR.
- Câu hỏi thường gặp.
- Biểu mẫu HR.

Nội dung này có phiên bản và ngày hiệu lực. Một phiên bản có thể được thay thế bởi phiên bản khác.

### B. Announcement – Thông báo theo sự kiện/thời điểm

Ví dụ:

- Thông báo lịch nghỉ lễ.
- Thông báo thay đổi giờ làm trong một ngày cụ thể.
- Thông báo cập nhật biểu mẫu mới.
- Thông báo lịch phát lương.
- Thông báo bảo trì hệ thống.
- Thông báo hoạt động công ty.

Thông báo có thời gian xuất bản, đối tượng nhận, hạn hiển thị và có thể yêu cầu xác nhận.

Một announcement có thể liên kết đến một knowledge content hoặc document version. Không dùng announcement thay thế cho kho chính sách lâu dài.

## 4.2. Vòng đời nội dung (Content Lifecycle)

Trạng thái đề xuất:

- `DRAFT`: Đang soạn.
- `IN_REVIEW`: Đang chờ kiểm tra/duyệt.
- `CHANGES_REQUESTED`: Yêu cầu chỉnh sửa.
- `APPROVED`: Đã duyệt, chờ phát hành.
- `SCHEDULED`: Đã lên lịch.
- `PUBLISHED`: Đang phát hành/có hiệu lực.
- `SUPERSEDED`: Đã được phiên bản mới thay thế.
- `EXPIRED`: Hết hiệu lực theo ngày.
- `WITHDRAWN`: Thu hồi/ngừng áp dụng.
- `REJECTED`: Bị từ chối.

Không cho phép chuyển trạng thái tùy ý. Xây dựng state transition service và test các chuyển trạng thái hợp lệ.

## 4.3. Quy trình tạo và phát hành nội dung

1. Contributor tạo draft.
2. Contributor chọn loại nội dung, danh mục, bộ phận sở hữu và đối tượng dự kiến.
3. Contributor nhập tiêu đề, nội dung, tóm tắt, ngày hiệu lực, file đính kèm và lý do cập nhật.
4. Contributor gửi duyệt.
5. Editor kiểm tra nội dung và định dạng.
6. Approver phê duyệt hoặc yêu cầu chỉnh sửa/từ chối.
7. Publisher phát hành ngay hoặc lên lịch.
8. Hệ thống lưu snapshot phiên bản đã phát hành.
9. Hệ thống tạo đối tượng nhận theo tiêu chí đã chọn.
10. Hệ thống tạo notification/delivery job.
11. Nhân viên xem nội dung; hệ thống ghi nhận `viewed_at`.
12. Nếu yêu cầu xác nhận, nhân viên bấm xác nhận; hệ thống ghi nhận `acknowledged_at`.
13. Khi có phiên bản mới, phiên bản cũ chuyển thành `SUPERSEDED` hoặc kết thúc hiệu lực theo ngày được cấu hình.

## 4.4. Quy tắc versioning

- Mỗi lần phát hành tạo một `ContentVersion` bất biến.
- Không chỉnh sửa trực tiếp nội dung của phiên bản đã phát hành.
- Chỉnh sửa sau phát hành phải tạo draft revision mới.
- Phiên bản cần có `versionLabel` (ví dụ 1.0, 1.1, 2.0) hoặc số phiên bản tăng tự động.
- Cho phép người soạn nhập change summary bắt buộc khi cập nhật.
- Hỗ trợ ngày hiệu lực và ngày kết thúc hiệu lực.
- Hỗ trợ so sánh 2 phiên bản.
- Hiển thị rõ phiên bản hiện hành, phiên bản sắp có hiệu lực và các phiên bản cũ.
- Chỉ một phiên bản được coi là hiện hành cho cùng một content trong một khoảng thời gian, trừ khi doanh nghiệp có cấu hình đặc biệt.
- Lưu người tạo, người duyệt, người phát hành, thời gian và lý do.

## 4.5. So sánh phiên bản cũ/mới

Tạo giao diện compare:

- Cột trái: phiên bản cũ.
- Cột phải: phiên bản mới.
- Thêm mới: highlight màu xanh.
- Nội dung bị xóa: highlight màu đỏ và gạch ngang.
- Nội dung thay đổi: thể hiện phần khác biệt.
- Metadata cũng phải được so sánh: tiêu đề, danh mục, đối tượng nhận, ngày hiệu lực, tài liệu đính kèm.
- Có nút xem toàn bộ phiên bản và xem change summary.

Không dựa hoàn toàn vào so sánh HTML đã render. Lưu source content có cấu trúc và chuẩn hóa để diff an toàn. Không render HTML thô chưa sanitize.

## 4.6. Đối tượng nhận (Audience Targeting)

Quản trị nội dung phải chọn một hoặc nhiều điều kiện:

- Toàn công ty.
- Nhà máy.
- Division.
- Department.
- Section.
- Line.
- Danh sách nhân viên cụ thể (chỉ người có quyền).
- Nhóm nhân viên được định nghĩa trước.

Điều kiện có thể kết hợp bằng OR giữa các target group. Cần thể hiện rõ số lượng người nhận ước tính trước khi phát hành.

### Snapshot đối tượng nhận

Tại thời điểm phát hành:

- Resolve các target thành danh sách nhân viên cụ thể.
- Lưu recipient snapshot để có thể chứng minh nội dung đã gửi cho nhóm nào vào thời điểm nào.
- Lưu thông tin tổ chức tối thiểu của recipient tại thời điểm phát hành để báo cáo lịch sử không bị sai khi nhân viên chuyển bộ phận sau này.
- Dữ liệu recipient có thể lớn; tạo bằng background job/chunk và có retry/idempotency.
- Không tự động thêm nhân viên mới vào thông báo lịch sử đã phát hành, trừ khi có chức năng resend/reopen được cấp quyền.

## 4.7. Read vs Acknowledgement

Hai trạng thái phải độc lập:

- `VIEWED`: người dùng đã mở/xem nội dung.
- `ACKNOWLEDGED`: người dùng chủ động xác nhận đã tiếp nhận.

Quy tắc:

- `viewed_at` có thể được ghi tự động khi nội dung thực sự được mở.
- `acknowledged_at` chỉ được ghi khi người dùng thao tác nút xác nhận.
- Không tự động xác nhận khi mở thông báo.
- Nếu nội dung không yêu cầu xác nhận, không hiển thị nút xác nhận bắt buộc.
- Một nhân viên không thể xác nhận thay người khác.
- Nếu có yêu cầu xác nhận lại sau khi nội dung được cập nhật, phải tạo version/announcement mới hoặc một acknowledgement campaign mới; không ghi đè bằng chứng cũ.

## 4.8. Announcement lifecycle

Trạng thái:

- `DRAFT`
- `IN_REVIEW`
- `APPROVED`
- `SCHEDULED`
- `PUBLISHED`
- `ARCHIVED`
- `CANCELLED`

Announcement cần có:

- Tiêu đề.
- Nội dung ngắn và nội dung đầy đủ.
- Category.
- Priority: `NORMAL`, `IMPORTANT`, `URGENT`.
- Publisher department.
- Author/owner.
- Published at.
- Display from / display until.
- Target audience.
- Optional linked content/document.
- Optional acknowledgement requirement.
- Optional attachment.
- Locale/language.

Thông báo khẩn cấp không được bỏ qua audit. Nếu doanh nghiệp yêu cầu quy trình phát hành rút gọn cho urgent, phải là cấu hình riêng, có người chịu trách nhiệm và log đầy đủ.

---

# 5. CHỨC NĂNG EMPLOYEE PORTAL

## 5.1. Trang chủ

Mục tiêu: người lao động trong vài giây có thể nhận biết thông tin mới và tìm được thứ mình cần.

Thành phần theo thứ tự ưu tiên:

1. Header: logo, tên công ty, lời chào/tên hiển thị, thông báo chưa đọc, menu tài khoản.
2. Search bar nổi bật: tìm chính sách, thông báo, biểu mẫu, hướng dẫn.
3. Khối `Thông tin quan trọng` (urgent/important còn hiệu lực).
4. Khối `Cập nhật mới nhất`.
5. Khối `Nội dung vừa thay đổi`.
6. Khối `Cần xác nhận đã đọc`.
7. Shortcut `Quy định & Chính sách`, `Biểu mẫu`, `Hướng dẫn`, `FAQ`.
8. Shortcut đến ứng dụng chấm công và báo cơm hiện có.

Không hiển thị dashboard KPI nhân sự hoặc biểu đồ quản trị cho Employee Portal.

## 5.2. Trang thông báo

- Danh sách thông báo theo thời gian.
- Filter theo category, priority, department, trạng thái đọc, khoảng ngày.
- Search theo title/summary/content.
- Hiển thị badge quan trọng/khẩn cấp.
- Hiển thị trạng thái mới, đã đọc, cần xác nhận.
- Pagination/infinite loading có kiểm soát; ưu tiên pagination server-side.
- Có trang chi tiết thông báo.
- Hiển thị người/bộ phận phát hành và thời gian.
- Hiển thị file đính kèm bằng link tải an toàn.
- Có nội dung liên quan và bài viết/biểu mẫu liên kết.

## 5.3. Thư viện chính sách và hướng dẫn

- Danh mục phân cấp.
- Search.
- Filter theo loại, bộ phận sở hữu, trạng thái hiệu lực.
- Detail page có nội dung, version, ngày hiệu lực, ngày cập nhật, owner.
- Tab `Phiên bản hiện tại` và `Lịch sử phiên bản`.
- Nội dung cũ hiển thị cảnh báo `Đã được thay thế` hoặc `Hết hiệu lực`.
- Không để người dùng nhầm phiên bản cũ với phiên bản đang áp dụng.

## 5.4. Trung tâm biểu mẫu/tài liệu

- Danh sách tài liệu theo danh mục.
- Search và filter.
- Thể hiện document code, version, ngày hiệu lực, trạng thái.
- Xem preview đối với PDF/hình ảnh nếu an toàn và được hỗ trợ.
- Download qua signed URL hết hạn.
- Cảnh báo tài liệu hết hiệu lực.
- Có liên kết đến hướng dẫn sử dụng biểu mẫu.
- Không để file private nằm trong public folder hoặc URL không bảo vệ.

## 5.5. Notification Center

- Danh sách notification cá nhân.
- Đánh dấu một mục hoặc tất cả là đã đọc.
- Click notification mở đúng nội dung.
- Unread count.
- Notification không được tiết lộ nội dung nhạy cảm trên màn hình khóa; nội dung push mặc định chỉ nên hiển thị tiêu đề chung nếu chưa cấu hình bảo mật.

## 5.6. FAQ & Feedback

FAQ:

- Danh sách câu hỏi theo category.
- Search câu hỏi.
- Bài trả lời có liên kết đến policy/document chính thức.
- Hiển thị ngày cập nhật.

Feedback:

- Nhân viên gửi câu hỏi/góp ý.
- Chọn category.
- Nhập nội dung.
- Có thể đính kèm file trong giới hạn cấu hình.
- Cho phép gửi ẩn danh chỉ khi doanh nghiệp xác nhận hỗ trợ; mặc định feedback gắn với user để HR phản hồi.
- Có trạng thái: `OPEN`, `IN_PROGRESS`, `WAITING_FOR_EMPLOYEE`, `RESOLVED`, `CLOSED`.
- Hỗ trợ phản hồi qua thread cơ bản, không cần xây dựng chat realtime trong MVP.

## 5.7. Existing Applications

Có trang hoặc cụm shortcut:

- Ứng dụng chấm công.
- Ứng dụng báo cơm.

Các link, mô tả, icon, thứ tự, audience và trạng thái active cấu hình từ Admin Portal.

---

# 6. CHỨC NĂNG ADMIN PORTAL

## 6.1. Admin Dashboard

Các widget:

- Tổng số nội dung đang Published.
- Nội dung Draft/đang chờ duyệt.
- Nội dung sắp hết hiệu lực.
- Thông báo đang hoạt động.
- Thông báo yêu cầu xác nhận.
- Tỷ lệ đọc/xác nhận tổng quan.
- Feedback đang mở.
- Hoạt động gần đây.

Dashboard phải lọc theo phạm vi quyền của người dùng hiện tại.

## 6.2. Content Management

- Tạo content theo template.
- Lưu draft.
- Autosave có kiểm soát hoặc nút Save Draft rõ ràng.
- Rich text editor an toàn.
- Chèn heading, paragraph, list, table, link, image.
- Preview desktop/mobile.
- Chọn category/owner/locale.
- Nhập effective date/expiry date.
- Quản lý version.
- Nhập change summary.
- Gửi duyệt.
- Xem lịch sử thao tác.

### Rich text editor requirements

- Editor lưu structured JSON hoặc định dạng portable được chọn, không lưu HTML tùy ý như dữ liệu tin cậy.
- Sanitize nội dung khi render.
- Chặn script, iframe không được phép, event handler, javascript URL và embed nguy hiểm.
- Hỗ trợ paste từ Word ở mức cơ bản nhưng phải chuẩn hóa style.
- Bảng và hình ảnh phải responsive.
- Nội dung có thể xem tốt trên màn hình điện thoại.

## 6.3. Announcement Management

- Tạo announcement.
- Chọn category/priority.
- Chọn target audience.
- Xem số lượng người nhận dự kiến.
- Preview notification.
- Cấu hình display period.
- Cấu hình acknowledgement required.
- Liên kết đến policy/document.
- Gửi duyệt/phát hành/lên lịch.
- Xem delivery status và read/ack report.
- Archive/cancel theo quyền.

## 6.4. Document Management

- Upload file.
- Nhập document code/title/category/owner.
- Version file.
- Ngày hiệu lực.
- Ngày hết hiệu lực.
- Linked content/article.
- Trạng thái hiện tại/thay thế/hết hiệu lực.
- Quản lý quyền tải xuống.
- Preview khi phù hợp.
- Kiểm tra file trùng/checksum.
- Audit thao tác upload, download đối với tài liệu nhạy cảm.

## 6.5. Audience Management

- Chọn nhiều cấp tổ chức.
- Chọn danh sách nhân viên cụ thể nếu được phép.
- Tạo nhóm đối tượng thường dùng.
- Preview số lượng người nhận.
- Hiển thị các target đang kết hợp bằng AND/OR một cách dễ hiểu.
- Không cho phép gửi đến toàn công ty nếu người đăng không có quyền toàn công ty.

## 6.6. Read/Acknowledgement Report

- Tổng recipients.
- Đã nhận/được tạo delivery record.
- Đã xem.
- Chưa xem.
- Đã xác nhận.
- Chưa xác nhận.
- Tỷ lệ theo nhà máy/division/department/section.
- Danh sách chi tiết theo quyền.
- Export CSV/XLSX nếu được cấp quyền.
- Bộ lọc ngày và trạng thái.
- Hiển thị snapshot tổ chức tại thời điểm gửi.

Không gọi trạng thái `DELIVERED` nếu ứng dụng chỉ tạo notification trong database mà chưa xác minh được push/email provider. Phân biệt `QUEUED`, `IN_APP_CREATED`, `PUSH_SENT`, `PUSH_FAILED`, `VIEWED`, `ACKNOWLEDGED`.

## 6.7. Workflow Administration

MVP dùng workflow đơn giản có cấu hình:

`Draft → Review → Approve → Publish`

Cấu hình theo loại nội dung và phạm vi tổ chức:

- Người soạn.
- Editor (tùy chọn).
- Approver 1..n.
- Publisher.

Bắt buộc lưu action history: actor, action, comment, timestamp, trạng thái trước/sau.

Không cho một người tự tạo, tự duyệt và tự phát hành cùng một nội dung nếu policy của doanh nghiệp yêu cầu separation of duties. Mặc định bật kiểm soát này cho nội dung `POLICY` và `IMPORTANT/URGENT`.

## 6.8. Feedback Management

- Danh sách ticket.
- Filter category/status/department/date.
- Assign người xử lý.
- Trả lời.
- Chuyển trạng thái.
- Đóng ticket.
- Thống kê số ticket và thời gian xử lý.
- Không hiển thị feedback của nhân viên cho người không có quyền.

## 6.9. User & Organization Administration

MVP cần có:

- Danh sách user.
- Active/Inactive.
- Role/scope assignment.
- Import nhân viên bằng CSV/XLSX theo template.
- Validate duplicate employee code.
- Preview lỗi trước import.
- Báo cáo kết quả import.
- Đồng bộ tổ chức theo source system.

Không thiết kế một HR Master Data Management đầy đủ nếu công ty đã có HRIS chính thức.

## 6.10. Audit Log

Ghi log tối thiểu cho:

- Login/logout và thay đổi bảo mật quan trọng.
- Tạo/sửa/xóa draft.
- Gửi duyệt, duyệt, từ chối, phát hành, lên lịch, thu hồi.
- Thay đổi audience.
- Upload/replace/delete tài liệu.
- Download tài liệu thuộc nhóm nhạy cảm nếu cần.
- Import/export employee data.
- Thay đổi user/role/permission/scope.
- Thay đổi cấu hình hệ thống.

Audit log phải append-only ở cấp ứng dụng; không có UI để sửa/xóa log. Có thể cấu hình retention theo chính sách công ty.

---

# 7. SITEMAP VÀ ROUTE ĐỀ XUẤT

## 7.1. Employee Portal

```text
/
├── /home
├── /announcements
│   ├── /announcements/[slug]
│   └── /announcements/my-acknowledgements
├── /updates
│   └── /updates/[contentId]/history
├── /knowledge
│   ├── /knowledge/categories/[slug]
│   └── /knowledge/[slug]
├── /policies
│   └── /policies/[slug]
├── /forms
│   └── /forms/[documentId]
├── /faq
│   └── /faq/[slug]
├── /notifications
├── /feedback
│   ├── /feedback/new
│   └── /feedback/[ticketId]
├── /applications
└── /account
```

## 7.2. Admin Portal

```text
/admin
├── /dashboard
├── /content
│   ├── /content/new
│   ├── /content/[id]
│   ├── /content/[id]/edit
│   ├── /content/[id]/versions
│   └── /content/[id]/compare
├── /announcements
│   ├── /announcements/new
│   ├── /announcements/[id]
│   └── /announcements/[id]/report
├── /documents
│   ├── /documents/new
│   └── /documents/[id]
├── /categories
├── /audiences
├── /approvals
├── /feedback
├── /users
├── /organization
├── /integrations
├── /audit-logs
└── /settings
```

Route names có thể điều chỉnh theo quy ước hiện tại của codebase, nhưng không được làm mất phân tách giữa Employee Portal và Admin Portal.

---

# 8. UI/UX DESIGN SYSTEM

## 8.1. Phong cách

- Modern enterprise, rõ ràng, thân thiện, ít rối.
- Ưu tiên readability và khả năng sử dụng hơn hiệu ứng trang trí.
- Không dùng quá nhiều gradient, glassmorphism, shadow hoặc animation.
- Layout có khoảng trắng hợp lý.
- Màu trạng thái dùng nhất quán.
- Desktop Admin dùng sidebar + topbar; mobile Employee dùng bottom navigation hoặc menu gọn.

## 8.2. Gợi ý màu sắc

Có thể khởi đầu với palette trung tính:

- Primary: navy/blue doanh nghiệp.
- Background: neutral/slate rất nhạt.
- Surface: white.
- Text: slate/dark neutral.
- Success: green.
- Warning: amber.
- Danger: red.
- Info: blue.

Màu phải định nghĩa bằng design tokens/CSS variables để đổi theo brand mà không sửa từng component.

## 8.3. Font

- Ưu tiên font hỗ trợ tiếng Việt tốt, dễ đọc trên điện thoại và Windows.
- Kiểm tra rendering tiếng Việt và tiếng Trung nếu bật đa ngôn ngữ.
- Có fallback fonts an toàn.
- Không tải font từ nguồn bên ngoài trong môi trường nội bộ nếu chính sách mạng không cho phép.

## 8.4. Responsive

- Employee Portal: mobile-first, hỗ trợ màn hình nhỏ 360px trở lên.
- Admin Portal: tối ưu desktop từ 1280px; tablet vẫn phải sử dụng được.
- Bảng dữ liệu mobile phải có responsive table/card pattern, không ép bảng rộng gây cuộn ngang khó dùng.
- Nút bấm đủ lớn, form dễ nhập bằng điện thoại.
- Upload tài liệu hỗ trợ camera/gallery khi trình duyệt cho phép.

## 8.5. Accessibility

- Semantic HTML.
- Keyboard navigation.
- Focus state rõ.
- Contrast đạt mức WCAG AA mục tiêu.
- Form label và error message đúng.
- Không chỉ dùng màu để thể hiện trạng thái.
- Hỗ trợ zoom trình duyệt.

## 8.6. UX quy trình nội dung

- Wizard hoặc chia bước cho form tạo thông báo dài.
- Autosave hoặc nhắc lưu draft.
- Preview trước khi gửi duyệt.
- Confirm dialog cho publish, withdraw, archive và thao tác ảnh hưởng nhiều người.
- Hiển thị số lượng người nhận dự kiến trước khi publish.
- Có cảnh báo nếu thông báo sắp hết hạn hoặc file bị thiếu.
- Nội dung published luôn hiển thị version và effective date.

## 8.7. Trạng thái giao diện

Mỗi trang dữ liệu phải có:

- Loading/skeleton.
- Empty state có hướng dẫn.
- Error state có retry.
- Access denied.
- Offline/connection lost nếu là PWA.
- Success feedback sau thao tác.
- Confirmation cho hành động không thể hoàn tác.

## 8.8. PWA

PWA là yêu cầu sẵn sàng triển khai, gồm:

- Web App Manifest.
- App icons phù hợp.
- Installability khi trình duyệt hỗ trợ.
- HTTPS trong production.
- Service worker theo hướng dẫn Next.js hiện hành.
- Push notification là tính năng tùy chọn, phải có permission và fallback in-app.

Không cache nội dung nhạy cảm hoặc file nội bộ trên thiết bị dùng chung nếu chưa có chiến lược logout/cache purge rõ ràng. Mặc định ưu tiên network-first cho dữ liệu cá nhân và nội dung có phân quyền.

---

# 9. KIẾN TRÚC KỸ THUẬT

## 9.1. Stack đề xuất

| Layer | Công nghệ |
|---|---|
| Frontend | Next.js App Router + React + TypeScript |
| UI | Tailwind CSS + component library phù hợp (ví dụ shadcn/ui) |
| Backend | Next.js Route Handlers/Server Actions + domain services |
| Database | PostgreSQL |
| ORM | Prisma ORM |
| Validation | Zod hoặc thư viện schema validation tương đương |
| Authentication | OIDC/SAML/AD SSO nếu công ty hỗ trợ; adapter cho phương thức khác |
| Authorization | RBAC + organizational scope permissions |
| File storage | S3-compatible private Object Storage hoặc storage nội bộ được phê duyệt |
| Background jobs | Queue worker (BullMQ/Redis hoặc công nghệ được hạ tầng phê duyệt) |
| Cache | Redis khi cần |
| Search MVP | PostgreSQL full-text/trigram/unaccent hoặc giải pháp được kiểm chứng với tiếng Việt |
| Monitoring | Structured logs, error tracking, metrics, health checks |
| Deployment | Docker/container hoặc hạ tầng nội bộ do IT phê duyệt |

Agent phải xác minh phiên bản ổn định và cách cấu hình mới nhất theo tài liệu chính thức của từng công nghệ tại thời điểm triển khai. Không được sao chép cấu hình cũ nếu phiên bản hiện tại đã thay đổi.

## 9.2. Kiến trúc tổng thể

Sử dụng **Modular Monolith**:

```text
Clients
  ├── Employee PWA
  └── Admin Web
        |
        v
Next.js Application
  ├── Authentication & Authorization
  ├── Employee/Organization Module
  ├── Content Module
  ├── Announcement Module
  ├── Document Module
  ├── Audience Module
  ├── Notification Module
  ├── Acknowledgement Module
  ├── FAQ/Feedback Module
  ├── Workflow Module
  ├── Integration Module
  └── Audit Module
        |
        ├── PostgreSQL
        ├── Private Object Storage
        ├── Queue/Worker
        └── Optional Redis Cache
        |
        v
External Systems (optional)
  ├── HRIS / Employee Master
  ├── AD / SSO / Identity Provider
  ├── Existing Attendance App (link first)
  └── Existing Meal App (link first)
```

## 9.3. Code organization

Ưu tiên cấu trúc theo domain/module. Ví dụ:

```text
src/
  app/
    (employee)/
    (admin)/admin/
    api/
  components/
    ui/
    layout/
    forms/
    data-table/
  modules/
    auth/
    users/
    organization/
    content/
    announcements/
    documents/
    audiences/
    notifications/
    acknowledgements/
    workflow/
    faq/
    feedback/
    integrations/
    audit/
  server/
    db/
    auth/
    authorization/
    storage/
    queue/
    logging/
  lib/
    validation/
    dates/
    i18n/
    utils/
  types/
prisma/ or configured Prisma contract location
  public/
  docs/
```

Đây là cấu trúc tham khảo; nếu repo đang có convention tốt thì giữ convention hiện tại.

## 9.4. Quy tắc Server/Client Components

- Mặc định dùng Server Components cho trang đọc dữ liệu.
- Chỉ dùng Client Components cho tương tác thực sự cần browser state.
- Không chuyển toàn bộ layout sang client component chỉ để dùng một hook nhỏ.
- Không truy cập database trực tiếp từ client.
- Data Access Layer phải nằm phía server và không bị bundle ra client.
- Không gọi Route Handler nội bộ từ Server Component nếu có thể gọi trực tiếp domain service/server data layer.

## 9.5. API style

- Dùng REST Route Handlers cho các API cần external integration hoặc client calls.
- Có thể dùng Server Actions cho form nội bộ, nhưng phải kiểm tra auth/permission trong mỗi action.
- Dùng DTO rõ ràng; không trả toàn bộ Prisma model ra client.
- API có version prefix nếu dự kiến tích hợp bên ngoài: `/api/v1/...`.
- Chuẩn hóa response/error format.
- Có pagination, filter, sort và validation phía server.
- Có idempotency cho publish, import và background job có thể retry.

## 9.6. Background jobs

Dùng queue cho:

- Resolve audience và tạo recipient snapshot.
- Tạo in-app notifications theo lô.
- Push/email dispatch nếu được bật.
- Import nhân viên/tổ chức.
- Generate report/export lớn.
- Kiểm tra nội dung sắp hết hiệu lực.
- Tự động archive/expire nội dung.

Yêu cầu:

- Retry có giới hạn và backoff.
- Dead-letter/failed jobs có thể quan sát và xử lý lại.
- Idempotent job handler.
- Không gửi trùng thông báo khi retry.
- Log correlation/job ID.
- Có monitoring queue backlog.

---

# 10. DATABASE DESIGN

Agent phải tạo Prisma schema/contract phù hợp với phiên bản ORM được chọn, migration và seed data giả lập.

Dưới đây là mô hình logic bắt buộc. Tên bảng/cột có thể điều chỉnh nhưng phải giữ được quan hệ và ý nghĩa nghiệp vụ.

## 10.1. User & Organization

### `User`

Các trường gợi ý:

- `id` UUID/CUID.
- `employeeCode` unique, nullable nếu user không phải nhân viên.
- `displayName`.
- `email` nullable.
- `phone` nullable, chỉ lưu khi có nhu cầu và căn cứ phù hợp.
- `authProvider`.
- `authSubject` unique theo provider.
- `status` ACTIVE/INACTIVE/LOCKED.
- `preferredLocale`.
- `lastLoginAt`.
- `createdAt`, `updatedAt`.

Không lưu password nếu dùng SSO/OIDC. Nếu doanh nghiệp bắt buộc local password, chỉ dùng giải pháp authentication chuyên dụng, hash chuẩn và policy được IT phê duyệt.

### `EmployeeProfile`

- `id`.
- `userId` unique.
- `employeeCode` unique.
- `fullName`.
- `factoryId` nullable.
- `divisionId` nullable.
- `departmentId` nullable.
- `sectionId` nullable.
- `lineId` nullable.
- `positionName` nullable.
- `employmentStatus`.
- `sourceSystem`.
- `sourceUpdatedAt`.
- `syncedAt`.

Chỉ lưu trường tối thiểu để xác định audience và hiển thị tên. Không sao chép dữ liệu nhạy cảm không cần thiết.

### Organization tables

- `Factory`
- `Division`
- `Department`
- `Section`
- `ProductionLine`

Các bảng cần có source ID, code, name, parent relationship, active flag, effective dates nếu cần.

### User access tables

- `Role`
- `Permission`
- `UserRole`
- `RolePermission`
- `UserScope` (scope type + scope ID hoặc mô hình relational tương đương)

Không dùng role name hard-code rải rác trong code. Centralize permission checks.

## 10.2. Content & Versioning

### `Content`

- `id`.
- `contentCode` unique.
- `slug` unique.
- `contentType`: POLICY, GUIDE, PROCEDURE, FAQ, PAGE, OTHER.
- `categoryId`.
- `ownerDepartmentId`.
- `status`.
- `currentPublishedVersionId` nullable.
- `createdById`.
- `createdAt`, `updatedAt`.
- `archivedAt` nullable.

### `ContentVersion`

- `id`.
- `contentId`.
- `versionNumber` integer.
- `versionLabel` string.
- `title`.
- `summary`.
- `bodyJson` structured content.
- `plainTextSearch` normalized text.
- `changeSummary`.
- `effectiveFrom`.
- `effectiveUntil` nullable.
- `locale`.
- `status`.
- `createdById`.
- `submittedAt` nullable.
- `approvedAt` nullable.
- `publishedAt` nullable.
- `publishedById` nullable.
- `createdAt`.

Constraints:

- Unique `(contentId, versionNumber)`.
- Published versions immutable at application layer and database permission layer where appropriate.
- Index `(contentId, status)`, `(status, effectiveFrom, effectiveUntil)`, category, owner department and locale.

### `ContentCategory`

- `id`, `code`, `name`, `description`, `parentId`, `sortOrder`, `isActive`.

### `ContentVersionAttachment`

- `id`, `contentVersionId`, `documentVersionId` or private file reference, display name, order.

## 10.3. Announcement

### `Announcement`

- `id`.
- `announcementCode` unique.
- `slug`.
- `categoryId`.
- `priority`: NORMAL, IMPORTANT, URGENT.
- `status`.
- `ownerDepartmentId`.
- `createdById`.
- `publishedById` nullable.
- `publishedAt` nullable.
- `displayFrom`.
- `displayUntil` nullable.
- `requiresAcknowledgement` boolean.
- `locale`.
- `createdAt`, `updatedAt`.

### `AnnouncementVersion`

Nếu announcement có khả năng chỉnh sửa trước phát hành hoặc cần giữ lịch sử thay đổi, lưu snapshot version riêng với:

- `announcementId`.
- `versionNumber`.
- `title`, `summary`, `bodyJson`, `plainTextSearch`.
- `changeSummary`.
- file/link references.
- `publishedAt`.

Không được thay đổi âm thầm nội dung announcement đã phát hành.

## 10.4. Audience & Recipient Snapshot

### `AudienceGroup`

- `id`, `name`, `description`, `createdById`, `isActive`.

### `AudienceRule`

- `audienceGroupId`.
- `scopeType`.
- `scopeId`.
- `include/exclude`.

Hoặc thiết kế rule JSON có schema validation; không lưu rule tùy ý không kiểm soát.

### `ContentTarget`

Liên kết content/version với target rules nếu nội dung được giới hạn theo nhóm.

### `AnnouncementTarget`

Liên kết announcement với target rules.

### `AnnouncementRecipient`

- `id`.
- `announcementId`.
- `userId`.
- `employeeCodeSnapshot`.
- `factoryCodeSnapshot` nullable.
- `divisionCodeSnapshot` nullable.
- `departmentCodeSnapshot` nullable.
- `sectionCodeSnapshot` nullable.
- `lineCodeSnapshot` nullable.
- `targetResolvedAt`.
- unique `(announcementId, userId)`.

Có thể dùng một recipient entity chung cho content distribution nếu thiết kế hợp lý. Không tạo hai nguồn sự thật trùng lặp.

## 10.5. Read & Acknowledgement

### `AnnouncementInteraction`

- `id`.
- `announcementId`.
- `userId`.
- `viewedAt` nullable.
- `acknowledgedAt` nullable.
- `acknowledgementVersion` nullable.
- `createdAt`, `updatedAt`.
- unique `(announcementId, userId)`.

Hoặc tách `AnnouncementView` và `AnnouncementAcknowledgement` nếu cần nhiều lần mở/ghi nhận sự kiện. MVP chỉ cần giữ first viewed/acknowledged time và audit event phù hợp.

## 10.6. Documents

### `Document`

- `id`.
- `documentCode` unique.
- `title`.
- `categoryId`.
- `ownerDepartmentId`.
- `status`.
- `createdAt`, `updatedAt`.

### `DocumentVersion`

- `id`.
- `documentId`.
- `versionNumber`.
- `versionLabel`.
- `storageKey` private.
- `originalFileName`.
- `mimeType`.
- `fileSize`.
- `checksum`.
- `effectiveFrom`.
- `effectiveUntil` nullable.
- `changeSummary`.
- `uploadedById`.
- `uploadedAt`.
- `status`.

Không lưu file bytes trong PostgreSQL trừ trường hợp có quyết định đặc biệt. Không expose storage key trực tiếp.

## 10.7. Workflow

- `WorkflowDefinition`
- `WorkflowStepDefinition`
- `WorkflowInstance`
- `WorkflowAction`

Workflow instance phải gắn với đúng content/document/announcement version được duyệt. Lưu actor, action, comment, timestamp, from state, to state.

## 10.8. Notification

### `Notification`

- `id`.
- `userId`.
- `type`.
- `title`.
- `body` ngắn, không chứa thông tin nhạy cảm không cần thiết.
- `targetType`.
- `targetId`.
- `readAt`.
- `createdAt`.
- `expiresAt` nullable.

Index `(userId, readAt, createdAt)`.

### `NotificationDelivery`

- `id`.
- `notificationId`.
- `channel`: IN_APP, WEB_PUSH, EMAIL.
- `status`: QUEUED, SENT, FAILED, SKIPPED.
- `providerMessageId` nullable.
- `attemptCount`.
- `lastError` sanitized.
- `sentAt`.

Không bật email/push mặc định nếu chưa được cấu hình/duyệt.

## 10.9. FAQ & Feedback

- `FaqCategory`
- `FaqArticle`
- `FeedbackTicket`
- `FeedbackReply`
- `FeedbackAttachment`

Ticket cần có category, subject, body, status, assignedTo, createdBy, timestamps.

## 10.10. Integration & Audit

- `ExternalApplication`: cấu hình link đến hệ thống chấm công/báo cơm.
- `IntegrationSyncLog`: log import/sync HRIS và organization.
- `AuditLog`: actor, action, entity type/id, before/after JSON đã loại bỏ dữ liệu nhạy cảm, IP/device metadata theo policy, timestamp, correlation ID.

## 10.11. Database indexes & constraints

Bắt buộc xác định index cho:

- Employee code.
- User login subject.
- Organization hierarchy code/parent.
- Content slug/status/category/effective dates.
- Announcement status/publishedAt/displayFrom/displayUntil.
- Recipient `(announcementId, userId)` và các bộ lọc báo cáo.
- Notification `(userId, readAt, createdAt)`.
- Document code/status.
- Workflow entity/status.
- Audit timestamp/actor/entity.

Sử dụng foreign key, unique constraints, check constraints phù hợp. Không chỉ dựa vào validation frontend.

---

# 11. API SPECIFICATION SƠ BỘ

Tất cả endpoint phải được bảo vệ auth + permission + scope, validate request và trả DTO tối thiểu.

## 11.1. Common response

Success:

```json
{
  "data": {},
  "meta": {
    "requestId": "..."
  }
}
```

Error:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Thông tin không hợp lệ.",
    "details": [],
    "requestId": "..."
  }
}
```

Không trả stack trace, SQL error hoặc secret cho client.

## 11.2. Employee API

```text
GET    /api/v1/me
GET    /api/v1/home
GET    /api/v1/announcements
GET    /api/v1/announcements/:id
POST   /api/v1/announcements/:id/view
POST   /api/v1/announcements/:id/acknowledge
GET    /api/v1/notifications
POST   /api/v1/notifications/:id/read
POST   /api/v1/notifications/read-all
GET    /api/v1/knowledge
GET    /api/v1/knowledge/:slug
GET    /api/v1/knowledge/:id/versions
GET    /api/v1/documents
GET    /api/v1/documents/:id
POST   /api/v1/documents/:id/download-url
GET    /api/v1/faqs
GET    /api/v1/faqs/:slug
POST   /api/v1/feedback
GET    /api/v1/feedback/my
GET    /api/v1/feedback/:id
POST   /api/v1/feedback/:id/replies
GET    /api/v1/external-applications
```

## 11.3. Admin Content API

```text
GET    /api/v1/admin/content
POST   /api/v1/admin/content
GET    /api/v1/admin/content/:id
PATCH  /api/v1/admin/content/:id
POST   /api/v1/admin/content/:id/submit-review
POST   /api/v1/admin/content/:id/request-changes
POST   /api/v1/admin/content/:id/approve
POST   /api/v1/admin/content/:id/reject
POST   /api/v1/admin/content/:id/publish
POST   /api/v1/admin/content/:id/schedule
POST   /api/v1/admin/content/:id/withdraw
GET    /api/v1/admin/content/:id/versions
GET    /api/v1/admin/content/:id/compare?from=x&to=y
```

## 11.4. Admin Announcement API

```text
GET    /api/v1/admin/announcements
POST   /api/v1/admin/announcements
GET    /api/v1/admin/announcements/:id
PATCH  /api/v1/admin/announcements/:id
POST   /api/v1/admin/announcements/:id/preview-audience
POST   /api/v1/admin/announcements/:id/submit-review
POST   /api/v1/admin/announcements/:id/approve
POST   /api/v1/admin/announcements/:id/publish
POST   /api/v1/admin/announcements/:id/schedule
POST   /api/v1/admin/announcements/:id/cancel
GET    /api/v1/admin/announcements/:id/report
GET    /api/v1/admin/announcements/:id/recipients
```

## 11.5. Document API

```text
GET    /api/v1/admin/documents
POST   /api/v1/admin/documents
POST   /api/v1/admin/documents/:id/versions
PATCH  /api/v1/admin/documents/:id
POST   /api/v1/admin/documents/:id/submit-review
POST   /api/v1/admin/documents/:id/publish
POST   /api/v1/admin/documents/:id/withdraw
POST   /api/v1/admin/files/presign-upload
POST   /api/v1/admin/files/complete-upload
```

Upload flow phải có validation và private storage. Không cho client tự chọn storage key tùy ý.

## 11.6. Organization/User API

```text
GET    /api/v1/admin/users
GET    /api/v1/admin/users/:id
POST   /api/v1/admin/users/import/preview
POST   /api/v1/admin/users/import/commit
GET    /api/v1/admin/organization
POST   /api/v1/admin/organization/sync
GET    /api/v1/admin/roles
POST   /api/v1/admin/users/:id/roles
POST   /api/v1/admin/users/:id/scopes
```

## 11.7. API requirements

- Validate bằng schema phía server.
- Kiểm tra quyền và scope trong service layer.
- Pagination mặc định 20–50 items; giới hạn max page size.
- Sort/filter whitelist; không nhận tên cột Prisma tùy ý.
- Rate limit login, feedback submit, upload và export.
- Dùng transaction khi publish hoặc tạo recipient snapshot/notification liên quan.
- Có idempotency key hoặc deduplication cho publish/import jobs.
- Không trả internal storage paths hoặc thông tin người nhận ngoài phạm vi.
- Có OpenAPI/Swagger hoặc API documentation tương đương nếu API được tích hợp bên ngoài.

---

# 12. TÌM KIẾM VÀ ĐA NGÔN NGỮ

## 12.1. Search

MVP cần tìm kiếm:

- Title.
- Summary.
- Nội dung plain text.
- Document code.
- Category.
- FAQ title/body.

Yêu cầu:

- Search phía server.
- Pagination.
- Filter theo loại, category, department, ngày hiệu lực và trạng thái.
- Ưu tiên kết quả đang có hiệu lực.
- Có thể tìm nội dung cũ theo quyền và thể hiện nhãn cũ/hết hiệu lực.
- Xử lý tiếng Việt có dấu và không dấu ở mức phù hợp.
- Kiểm tra chất lượng search với dữ liệu tiếng Việt thực tế; không giả định PostgreSQL default full-text search tự xử lý tốt mọi trường hợp tiếng Việt.

Giai đoạn đầu có thể dùng PostgreSQL trigram/unaccent/normalized search fields; chỉ đưa Elasticsearch/OpenSearch hoặc external search service vào khi có yêu cầu và hạ tầng cho phép.

## 12.2. Internationalization

- Mặc định `vi-VN`.
- Chuẩn bị `en-US` và ngôn ngữ tiếng Trung theo nhu cầu doanh nghiệp.
- UI labels dùng translation keys, không hard-code trong component.
- Content có thể được nhập nhiều locale.
- Lưu `locale` cho từng content version/document/FAQ/announcement.
- Không tự dịch nội dung chính sách pháp lý hoặc quy định HR bằng AI rồi tự phát hành.
- Nếu thiếu bản dịch, hiển thị ngôn ngữ gốc và ghi rõ; không âm thầm hiển thị bản dịch không được duyệt.

---

# 13. FILE STORAGE & CONTENT SECURITY

## 13.1. Upload policy

- Chỉ cho phép loại file trong allowlist do admin cấu hình.
- Mặc định có thể cho PDF, DOCX, XLSX, PNG, JPG/JPEG.
- Chặn executable, script, macro-enabled Office file nếu chưa được IT cho phép.
- Giới hạn dung lượng theo cấu hình.
- Validate MIME type, extension và magic bytes khi có thể.
- Sinh storage key phía server.
- Tính checksum.
- Quét malware nếu hạ tầng có scanner.
- Lưu file ở private bucket/private storage.
- File nhạy cảm phải có signed URL ngắn hạn hoặc proxy download có auth.
- Ghi audit log cho upload, replace, withdraw và download theo policy.

## 13.2. Content sanitization

- Rich text không được render HTML chưa sanitize.
- Chặn script, event handler và URL scheme nguy hiểm.
- Không cho phép iframe/embed mặc định.
- External link nên có `rel="noopener noreferrer"` khi mở tab mới.
- Không hiển thị nội dung file hoặc preview ngoài quyền truy cập.

## 13.3. Data privacy

- Thu thập đúng dữ liệu tối thiểu.
- Không yêu cầu nhân viên tải hồ sơ y tế lên cổng thông tin chung nếu nghiệp vụ không cần.
- Không dùng ảnh CCCD, số tài khoản, thông tin bệnh án làm dữ liệu demo.
- Xác định retention policy cho user, feedback, logs, attachments và recipient history cùng bộ phận phụ trách dữ liệu.
- Có quy trình export/xóa/ẩn danh khi được phê duyệt.
- Không log access token, OTP, password, signed URL hoặc nội dung nhạy cảm.
- Có quy trình xử lý sự cố và revoke session.

---

# 14. NOTIFICATION & DELIVERY DESIGN

## 14.1. Kênh trong MVP

Bắt buộc:

- In-app notification.

Có thể bật ở phase sau:

- Web Push.
- Email.
- SMS hoặc kênh khác do công ty phê duyệt.

## 14.2. Notification event

Các event chính:

- Có thông báo mới gửi đến user.
- Nội dung chính sách mới có hiệu lực.
- Nội dung liên quan đã được thay thế.
- Có yêu cầu xác nhận chưa hoàn thành.
- Nội dung sắp hết hiệu lực (chỉ gửi cho người quản trị/owner nếu phù hợp).
- Feedback có phản hồi mới.

## 14.3. Anti-spam & batching

- Không tạo nhiều notification trùng trong một đợt publish.
- Có batching cho thông báo ít quan trọng.
- Có priority và notification preference nếu doanh nghiệp cho phép.
- Không gửi mọi thay đổi nhỏ thành push notification.
- Có thể gộp nhiều cập nhật trong một digest.

## 14.4. Scheduling

- Scheduled publish phải chạy bằng worker/cron đáng tin cậy.
- Mọi job cần retry/idempotency.
- Lưu timezone; mặc định timezone doanh nghiệp phải được cấu hình, không hard-code vào mọi date operation.
- Xử lý chính xác thời gian hiệu lực và hết hạn.

---

# 15. NON-FUNCTIONAL REQUIREMENTS

Các giá trị dưới đây là mục tiêu thiết kế/kiểm thử ban đầu, cần benchmark trên môi trường thực tế.

## 15.1. Performance

- Hỗ trợ 7.000+ nhân viên và mở rộng ít nhất đến 20.000 user về mặt thiết kế.
- Target load test ban đầu: 1.000 concurrent sessions; kiểm chứng lại dựa trên peak thực tế.
- Các trang list/detail thông thường có mục tiêu P95 dưới 500ms trên hạ tầng đã cấu hình, không tính thời gian mạng của người dùng.
- Search và báo cáo lớn dùng pagination/background job.
- Không chạy report toàn công ty đồng bộ trong request web.
- Tạo recipient snapshot và notification theo batch.
- Có index dựa trên query thực tế, không index tràn lan.

## 15.2. Availability & Recovery

- Mục tiêu uptime khởi điểm: 99.9% nếu hạ tầng doanh nghiệp đáp ứng.
- Có health check cho app, database và worker.
- Có backup định kỳ và kiểm thử restore.
- Xác định RPO/RTO với IT trước production.
- Có maintenance page và thông báo khi hệ thống bảo trì.

## 15.3. Reliability

- Publish phải transaction-safe.
- Job retry không tạo recipient/notification trùng.
- Nếu notification provider lỗi, nội dung đã publish vẫn phải tồn tại và có thể xem trong portal.
- Không mất lịch sử version khi lỗi một bước publish.
- Có khả năng replay hoặc retry job lỗi an toàn.

## 15.4. Compatibility

- Chrome/Edge phiên bản được IT hỗ trợ.
- Safari/Chrome mobile phổ biến.
- Windows desktop.
- Android/iOS browser.
- Kiểm tra mạng nội bộ và proxy/firewall môi trường nhà máy.

## 15.5. Observability

- Structured logging.
- Request ID/correlation ID.
- Error monitoring.
- Metrics cho request latency, error rate, DB pool, queue backlog, failed jobs, notification delivery.
- Không ghi log dữ liệu cá nhân nhạy cảm.

---

# 16. TESTING & QA STRATEGY

Agent phải tạo test strategy và thực hiện test, không chỉ tạo UI.

## 16.1. Unit tests

- Content lifecycle state transitions.
- Version number generation.
- Effective date validation.
- Audience rule resolution.
- Permission evaluation.
- Read vs acknowledgement logic.
- Notification deduplication.
- Document status.
- Search normalization.

## 16.2. Integration tests

- Database create/update/transaction.
- Submit/approve/publish content.
- Publish announcement và tạo recipient snapshot.
- User thuộc audience nhận đúng nội dung.
- User ngoài audience không truy cập được detail.
- File upload/download authorization.
- Import user/org và xử lý duplicate.
- Notification retry không gửi trùng.
- Audit log được tạo khi thao tác quan trọng.

## 16.3. E2E tests

### Employee journeys

1. Login.
2. Xem trang chủ.
3. Mở thông báo mới.
4. Đánh dấu đã xem.
5. Xác nhận đã đọc thông báo bắt buộc.
6. Tìm hướng dẫn nghỉ bệnh.
7. Xem nội dung hiện tại và version cũ.
8. Download biểu mẫu đang hiệu lực.
9. Mở link ứng dụng chấm công/báo cơm.
10. Gửi feedback và xem phản hồi.

### Admin journeys

1. Login admin.
2. Tạo policy draft.
3. Gửi duyệt.
4. Approver yêu cầu chỉnh sửa.
5. Contributor sửa và gửi duyệt lại.
6. Approver approve.
7. Publisher lên lịch/phát hành.
8. Kiểm tra recipient count.
9. Xem report read/ack.
10. Tạo version mới và compare với version cũ.
11. Upload document version mới.
12. Kiểm tra audit log.

## 16.4. Authorization tests – BẮT BUỘC

- Employee A không xem được feedback của Employee B.
- Employee không xem được Admin API.
- Contributor department A không sửa nội dung department B.
- Approver không duyệt nội dung ngoài scope.
- Publisher không phát hành nội dung chưa được approve.
- User không có trong audience không xem được announcement private bằng cách đoán URL/ID.
- Người không có download permission không tải được file bằng URL trực tiếp.
- User không thể thay `userId` trong request để xác nhận thay người khác.
- System admin không mặc nhiên đọc private attachment nếu thiếu permission.

## 16.5. Performance tests

Bài kiểm thử tối thiểu:

- 1.000 concurrent sessions theo workload thực tế.
- 7.000 recipient cho một announcement.
- 7.000 recipient acknowledgement report.
- 1.000 người mở trang chủ cùng lúc.
- Import/update 10.000 employee records giả lập.
- Search trên dữ liệu nội dung và thông báo giả lập.
- Worker backlog, retry và recovery.

Không chỉ chạy benchmark request đơn giản; phải kiểm tra query count, DB connection pool, queue và memory.

## 16.6. Security checks

- OWASP Top 10 review.
- CSRF/XSS/IDOR checks.
- File upload validation.
- Authorization bypass.
- Session expiration/revocation.
- Rate limiting.
- Secret handling.
- Dependency vulnerability scan.
- Security headers/CSP theo khả năng framework/hạ tầng.

## 16.7. UAT

Cần đại diện tối thiểu từ:

- HR.
- Một bộ phận sản xuất.
- Một người lao động không sử dụng máy tính thường xuyên.
- IT.
- Bộ phận có trách nhiệm duyệt nội dung.

UAT phải kiểm tra nội dung thực tế, audience, bản dịch, biểu mẫu và quy trình duyệt.

---

# 17. IMPLEMENTATION ROADMAP

Agent triển khai theo các phase sau. Không bỏ qua migration, tests hoặc docs.

## Phase 0 – Repository Audit & Product Foundation

Deliverables:

- Repository audit.
- `docs/IMPLEMENTATION_PLAN.md`.
- `docs/OPEN_QUESTIONS.md`.
- App shell/layout.
- Environment validation.
- Database connection.
- Error handling/logging baseline.
- CI commands: lint, typecheck, test, build.

Acceptance:

- Project chạy local.
- Production build thành công.
- Không phá cấu trúc hiện có.

## Phase 1 – Authentication, Users & Organization

Deliverables:

- Authentication adapter.
- Session handling.
- User/EmployeeProfile.
- Organization hierarchy.
- Role/permission/scope service.
- Seed data giả lập.
- Admin user management tối thiểu.
- CSV import preview/commit.

Acceptance:

- Login/logout hoạt động.
- Protected routes hoạt động.
- Permission tests pass.
- User không có quyền không truy cập được route/API.

## Phase 2 – Employee Portal Shell & Search Foundation

Deliverables:

- Responsive Employee Portal.
- Home page.
- Search component.
- Notification badge.
- Empty/loading/error states.
- Existing application links.

Acceptance:

- Mobile 360px sử dụng được.
- Không có dữ liệu hard-coded trong production path.
- Shortcut app chấm công/báo cơm lấy từ cấu hình.

## Phase 3 – Knowledge Base & Content Versioning

Deliverables:

- Content categories.
- Content CRUD draft.
- Rich text/structured editor.
- Content version model.
- Effective date.
- Workflow draft/review/approve/publish.
- Version history.
- Version compare.
- Employee knowledge pages.

Acceptance:

- Publish tạo immutable version.
- Version cũ không bị ghi đè.
- Employee xem đúng version hiện hành.
- Unauthorized user không xem nội dung private.
- Version compare hoạt động.

## Phase 4 – Document & Form Center

Deliverables:

- Private file storage adapter.
- Upload validation.
- Document CRUD.
- Document version.
- Effective/expiry date.
- Signed download URL.
- Employee document library.

Acceptance:

- File không public.
- Expired document được đánh dấu.
- File version cũ vẫn truy vết được.
- Download permission được kiểm tra ở server.

## Phase 5 – Announcement & Audience Distribution

Deliverables:

- Announcement CRUD.
- Category/priority.
- Audience rule builder.
- Recipient preview.
- Recipient snapshot.
- Scheduling/publishing worker.
- Announcement list/detail.

Acceptance:

- Gửi đúng nhóm người nhận.
- Không gửi trùng khi retry.
- Người ngoài audience không xem được nội dung.
- Published content có audit log.

## Phase 6 – Notification & Read/Acknowledgement

Deliverables:

- In-app notification.
- Read tracking.
- Acknowledgement tracking.
- Unread count.
- Reports theo tổ chức snapshot.
- Export có permission.

Acceptance:

- Viewed khác acknowledged.
- User không thể acknowledge thay người khác.
- Report đối chiếu chính xác với recipient snapshot.

## Phase 7 – FAQ, Feedback & Admin Dashboard

Deliverables:

- FAQ management.
- Feedback create/reply/status.
- Admin dashboard.
- Content expiry reminders.
- Audit log viewer.

Acceptance:

- Ticket chỉ người có quyền mới xem được.
- Dashboard chỉ tính dữ liệu trong scope.
- FAQ có liên kết đến policy/document chính thức.

## Phase 8 – PWA, Hardening & Pilot

Deliverables:

- Manifest/icons.
- Service worker theo cấu hình an toàn.
- Optional push setup (chỉ khi provider/keys đã được cấp).
- Performance tests.
- Security review.
- Backup/restore test.
- UAT scripts.
- Pilot release checklist.

Acceptance:

- Production build pass.
- E2E/security tests pass.
- Không có blocker mức critical/high chưa xử lý.
- IT/HR sign-off trước khi pilot.

---

# 18. ENVIRONMENT & CONFIGURATION

Tạo `.env.example` có mô tả từng biến. Không commit secret thật.

Các biến dự kiến (điều chỉnh theo stack thực tế):

```env
NODE_ENV=development
NEXT_PUBLIC_APP_NAME="Factory Employee Information Hub"
NEXT_PUBLIC_APP_URL=http://localhost:3000
APP_TIMEZONE=Asia/Ho_Chi_Minh
DEFAULT_LOCALE=vi-VN

DATABASE_URL=

AUTH_PROVIDER=mock
AUTH_ISSUER_URL=
AUTH_CLIENT_ID=
AUTH_CLIENT_SECRET=
AUTH_CALLBACK_URL=

OBJECT_STORAGE_ENDPOINT=
OBJECT_STORAGE_REGION=
OBJECT_STORAGE_BUCKET=
OBJECT_STORAGE_ACCESS_KEY=
OBJECT_STORAGE_SECRET_KEY=
OBJECT_STORAGE_FORCE_PATH_STYLE=false

REDIS_URL=
QUEUE_PREFIX=employee-hub

WEB_PUSH_PUBLIC_KEY=
WEB_PUSH_PRIVATE_KEY=
WEB_PUSH_SUBJECT=

EMAIL_PROVIDER=
EMAIL_FROM=

HRIS_API_BASE_URL=
HRIS_API_CLIENT_ID=
HRIS_API_CLIENT_SECRET=

ATTENDANCE_APP_URL=
MEAL_APP_URL=
```

Quy tắc:

- `AUTH_PROVIDER=mock` chỉ dùng local/test.
- Production phải dùng IdP/SSO hoặc phương thức đã được IT phê duyệt.
- Không yêu cầu credentials thật để khởi chạy demo local.
- Nếu integration credentials chưa có, dùng mock adapter và ghi rõ tính năng chưa kết nối.
- Validate environment khi app khởi động; báo lỗi thiếu cấu hình theo cách an toàn.
- Không để secret có prefix `NEXT_PUBLIC_`.

---

# 19. SEED DATA & DEMO SCENARIOS

Tạo seed data hoàn toàn giả lập:

- 2 nhà máy.
- 3 divisions.
- 6 departments.
- Một số sections/lines.
- 30–50 nhân viên giả lập.
- Các user role mẫu: Employee, Contributor, Editor, Approver, Publisher, HR Admin, System Admin.
- Categories: HR, C&B, Admin, Production, EHS, IT, Company News.
- 5 knowledge articles.
- 5 announcements có trạng thái khác nhau.
- 5 documents với 2–3 version.
- Một announcement yêu cầu acknowledgement.
- FAQ mẫu.
- Feedback ticket mẫu.

Seed phải có thể reset và không dùng employee code/email trùng với người thật trong doanh nghiệp.

Demo scenario cần chứng minh:

1. Nhân viên thấy thông báo theo bộ phận.
2. Nhân viên không thấy thông báo của bộ phận khác.
3. Trợ lý HR cập nhật hướng dẫn nghỉ bệnh từ version 1 lên version 2.
4. Nhân viên xem được thay đổi giữa hai version.
5. HR phát hành thông báo về biểu mẫu mới và link đến document version hiện tại.
6. HR xem được tỷ lệ đã đọc và đã xác nhận.
7. Nhân viên tải biểu mẫu hiện hành; tài liệu cũ có nhãn hết hiệu lực.
8. HR nhận và trả lời feedback.

---

# 20. REPORTING REQUIREMENTS

## 20.1. Announcement performance

- Total recipients.
- In-app notification created.
- Viewed count/rate.
- Acknowledged count/rate.
- Unviewed count.
- Unacknowledged count.
- Breakdown by factory/division/department/section.
- Time distribution (khi nào nhân viên mở thông báo).

## 20.2. Content governance

- Content count by category/status.
- Content pending review.
- Content pending publish.
- Content expiring soon.
- Content without owner.
- Content with outdated linked document.
- Version update history.

## 20.3. Feedback

- Open ticket count.
- Ticket by category.
- Ticket age.
- Average resolution time.
- Ticket by responsible department.

Report phải dùng đúng scope và snapshot dữ liệu tại thời điểm phù hợp.

---

# 21. ACCEPTANCE CRITERIA – DEFINITION OF DONE

Một tính năng chỉ được coi là hoàn thành khi:

1. Có UI hoàn chỉnh trên desktop/mobile theo đúng user role.
2. Có server-side validation.
3. Có authorization check ở server.
4. Có loading/empty/error/success states.
5. Có audit log nếu là hành động quan trọng.
6. Có unit/integration/E2E test phù hợp.
7. Có pagination/filter nếu là danh sách.
8. Có accessibility cơ bản.
9. Không có dữ liệu giả hard-code trong luồng production.
10. Có tài liệu cập nhật.
11. Lint pass.
12. Typecheck pass.
13. Test pass.
14. Production build pass.

## 21.1. MVP Acceptance Checklist

### Content

- [ ] Contributor tạo draft.
- [ ] Editor chỉnh sửa và gửi duyệt.
- [ ] Approver approve/reject/request changes.
- [ ] Publisher publish/schedule.
- [ ] Mỗi lần publish tạo version bất biến.
- [ ] User xem version hiện hành.
- [ ] User tra cứu version cũ.
- [ ] User xem nội dung diff.

### Announcement

- [ ] Tạo announcement.
- [ ] Chọn priority/category.
- [ ] Chọn target audience.
- [ ] Preview recipient count.
- [ ] Publish tạo recipient snapshot.
- [ ] Notification không bị duplicate.
- [ ] Nhân viên xem thông báo đúng scope.

### Read/Acknowledgement

- [ ] Ghi viewed.
- [ ] Ghi acknowledged riêng.
- [ ] Báo cáo chính xác.
- [ ] Employee không thể thao tác thay người khác.

### Document

- [ ] Upload an toàn.
- [ ] File lưu private.
- [ ] Version file.
- [ ] Ngày hiệu lực/hết hạn.
- [ ] Download authorization.

### Admin & Security

- [ ] RBAC + scope hoạt động.
- [ ] Audit log.
- [ ] Import employee preview/commit.
- [ ] External application links cấu hình được.
- [ ] Không có secret trong client bundle.
- [ ] Không có IDOR ở các resource chính.

---

# 22. DELIVERABLES AGENT PHẢI BÀN GIAO

Agent phải bàn giao:

1. Source code đầy đủ.
2. Database schema/contract và migration.
3. Seed script.
4. `.env.example`.
5. `README.md` hướng dẫn cài đặt và chạy local.
6. `docs/IMPLEMENTATION_PLAN.md`.
7. `docs/OPEN_QUESTIONS.md`.
8. `docs/ARCHITECTURE.md`.
9. `docs/DATABASE.md` hoặc ERD.
10. `docs/API.md` hoặc OpenAPI spec.
11. `docs/ROLE_PERMISSION_MATRIX.md`.
12. `docs/TEST_PLAN.md`.
13. `docs/DEPLOYMENT.md`.
14. Test suite.
15. Báo cáo kết quả lint/typecheck/test/build.
16. Danh sách tích hợp chưa có credentials hoặc chưa thể kiểm chứng.

---

# 23. OPEN QUESTIONS CẦN DOANH NGHIỆP XÁC NHẬN

Agent không được tự bịa câu trả lời. Tạo danh sách và dùng cấu hình linh hoạt cho các mục sau:

1. Tên chính thức của ứng dụng và logo/brand guideline.
2. Một hay nhiều nhà máy; tên và mã tổ chức chuẩn.
3. Hệ thống HRIS nào đang là nguồn dữ liệu nhân viên chính thức?
4. Có API đồng bộ nhân viên/cơ cấu tổ chức không? Nếu không, import Excel/CSV theo lịch hay thủ công?
5. Toàn bộ nhân viên có tài khoản AD/SSO không?
6. Công nhân không có email công ty đăng nhập bằng phương thức nào?
7. Những bộ phận nào được phép tự đăng thông báo?
8. Thông báo nào cần duyệt một cấp, nhiều cấp hoặc quy trình khẩn cấp?
9. Ai có quyền phát hành thông báo toàn công ty?
10. Cấu trúc đối tượng nhận chính xác: Factory/Division/Department/Section/Line có đúng không?
11. Ngôn ngữ bắt buộc: tiếng Việt, tiếng Anh, tiếng Trung giản thể/phồn thể?
12. Có cần đọc/xác nhận thông báo bắt buộc theo từng nhân viên không?
13. Thời gian giữ thông báo và tài liệu cũ là bao lâu?
14. Có yêu cầu lưu trữ/audit theo quy định riêng của công ty không?
15. File lưu tại server nội bộ hay Object Storage nào?
16. Có hệ thống email/push được phép sử dụng không?
17. URL của ứng dụng chấm công hiện tại và ứng dụng báo cơm hiện tại?
18. Có yêu cầu chạy trong mạng LAN/VPN hay truy cập Internet?
19. IT yêu cầu hạ tầng on-premise, private cloud hay public cloud?
20. Ai là chủ sở hữu nội dung chính sách và người phê duyệt cuối cùng?

---

# 24. PROMPT THỰC THI CHO AI CODING AGENT

Dùng nội dung sau làm chỉ thị triển khai cùng tài liệu này:

```text
Bạn là Principal Software Architect, Senior Next.js Engineer, Database Engineer,
UI/UX Engineer và QA Lead. Hãy triển khai Factory Employee Information Hub
theo toàn bộ yêu cầu trong FACTORY_EMPLOYEE_INFORMATION_HUB_AGENT_SPEC.md.

MỤC TIÊU SẢN PHẨM:
Đây là cổng thông tin chính thức cho người lao động của doanh nghiệp sản xuất
trên 7.000 nhân viên. Trợ lý HR và các bộ phận liên quan dùng ứng dụng để cập nhật
thông báo, chính sách, quy định, hướng dẫn, biểu mẫu và tài liệu. Người lao động
sử dụng ứng dụng để đọc thông tin mới, tra cứu thông tin cũ/mới, xem lịch sử thay đổi,
tải biểu mẫu và xác nhận đã đọc khi được yêu cầu.

RÀNG BUỘC KHÔNG ĐƯỢC VI PHẠM:
- Công ty đã có ứng dụng chấm công và ứng dụng báo cơm.
- KHÔNG xây dựng lại chấm công, báo cơm, tính công, tính lương hoặc quản lý suất ăn.
- Chỉ tạo shortcut/integration-ready links đến hai ứng dụng hiện tại.
- Sản phẩm lấy Versioned Knowledge Base làm trung tâm và kết hợp Announcement Center.
- Published version phải bất biến; chỉnh sửa phải tạo version mới.
- Phải tách VIEWED và ACKNOWLEDGED.
- Phải có phân quyền RBAC kết hợp organizational scope.
- Phải kiểm tra quyền ở server cho mọi query/action/API/file.
- Không dùng dữ liệu nhân viên thật để seed/demo.

CÁCH LÀM VIỆC:
1. Đọc toàn bộ tài liệu đặc tả.
2. Audit repository trước khi thay đổi.
3. Viết docs/IMPLEMENTATION_PLAN.md và docs/OPEN_QUESTIONS.md.
4. Xác định các quyết định còn thiếu; không tự bịa. Dùng adapter/configuration/mock có kiểm soát.
5. Triển khai theo roadmap từng phase.
6. Sau mỗi phase chạy lint, typecheck, unit/integration tests và build phù hợp.
7. Viết test authorization cho các trường hợp IDOR/cross-department access.
8. Cập nhật README, API, architecture, database và test docs.

YÊU CẦU CHẤT LƯỢNG:
- Code production-oriented, type-safe, modular, dễ maintain.
- Không tạo UI giả hoặc button không có chức năng.
- Không hard-code dữ liệu production.
- Có loading/empty/error/success states.
- Mobile-first cho Employee Portal; desktop-friendly cho Admin Portal.
- Pagination/filter phía server cho danh sách lớn.
- Background jobs cho audience resolution, notification fan-out, schedule và export lớn.
- Private file storage, signed URLs, file validation và content sanitization.
- Audit các thao tác quan trọng.
- Dùng transaction/idempotency ở các quy trình publish/import.
- Kiểm tra tài liệu chính thức hiện hành của Next.js, Prisma và thư viện liên quan trước khi chọn API/configuration.

BẮT ĐẦU BẰNG VIỆC AUDIT REPOSITORY VÀ ĐƯA RA KẾ HOẠCH. Sau đó triển khai
Phase 0 và Phase 1, kiểm thử, báo cáo kết quả rồi tiếp tục từng phase. Không bỏ qua
các ràng buộc phạm vi đã nêu.
```

---

# 25. TÀI LIỆU KỸ THUẬT THAM KHẢO

Agent phải kiểm tra tài liệu chính thức mới nhất, không dựa vào snippet cũ hoặc blog không rõ phiên bản.

- Next.js App Router: https://nextjs.org/docs/app
- Next.js Authentication guide: https://nextjs.org/docs/app/guides/authentication
- Next.js Production checklist: https://nextjs.org/docs/app/guides/production-checklist
- Next.js PWA guide: https://nextjs.org/docs/app/guides/progressive-web-apps
- Prisma ORM: https://www.prisma.io/docs/orm
- Prisma PostgreSQL quickstart: https://www.prisma.io/docs/prisma-orm/quickstart/postgresql
- Prisma transactions: https://www.prisma.io/docs/orm/prisma-client/queries/transactions
- OWASP Top 10: https://owasp.org/www-project-top-ten/
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/

**Lưu ý phiên bản:** Prisma ORM và Next.js có thể thay đổi cách khởi tạo, schema/contract, migrations, caching và route handling giữa các major version. Agent phải xác minh phiên bản đang cài và dùng đúng tài liệu cho phiên bản đó. Không nâng major version của dự án hiện hữu nếu chưa đánh giá tương thích và được chấp thuận.

---

# 26. QUYẾT ĐỊNH SẢN PHẨM ĐÃ CHỐT

Các nội dung sau được xem là quyết định nền tảng cho phiên bản đặc tả này:

1. Sản phẩm phục vụ trợ lý HR và người lao động tại doanh nghiệp sản xuất trên 7.000 nhân sự.
2. Mục tiêu chính là cập nhật, phát hành và tra cứu thông tin cũ/mới.
3. Mô hình chính là **Knowledge Base + Version Management**, kết hợp **Announcement Center**.
4. Công ty đã có ứng dụng chấm công và báo cơm; dự án mới không xây dựng lại hai nghiệp vụ này.
5. Người lao động cần xem thông báo, chính sách, hướng dẫn, biểu mẫu và lịch sử thay đổi.
6. Trợ lý HR và bộ phận liên quan có thể cập nhật nội dung theo phạm vi quyền.
7. Hệ thống cần phân phối nội dung theo nhà máy/phòng ban/bộ phận/nhóm nhân viên.
8. Cần có xác nhận đã đọc đối với nội dung quan trọng.
9. Hướng công nghệ đề xuất là Next.js + TypeScript + PostgreSQL + Prisma, triển khai dạng Modular Monolith và PWA-ready.
10. Các tích hợp HRIS/AD/SSO/Email/Push/ứng dụng hiện có sẽ được xác định theo khả năng và chính sách IT thực tế.

---

**END OF SPECIFICATION**
