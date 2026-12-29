# Factory Employee Information Hub — System & UI/UX Design Specification

> **Ngày:** 29/12/2026  
> **Trạng thái:** Draft for Review  
> **Nguồn yêu cầu:** `FACTORY_EMPLOYEE_INFORMATION_HUB_AGENT_SPEC.md` (v1.0)  
> **Phương án kiến trúc đã chốt:** Phương án A — Structured Modular Monolith + Dual-Surface "ISO Ledger"  
> **Hướng thẩm mỹ đã chốt:** Industrial Clarity (Swiss Precision)  
> **Xác thực & Hạ tầng đã chốt:** Dual Auth Adapter (OIDC/SSO + EmployeeCode Auth + Dev Mock Switcher) & Docker Compose (PostgreSQL + Redis + MinIO S3)

---

## 1. Mục tiêu sản phẩm & Ranh giới phạm vi

**Factory Employee Information Hub** là cổng thông tin chính thức cho doanh nghiệp sản xuất có **7.000+ người lao động** (thiết kế sẵn sàng mở rộng **10.000–20.000 tài khoản**), kết hợp **Versioned Knowledge Base** làm trung tâm và **Announcement Center** có theo dõi đọc/xác nhận.

### 1.1. Nguyên tắc bất biến (Hard Constraints)
1. **Không xây dựng lại hệ thống Chấm công hoặc Báo cơm** (không chấm công vân tay/GPS/QR, không tính công/lương/OT/phép, không đăng ký suất ăn/quản lý nhà ăn). Chỉ cung cấp liên kết cấu hình được (`ExternalApplication`) tới hai ứng dụng hiện hữu kèm hướng dẫn sử dụng.
2. **Phiên bản đã phát hành là bất biến (Immutable Published Versions):** Không ghi đè hoặc xóa âm thầm nội dung đã phát hành. Mọi chỉnh sửa sau phát hành phải tạo Draft Revision mới với `changeSummary` bắt buộc.
3. **Tách biệt hoàn toàn `VIEWED` và `ACKNOWLEDGED`:** `viewedAt` ghi tự động khi mở nội dung; `acknowledgedAt` chỉ ghi khi người dùng chủ động bấm nút xác nhận. Không bao giờ xác nhận hộ.
4. **Zero-Trust Server Authorization:** Mọi Server Component query, Server Action, REST API và file download đều kiểm tra quyền RBAC + Organizational Scope ở phía server. Không lấy `userId`/`role`/`scope` từ request body.
5. **Không dùng dữ liệu cá nhân thật** để seed hoặc demo. Mọi quyết định nghiệp vụ chưa chốt từ doanh nghiệp được cấu hình qua adapter/env và theo dõi trong `docs/OPEN_QUESTIONS.md`.

---

## 2. Hệ thống Thiết kế (UI/UX Design System — "Industrial Clarity")

Lấy cảm hứng từ tính chuẩn xác của tài liệu vận hành ISO tại nhà máy kết hợp phong cách Swiss Enterprise: ưu tiên khả năng đọc nhanh trên điện thoại Android tầm trung dưới ánh sáng nhà xưởng và mật độ xử lý chính xác trên desktop cho trợ lý HR.

### 2.1. Design Tokens (Configurable via CSS Variables)
Toàn bộ màu thương hiệu khai báo bằng CSS variables trong `globals.css` để thay đổi theo bộ nhận diện doanh nghiệp mà không sửa component:

| Token | Giá trị mặc định | Mục đích sử dụng | Tương phản |
|---|---|---|---|
| `--bg-canvas` | `#F7F8FA` | Nền trang tổng thể (giảm chói) | — |
| `--bg-surface` | `#FFFFFF` | Card, Panel, Table, Modal | — |
| `--border-subtle` | `#DCE1E8` | Viền mảnh 1px thay thế shadow nặng | — |
| `--brand-primary` | `#17365D` | Industrial Navy: Topbar, active state, heading chính | > 11:1 trên trắng |
| `--brand-action` | `#1D4ED8` | Action Cobalt: CTA chính, link tương tác | > 6.5:1 trên trắng |
| `--text-primary` | `#0F172A` | Nội dung chính | > 14:1 (WCAG AAA) |
| `--text-muted` | `#475569` | Metadata, nhãn phụ, breadcrumb | > 7:1 (WCAG AAA) |
| `--status-effective` | `#059669` / `#ECFDF5` | Đang hiệu lực, đã xác nhận, diff thêm mới | — |
| `--status-urgent` | `#DC2626` / `#FEF2F2` | Khẩn cấp, từ chối, diff bị xóa | — |
| `--status-warning` | `#D97706` / `#FFFBEB` | Chờ duyệt, hết hạn, đã bị thay thế (`SUPERSEDED`) | — |
| `--status-neutral` | `#64748B` / `#F1F5F9` | Nháp, lưu trữ, đã hủy | — |

### 2.2. Typography (Self-Hosted cho mạng LAN nội bộ)
Bundle cục bộ bằng `next/font/local` (không phụ thuộc CDN bên ngoài khi mạng nhà máy hạn chế Internet):
- **Display & UI:** `Be Vietnam Pro` (500, 600, 700) — hiển thị dấu tiếng Việt rõ nét ở kích thước nhỏ.
- **Body & Đa ngôn ngữ (`vi-VN`, `en-US`, `zh-CN`):** `Noto Sans` (400, 500, 600) + system sans-serif fallback, kích thước nội dung chính `15px–16px`, `line-height: 1.6`.
- **Technical Metadata:** `JetBrains Mono` (400, 500, 600) — mã văn bản (`CS-HR-012`), phiên bản (`v2.1`), mã nhân viên, timestamp và con số người nhận (`7.240`).

### 2.3. Signature UI Elements
1. **Official Document Ledger Strip:** Khối tiêu đề kỹ thuật đầu mọi chính sách/thông báo/biểu mẫu hiển thị cố định: Mã văn bản, Trạng thái + Phiên bản, Ngày hiệu lực, Bộ phận ban hành, và liên kết xem lịch sử/so sánh. Khi xem phiên bản cũ (`SUPERSEDED` / `EXPIRED`), thanh cảnh báo màu hổ phách khóa đầu trang kèm nút nhảy 1 chạm về bản hiện hành.
2. **Sticky Acknowledgement Stamp Bar:** Chỉ xuất hiện khi `requiresAcknowledgement = true`. Khóa ở đáy màn hình: bên trái hiển thị trạng thái `Đã xem lúc HH:mm`, bên phải là nút `Xác nhận đã đọc`. Sau khi xác nhận, nút biến thành con dấu có timestamp bất biến.
3. **Org-Scope Chip & Side-by-Side Diff (Admin):** Topbar Admin luôn ghim chip phạm vi dữ liệu (vd. `Phạm vi: Nhà máy 1 · HR_APPROVER`). Màn hình so sánh phiên bản hiển thị đồng thời **Metadata Diff** (tiêu đề, ngày hiệu lực, đối tượng, file đính kèm) và **Block-level Content Diff** (trái: cũ, đỏ gạch ngang; phải: mới, xanh lục).

### 2.4. Chuẩn Responsive, Accessibility & Trạng thái UI
- **Icons:** Dùng duy nhất `lucide-react` (viewBox 24x24). Không dùng emoji làm icon giao diện.
- **Breakpoints:** Employee Portal tối ưu từ `360px` (vùng chạm `≥ 44×44px`, chuyển bảng sang Card List trên mobile); Admin Portal tối ưu từ `1280px` và sử dụng được trên tablet (`768px+`).
- **Accessibility:** Đạt mục tiêu WCAG AA/AAA, điều hướng bàn phím đầy đủ, focus ring rõ, tôn trọng `prefers-reduced-motion`, mọi trạng thái đều kết hợp icon + chữ + màu.
- **5 Trạng thái bắt buộc trên mọi trang dữ liệu:** Skeleton Loading, Empty State có hành động gợi ý, Error State kèm Retry, Access Denied (403), và PWA Offline Banner.

---

## 3. Kiến trúc Thông tin (IA) & Các Luồng Nghiệp vụ Trọng tâm

### 3.1. Sitemap phân tách 2 không gian
- **Employee Portal (`src/app/(employee)/`):**
  - `/home` — Trang chủ (Search bar, Cần xác nhận, Thông tin quan trọng, Cập nhật mới nhất, Nội dung vừa thay đổi, Lối tắt Quy định/Biểu mẫu/Hướng dẫn/FAQ, Shortcut ứng dụng Chấm công & Báo cơm). **Không có KPI quản trị.**
  - `/announcements`, `/announcements/[slug]`, `/announcements/my-acknowledgements`
  - `/updates`, `/updates/[contentId]/history`
  - `/knowledge`, `/knowledge/categories/[slug]`, `/knowledge/[slug]`
  - `/policies`, `/policies/[slug]`
  - `/forms`, `/forms/[documentId]`
  - `/faq`, `/faq/[slug]`
  - `/notifications`
  - `/feedback`, `/feedback/new`, `/feedback/[ticketId]`
  - `/applications`
  - `/account`
- **Admin Portal (`src/app/(admin)/admin/`):**
  - `/admin/dashboard` (lọc theo `UserScope`)
  - `/admin/content`, `/new`, `/[id]`, `/[id]/edit`, `/[id]/versions`, `/[id]/compare`
  - `/admin/announcements`, `/new`, `/[id]`, `/[id]/report`
  - `/admin/documents`, `/new`, `/[id]`
  - `/admin/categories`, `/admin/audiences`, `/admin/approvals`, `/admin/feedback`
  - `/admin/users`, `/admin/organization`, `/admin/integrations`, `/admin/audit-logs`, `/admin/settings`

### 3.2. Luồng 1 — Đọc & Xác nhận Thông báo
1. Nhân viên mở `/announcements/[slug]`. Server kiểm tra user có trong `AnnouncementRecipient` (hoặc thông báo công khai toàn công ty). Nếu không → trả `403`.
2. Server tự động ghi nhận `viewedAt` lần đầu trong `AnnouncementInteraction` (idempotent).
3. Nếu `requiresAcknowledgement = true`, UI hiển thị Sticky Acknowledgement Bar.
4. Nhân viên bấm `Xác nhận đã đọc` → gọi `POST /api/v1/announcements/:id/acknowledge` (không nhận `userId` từ body, lấy trực tiếp từ session). Server ghi `acknowledgedAt`, `acknowledgementVersion` và ghi `AuditLog`.

### 3.3. Luồng 2 — Vòng đời Nội dung, Duyệt & So sánh Phiên bản
- **State Machine hợp lệ (`ContentVersion.status`):**
  `DRAFT → IN_REVIEW → (CHANGES_REQUESTED → DRAFT | REJECTED | APPROVED) → (SCHEDULED | PUBLISHED) → (SUPERSEDED | EXPIRED | WITHDRAWN)`.
- **Rich Text Editor:** Tiptap (ProseMirror JSON) lưu vào `bodyJson`. Chặn hoàn toàn `<script>`, `<iframe>`, `javascript:` URL và inline event handler. Chuẩn hóa khi paste từ Word, hỗ trợ bảng responsive và nút chuyển nhanh **Preview Desktop / Mobile (390px)**.
- **Separation of Duties:** Mặc định chặn `createdById === approverId` hoặc tự phát hành đối với `POLICY` và `IMPORTANT/URGENT` (cấu hình được trong `WorkflowDefinition`).
- **Publish Transaction:** Chạy trong `prisma.$transaction`: khóa phiên bản thành `PUBLISHED`, chuyển phiên bản hiệu lực cũ sang `SUPERSEDED`, cập nhật `Content.currentPublishedVersionId`, ghi `WorkflowAction` và `AuditLog`.
- **Diff Engine:** So sánh trực tiếp ProseMirror JSON đã chuẩn hóa theo từng block + so sánh metadata (tiêu đề, danh mục, đối tượng, ngày hiệu lực, danh sách đính kèm).

### 3.4. Luồng 3 — Phát hành Thông báo & Audience Snapshot (Wizard 4 bước)
1. **Bước 1 — Nội dung:** Tiêu đề, tóm tắt, nội dung, category, priority (`NORMAL`/`IMPORTANT`/`URGENT`), liên kết tới `ContentVersion`/`DocumentVersion`, đính kèm.
2. **Bước 2 — Đối tượng nhận:** Chọn theo cây tổ chức (`Factory → Division → Department → Section → Line`), nhóm lưu sẵn (`AudienceGroup`), hoặc danh sách nhân viên (nếu có quyền). Các target group kết hợp bằng **OR**. Hệ thống kiểm tra target không vượt quá `UserScope` của người tạo và cung cấp API `preview-audience` trả số người nhận dự kiến.
3. **Bước 3 — Lịch & Xác nhận:** Thiết lập `displayFrom`, `displayUntil`, `requiresAcknowledgement`, chọn phát hành ngay hoặc lên lịch (`SCHEDULED`).
4. **Bước 4 — Xác nhận & Fan-out:** Dialog xác nhận hiện số người nhận dự kiến + cảnh báo thiếu file/hết hạn. Sau khi xác nhận, phát hành cập nhật DB trong transaction và đẩy job vào **BullMQ** với idempotency key `publish:announcement:{id}:v{version}`. Worker xử lý theo lô 500–1.000 nhân viên: ghi `AnnouncementRecipient` (kèm snapshot mã tổ chức tại thời điểm phát hành) bằng `createMany({ skipDuplicates: true })` và tạo `Notification` + `NotificationDelivery(IN_APP, SENT)`.

### 3.5. Luồng 4 — Tài liệu Private & Import Nhân sự
- **Document Upload/Download:** Admin xin presigned upload URL (`POST /api/v1/admin/files/presign-upload`), server sinh `storageKey` ngẫu nhiên (không nhận từ client). Khi complete upload, server kiểm tra extension allowlist (`PDF`, `DOCX`, `XLSX`, `PNG`, `JPG/JPEG`), MIME, magic bytes, giới hạn dung lượng và lưu `SHA-256 checksum`. Nhân viên tải qua `POST /api/v1/documents/:id/download-url` trả signed URL hết hạn ngắn (ví dụ 60 giây) sau khi xác thực quyền + ghi audit log cho tài liệu nhạy cảm.
- **CSV/XLSX Import:** Hai bước bắt buộc: `POST /api/v1/admin/users/import/preview` (validate trùng `employeeCode`, mã đơn vị không tồn tại, trả danh sách lỗi theo dòng) → `POST /api/v1/admin/users/import/commit` (chạy BullMQ job cho tệp lớn, ghi `IntegrationSyncLog`).

---

## 4. Kiến trúc Kỹ thuật & Phân rã 14 Module

### 4.1. Stack công nghệ
- **Web Framework:** Next.js App Router + React + TypeScript (Strict Mode).
- **UI & Styling:** Tailwind CSS + `shadcn/ui` + `lucide-react` + `@tanstack/react-table` + `sonner` + `@tiptap/react`.
- **Database & ORM:** PostgreSQL 16 (`unaccent`, `pg_trgm`) + Prisma ORM.
- **Validation:** Zod (chia sẻ giữa Route Handlers, Server Actions và Forms).
- **Queue & Cache:** Redis + BullMQ (dedicated worker process trong cùng repo).
- **Storage:** S3-compatible Private Object Storage (MinIO cho local/on-prem, tương thích AWS S3).
- **Observability:** Pino structured JSON logging (`requestId`, `jobId`, redaction PII/tokens) + Health endpoints (`/api/health/live`, `/api/health/ready`).
- **Testing:** Vitest (Unit & Integration) + Playwright (E2E) + k6/Node load script (Performance).

### 4.2. Cấu trúc mã nguồn (`src/`)
```text
src/
├── app/
│   ├── (employee)/              # Mobile-first Portal routes
│   ├── (admin)/admin/           # Desktop-first Admin routes
│   ├── login/                   # Dual Auth UI (SSO + Employee Code + Dev Mock)
│   └── api/v1/                  # Versioned REST Route Handlers
├── components/
│   ├── ui/                      # shadcn/ui primitives (tokenized)
│   ├── layout/                  # EmployeeShell, AdminShell, ScopeChip
│   ├── ledger/                  # DocumentLedgerStrip, VersionStatusBanner, AckBar
│   ├── editor/                  # Dynamic-imported Tiptap Editor & Diff Viewer
│   └── data-table/              # Server-side TanStack DataTable + Mobile Cards
├── modules/                     # 14 Domain Modules (service + dto + schema + rules)
│   ├── auth/
│   ├── users/
│   ├── organization/
│   ├── content/
│   ├── announcements/
│   ├── documents/
│   ├── audiences/
│   ├── notifications/
│   ├── acknowledgements/
│   ├── workflow/
│   ├── faq/
│   ├── feedback/
│   ├── integrations/
│   └── audit/
├── server/                      # Server-only adapters (`import 'server-only'`)
│   ├── db/
│   ├── auth/                    # OidcAdapter, EmployeeCodeAdapter, MockDevAdapter
│   ├── authorization/           # RBAC + OrgScope Policy Engine
│   ├── storage/                 # S3/MinIO Private Storage + Magic-Byte Validator
│   ├── queue/                   # BullMQ Queues, Workers & Scheduler
│   ├── search/                  # Vietnamese unaccent/trigram normalizer
│   └── logging/
├── lib/                         # Shared pure utilities (dates/timezone, i18n, formatting)
└── types/
prisma/
├── schema.prisma
├── migrations/
└── seed.ts                      # Synthetic data (2 factories, 40 users, full scenarios)
worker/
└── index.ts                     # BullMQ worker entrypoint
docker-compose.yml               # PostgreSQL + Redis + MinIO (+ App/Worker profiles)
```

### 4.3. Quy tắc Server/Client Components & Data Access
- Mặc định mọi page/layout đọc dữ liệu là **React Server Component**, gọi trực tiếp `modules/*/*.service.ts` (không gọi vòng HTTP vào `/api/v1/*`).
- Chỉ dùng `'use client'` cho phần tương tác thực sự (Search input, Sticky Ack Button, Tiptap Editor, Audience Builder, Filter bar). Dynamic import (`next/dynamic`) cho Editor, Diff Viewer và Charts.
- Tất cả file trong `src/server/` và `src/modules/*/*.service.ts` đánh dấu `import 'server-only'` để ngăn chặn rò rỉ vào client bundle.

---

## 5. Mô hình Dữ liệu Logic & Chiến lược Đánh chỉ mục (PostgreSQL + Prisma)

### 5.1. Nhóm thực thể chính
1. **User & Organization:** `User` (`employeeCode`, `authProvider`, `authSubject`, `status`, `preferredLocale`), `EmployeeProfile` (`userId`, `factoryId?`, `divisionId?`, `departmentId?`, `sectionId?`, `lineId?`, `employmentStatus`, `sourceSystem`), `Factory`, `Division`, `Department`, `Section`, `ProductionLine`.
2. **RBAC & Scope:** `Role`, `Permission`, `UserRole`, `RolePermission`, `UserScope` (`userId`, `scopeType`: `COMPANY|FACTORY|DIVISION|DEPARTMENT|SECTION|LINE`, `scopeId?`).
3. **Knowledge Base:** `ContentCategory`, `Content` (`contentCode`, `slug`, `contentType`, `currentPublishedVersionId`), `ContentVersion` (`versionNumber`, `versionLabel`, `bodyJson`, `plainTextSearch`, `changeSummary`, `effectiveFrom`, `effectiveUntil`, `locale`, `status`), `ContentVersionAttachment`, `ContentTarget`.
4. **Announcements & Distribution:** `Announcement` (`announcementCode`, `slug`, `priority`, `status`, `displayFrom`, `displayUntil`, `requiresAcknowledgement`), `AnnouncementVersion`, `AudienceGroup`, `AudienceRule`, `AnnouncementTarget`, `AnnouncementRecipient` (`UNIQUE(announcementId, userId)` + `employeeCodeSnapshot`, `factoryCodeSnapshot`..`lineCodeSnapshot`), `AnnouncementInteraction` (`UNIQUE(announcementId, userId)`, `viewedAt`, `acknowledgedAt`, `acknowledgementVersion`).
5. **Documents:** `Document` (`documentCode`, `categoryId`, `ownerDepartmentId`, `status`), `DocumentVersion` (`versionNumber`, `versionLabel`, `storageKey`, `mimeType`, `fileSize`, `checksum`, `effectiveFrom`, `effectiveUntil`, `status`).
6. **Workflow:** `WorkflowDefinition`, `WorkflowStepDefinition`, `WorkflowInstance`, `WorkflowAction` (`actorId`, `action`, `comment`, `fromState`, `toState`, `createdAt`).
7. **Notifications:** `Notification` (`userId`, `type`, `title`, `body`, `targetType`, `targetId`, `readAt`, `expiresAt`), `NotificationDelivery` (`notificationId`, `channel`, `status`: `QUEUED|SENT|FAILED|SKIPPED`, `attemptCount`, `lastError`).
8. **FAQ, Feedback, Integrations & Audit:** `FaqCategory`, `FaqArticle`, `FeedbackTicket`, `FeedbackReply`, `FeedbackAttachment`, `ExternalApplication`, `IntegrationSyncLog`, `AuditLog` (append-only).

### 5.2. Chỉ mục (Indexes) trọng tâm cho quy mô 7.000–20.000 nhân viên
- `User(employeeCode)`, `User(authProvider, authSubject)` (unique).
- `EmployeeProfile(factoryId, divisionId, departmentId, sectionId, lineId, employmentStatus)` — tăng tốc Audience Resolution.
- `ContentVersion(contentId, versionNumber)` (unique), `(contentId, status)`, `(status, effectiveFrom, effectiveUntil)`, và **GIN `pg_trgm`** trên `plainTextSearch` đã bỏ dấu tiếng Việt.
- `Announcement(status, publishedAt DESC)`, `(status, displayFrom, displayUntil)`.
- `AnnouncementRecipient(announcementId, userId)` (unique), `(announcementId, factoryCodeSnapshot, departmentCodeSnapshot)` — tăng tốc báo cáo tổng hợp.
- `AnnouncementInteraction(announcementId, userId)` (unique), `(announcementId, acknowledgedAt)`, `(announcementId, viewedAt)`.
- `Notification(userId, readAt, createdAt DESC)` — tăng tốc đếm unread và inbox cá nhân.
- `AuditLog(createdAt DESC)`, `(entityType, entityId)`, `(actorId, createdAt DESC)`.

---

## 6. Phân quyền (RBAC + Org Scope), Bảo mật & PWA

### 6.1. Nguyên tắc Permission Engine
- Mọi thao tác được định nghĩa bằng permission code tường minh (`content:create`, `content:edit_draft`, `content:submit_review`, `content:approve`, `content:publish`, `announcement:publish_company_wide`, `document:download_sensitive`, `report:view`, `report:export`, `user:import`, `audit:read`, `integration:manage`...).
- Kiểm tra quyền luôn đi kèm **Org Scope Evaluation:** một `DEPARTMENT_ADMIN` thuộc Phòng Sản xuất Nhà máy 1 chỉ nhìn thấy/chỉnh sửa nội dung, xem báo cáo và chọn đối tượng trong phạm vi Phòng Sản xuất Nhà máy 1.
- `SYSTEM_ADMIN` có quyền cấu hình hệ thống/user/tích hợp nhưng **không mặc nhiên** có quyền đọc tài liệu/feedback nhạy cảm nếu không được cấp permission tương ứng.

### 6.2. Bảo mật & Quyền riêng tư
- **Dual Auth Adapter:** Production hỗ trợ OIDC/SAML SSO (văn phòng) + EmployeeCode Auth Adapter cấu hình theo hạ tầng doanh nghiệp (công nhân). `AUTH_PROVIDER=mock` bị chặn tuyệt đối khi `NODE_ENV=production`.
- **Rate Limiting:** Áp dụng trên login, feedback submission, file upload và report export.
- **API & DTO Hygiene:** Mọi endpoint dùng format chuẩn `{ data, meta: { requestId } }` / `{ error: { code, message, details, requestId } }`. Không trả stack trace, SQL error, storage key hoặc secret.
- **PWA Safety:** Cung cấp Web App Manifest + app icons + Service Worker cấu hình `network-first` cho mọi dữ liệu xác thực/phân quyền. Không cache tài liệu nội bộ trên thiết bị dùng chung; dọn toàn bộ runtime cache khi logout.

---

## 7. Chiến lược Kiểm thử & Tiêu chuẩn Nghiệm thu

- **Unit Tests (Vitest):** Content/Announcement state transitions, tạo số version, validate ngày hiệu lực, audience rule resolution, permission + scope evaluator, tách biệt viewed/acknowledged, deduplication key, chuẩn hóa search tiếng Việt, ProseMirror diff engine.
- **Integration Tests (PostgreSQL Test DB):** Publish transaction & version immutability, fan-out recipient snapshot & retry idempotency, presigned upload/download authorization, CSV import preview/commit với duplicate handling, audit log creation.
- **Mandatory Authorization / IDOR Test Suite (9 ca bắt buộc theo mục 16.4):**
  1. Employee A không xem được feedback của Employee B.
  2. Employee bị chặn mọi `/api/v1/admin/*`.
  3. Contributor phòng A không sửa được draft phòng B.
  4. Approver không duyệt được nội dung ngoài scope.
  5. Publisher không phát hành được phiên bản chưa `APPROVED`.
  6. User ngoài audience không xem được announcement private bằng URL/ID.
  7. Người thiếu quyền không tải được file private qua URL trực tiếp.
  8. User không thể truyền `userId` khác trong body để acknowledge thay người khác.
  9. `SYSTEM_ADMIN` không đọc được private attachment khi thiếu permission tài liệu.
- **E2E Tests (Playwright):** Trọn bộ 10 hành trình Employee và 12 hành trình Admin (mục 16.3).
- **Performance Benchmarks:** 7.000 recipients fan-out, báo cáo read/ack 7.000 recipients, 1.000 phiên đọc trang chủ đồng thời, import 10.000 nhân viên giả lập.

---

## 8. Lộ trình Triển khai 8 Phase (Ánh xạ Mục 17)

| Phase | Trọng tâm bàn giao | Tiêu chí kiểm chứng chính |
|---|---|---|
| **Phase 0** | Foundation: Next.js, Tailwind/shadcn, Design Tokens, Docker Compose (Postgres/Redis/MinIO), Prisma, Pino, CI scripts, `IMPLEMENTATION_PLAN.md` & `OPEN_QUESTIONS.md` | Local run, health checks, lint/typecheck/test/build pass |
| **Phase 1** | Dual Auth Adapter, Session, Org Hierarchy, RBAC + Scope Engine, Admin Users, CSV Import (Preview/Commit), Seed data giả lập | Login/logout, protected routes, RBAC/scope tests pass |
| **Phase 2** | Employee Portal Mobile-first Shell (360px+), Trang chủ, Search tiếng Việt (`unaccent`/`pg_trgm`), External App Shortcuts (Chấm công/Báo cơm) | Mobile 360px chuẩn, không hard-code data, link cấu hình được |
| **Phase 3** | Knowledge Base, Tiptap Editor + Mobile Preview, Immutable `ContentVersion`, Workflow Duyệt & Side-by-Side Diff | Immutable publish, version cũ `SUPERSEDED`, diff đúng metadata + nội dung |
| **Phase 4** | Private Document & Form Center (MinIO/S3, MIME/magic bytes/SHA-256, signed URL, expired labels) | File không public, download check server-side, audit log |
| **Phase 5** | Announcement Center, Audience Rule Builder + Live Count, BullMQ Snapshot Fan-out & Scheduler | Đúng audience, retry không trùng, ngoài scope nhận 403 |
| **Phase 6** | In-App Notification Center, `VIEWED` vs `ACKNOWLEDGED`, Báo cáo theo Org Snapshot & Export có quyền | Tách biệt view/ack, không ack hộ, report khớp snapshot |
| **Phase 7** | FAQ (liên kết Policy/Doc), Feedback Tickets, Scoped Admin Dashboard, Expiry Reminders & Audit Log Viewer | Ticket tách quyền, dashboard lọc theo scope, audit append-only |
| **Phase 8** | PWA Manifest/Safe SW, OWASP & Security Review, Load Test 7.000 recipients, Backup/Restore & Pilot Checklist | E2E + Auth + Perf + Build pass, sẵn sàng IT/HR sign-off |
