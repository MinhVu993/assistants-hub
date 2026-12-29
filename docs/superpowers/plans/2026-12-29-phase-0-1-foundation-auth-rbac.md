# Phase 0 & Phase 1 — Foundation, Auth, Organization & RBAC Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khởi tạo nền tảng Next.js Modular Monolith (Docker Compose Postgres/Redis/MinIO, Design Tokens Industrial Clarity, Prisma schema cốt lõi, Pino logging, Health checks) và hoàn thiện Phase 1 gồm Dual Auth Adapter, cơ cấu tổ chức 5 cấp, RBAC + Org-Scope Policy Engine, quản trị user/CSV import và seed dữ liệu giả lập.

**Architecture:** Modular Monolith trên Next.js App Router + TypeScript + Prisma/PostgreSQL. Lớp `src/server/*` đóng gói toàn bộ hạ tầng (DB, Auth Adapters, Authorization Policy Engine, Logging) với `import 'server-only'`; lớp `src/modules/*` chứa domain services, DTOs và Zod schemas tách biệt hoàn toàn khỏi HTTP transport.

**Architecture Diagram:**

```mermaid
graph TD
    subgraph "Transport Layer"
        L["/login (Dual Auth UI)"]
        A["/api/v1/auth/* & /api/v1/admin/users/*"]
        H["/api/health/live & /ready"]
    end

    subgraph "Security & Domain Layer"
        AUTH["modules/auth (OIDC / EmployeeCode / Mock)"]
        AUTHZ["server/authorization (RBAC + OrgScope)"]
        ORG["modules/organization"]
        USR["modules/users (CRUD + CSV Import)"]
        AUD["modules/audit (Append-only)"]
    end

    subgraph "Data & Infra"
        PG[("PostgreSQL 16 + Prisma")]
        RD[("Redis")]
        S3[("MinIO S3")]
    end

    L --> AUTH
    A --> AUTHZ --> USR
    A --> AUTHZ --> ORG
    USR --> AUD
    AUTH --> PG
    USR --> PG
    ORG --> PG
    AUD --> PG
    H --> PG
    H --> RD
```

**Tech Stack:** Next.js (App Router), React, TypeScript (strict), Tailwind CSS, shadcn/ui, Lucide React, Prisma ORM, PostgreSQL 16, Redis, MinIO, Zod, Pino, Vitest, Playwright.

## Global Constraints
- Không tạo bất kỳ tính năng chấm công hoặc báo cơm nào.
- `AUTH_PROVIDER=mock` bị chặn tuyệt đối khi `NODE_ENV=production`.
- Mọi endpoint admin đều kiểm tra `authorize(session, permission, scope)` ở server; trả DTO tối thiểu với format `{ data, meta: { requestId } }` / `{ error: { code, message, details, requestId } }`.
- Không lưu dữ liệu cá nhân thật trong seed/test; dùng hoàn toàn dữ liệu giả lập.
- Self-host fonts hoặc system fallback an toàn; không phụ thuộc CDN bên ngoài khi mạng nội bộ chặn Internet.

---

### Task 1: Khởi tạo Project, Docker Compose & Environment Validation (Phase 0)

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`
- Create: `docker-compose.yml`, `.env.example`, `.gitignore`
- Create: `src/server/env.ts`
- Create: `src/server/logging/logger.ts`
- Test: `tests/unit/server/env.test.ts`

**Interfaces:**
- Produces: `getEnv()` trả về đối tượng env đã validate bằng Zod; `logger` (Pino instance có redaction cho `password`, `token`, `authorization`, `cookie`).

- [ ] **Step 1: Khởi tạo Git repo & Next.js TypeScript project với Tailwind + Vitest + Prisma + Zod + Pino**
  Chạy `git init`, tạo `package.json` với scripts: `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:watch`, `db:migrate`, `db:seed`. Cài đặt dependencies ổn định hiện hành.
- [ ] **Step 2: Tạo `docker-compose.yml` và `.env.example`**
  Định nghĩa 3 service: `postgres` (PostgreSQL 16-alpine, healthcheck `pg_isready`), `redis` (redis:7-alpine), `minio` (minio/minio với bucket private `employee-hub`). Ghi đầy đủ biến môi trường theo Spec Mục 18 vào `.env.example`.
- [ ] **Step 3: Viết unit test kiểm tra `src/server/env.ts`**
  Test các ca: (a) thiếu `DATABASE_URL` → throw error rõ ràng; (b) `NODE_ENV=production` với `AUTH_PROVIDER=mock` → throw security error; (c) cấu hình dev hợp lệ → parse thành công với `APP_TIMEZONE` mặc định `Asia/Ho_Chi_Minh`.
- [ ] **Step 4: Triển khai `src/server/env.ts` và `src/server/logging/logger.ts`**
  Dùng Zod validate env; cấu hình Pino redact các trường nhạy cảm.
- [ ] **Step 5: Chạy test, typecheck & commit**
  Run: `npm run test -- tests/unit/server/env.test.ts; npm run typecheck`
  Expected: PASS. Commit `chore: bootstrap nextjs project, docker-compose, env validation and logger`.

---

### Task 2: Design System Tokens (Industrial Clarity) & Health Endpoints (Phase 0)

**Files:**
- Create: `src/app/globals.css`, `src/app/layout.tsx`
- Create: `src/server/http/response.ts` (chuẩn hóa `okResponse`, `errorResponse` kèm `requestId`)
- Create: `src/app/api/health/live/route.ts`
- Create: `src/app/api/health/ready/route.ts`
- Test: `tests/unit/server/http-response.test.ts`

**Interfaces:**
- Produces: CSS variables `--bg-canvas`, `--bg-surface`, `--brand-primary`, `--brand-action`, `--status-*` theo `design-system/MASTER.md`; `okResponse(data, requestId, status?)`, `errorResponse(code, message, status, requestId, details?)`.

- [ ] **Step 1: Viết test cho `src/server/http/response.ts`**
  Kiểm tra format `{ data, meta: { requestId } }` và `{ error: { code, message, details, requestId } }`, đảm bảo không bao giờ lộ `stack` ra response.
- [ ] **Step 2: Triển khai `src/server/http/response.ts` và Health APIs**
  `/api/health/live` trả `200 { status: "ok" }`; `/api/health/ready` kiểm tra kết nối DB (`SELECT 1`) và trả `200` hoặc `503`.
- [ ] **Step 3: Cấu hình `src/app/globals.css` & `src/app/layout.tsx`**
  Đưa toàn bộ CSS variables từ `design-system/MASTER.md`, font stack `Be Vietnam Pro` / `Noto Sans` / `JetBrains Mono` (local/fallback), gắn `<Toaster />` (Sonner) ở root layout.
- [ ] **Step 4: Chạy lint, typecheck, test, build & commit**
  Run: `npm run lint; npm run typecheck; npm run test; npm run build`
  Expected: PASS. Commit `feat: add industrial clarity design tokens, api response helpers and health checks`.

---

### Task 3: Prisma Schema Cốt lõi (Users, Org 5 Cấp, RBAC+Scope, AuditLog) & Seed Giả lập (Phase 1)

**Files:**
- Create: `prisma/schema.prisma`
- Create: `src/server/db/prisma.ts`
- Create: `prisma/seed.ts`
- Test: `tests/integration/db/seed.test.ts`

**Interfaces:**
- Produces: Prisma Client singleton `prisma`; schema đầy đủ cho `User`, `EmployeeProfile`, `Factory`, `Division`, `Department`, `Section`, `ProductionLine`, `Role`, `Permission`, `UserRole`, `RolePermission`, `UserScope`, `ExternalApplication`, `IntegrationSyncLog`, `AuditLog`.

- [ ] **Step 1: Viết `prisma/schema.prisma` kèm toàn bộ constraints và indexes**
  Đảm bảo `EmployeeProfile` cho phép `factoryId..lineId` nullable; `User(authProvider, authSubject)` unique; `AuditLog` append-only; tạo migration đầu tiên (`prisma migrate dev`).
- [ ] **Step 2: Viết `prisma/seed.ts` (idempotent, 100% dữ liệu giả lập)**
  Seed: 2 nhà máy (`FAC-01`, `FAC-02`), 3 divisions, 6 departments, sections/lines; 10 default roles + toàn bộ permission codes; 40 nhân viên giả lập (mã `DEMO-0001`..`DEMO-0040`, không dùng thông tin thật); 2 `ExternalApplication` mặc định (Chấm công, Báo cơm).
- [ ] **Step 3: Viết integration test kiểm tra seed idempotency & org relations**
  Chạy seed 2 lần liên tiếp và kiểm tra không tạo bản ghi trùng.
- [ ] **Step 4: Chạy test & commit**
  Run: `npm run db:seed; npm run test -- tests/integration/db/seed.test.ts`
  Expected: PASS. Commit `feat: add core prisma schema for users, org hierarchy, rbac and seed data`.

---

### Task 4: RBAC + Organizational Scope Policy Engine (Phase 1)

**Files:**
- Create: `src/server/authorization/permissions.ts` (định nghĩa toàn bộ permission codes từ Spec Mục 3.3)
- Create: `src/server/authorization/policy-engine.ts`
- Test: `tests/unit/authorization/policy-engine.test.ts`

**Interfaces:**
- Produces: `PERMISSIONS` const map; `evaluateAccess(actor: ActorContext, permission: PermissionCode, targetScope?: OrgScopeTarget): AccessDecision`; `requireAccess(...)` throw `ForbiddenError` nếu từ chối.

- [ ] **Step 1: Viết unit tests toàn diện cho Policy Engine**
  Kiểm thử:
  - Employee chỉ có quyền đọc, bị chặn mọi admin permission.
  - Contributor ở `FAC-01 / DEPT-PROD` sửa được draft cùng phòng, bị chặn ở `DEPT-HR` hoặc `FAC-02`.
  - User có `COMPANY` scope truy cập được mọi nhà máy.
  - `SYSTEM_ADMIN` có `user:manage` nhưng bị chặn `document:download_sensitive` khi chưa được gán permission đó.
  - Kiểm tra `assertNotSelfApproval(creatorId, actorId)` chặn tự duyệt.
- [ ] **Step 2: Triển khai `permissions.ts` và `policy-engine.ts`**
  Pure functions dễ test, kèm helper load `ActorContext` (roles, permissions, scopes) từ DB theo `session.userId`.
- [ ] **Step 3: Chạy unit test & commit**
  Run: `npm run test -- tests/unit/authorization/policy-engine.test.ts`
  Expected: PASS. Commit `feat: implement rbac and organizational scope policy engine`.

---

### Task 5: Dual Auth Adapter, Session Management & Login UI (Phase 1)

**Files:**
- Create: `src/server/auth/types.ts`
- Create: `src/server/auth/session.ts` (HttpOnly, SameSite=Lax, Secure in prod, signed/DB-backed session có revoke)
- Create: `src/server/auth/adapters/mock-adapter.ts`
- Create: `src/server/auth/adapters/employee-code-adapter.ts`
- Create: `src/server/auth/adapters/oidc-adapter.ts`
- Create: `src/app/api/v1/auth/login/route.ts`, `src/app/api/v1/auth/logout/route.ts`, `src/app/api/v1/me/route.ts`
- Create: `src/app/login/page.tsx`
- Test: `tests/integration/auth/session-auth.test.ts`

**Interfaces:**
- Produces: `getCurrentSession()`, `requireSession()`, `AuthAdapter` interface, `/login` UI (tab Đăng nhập SSO, tab Mã nhân viên, và Dev Role Switcher chỉ hiện khi `AUTH_PROVIDER=mock`).

- [ ] **Step 1: Viết integration tests cho login, logout, `/api/v1/me` và session revocation**
  Kiểm tra: chưa đăng nhập gọi `/api/v1/me` → `401`; đăng nhập hợp lệ → set HttpOnly cookie & trả user DTO tối thiểu; logout → cookie bị xóa và session cũ không dùng lại được; user `INACTIVE`/`LOCKED` bị từ chối đăng nhập.
- [ ] **Step 2: Triển khai Session Manager + 3 Auth Adapters + Route Handlers**
  Ghi `AuditLog` cho login/logout.
- [ ] **Step 3: Tạo trang `/login` theo phong cách Industrial Clarity**
  Responsive 360px–1440px, form label rõ ràng, hiển thị thông báo lỗi cụ thể, không dùng emoji.
- [ ] **Step 4: Chạy tests & commit**
  Run: `npm run test -- tests/integration/auth/session-auth.test.ts`
  Expected: PASS. Commit `feat: add dual auth adapters, session management and login page`.

---

### Task 6: Admin User Management, Org Viewer & CSV Import Preview/Commit (Phase 1)

**Files:**
- Create: `src/modules/users/user.schema.ts`, `src/modules/users/user.service.ts`, `src/modules/users/csv-import.service.ts`
- Create: `src/modules/audit/audit.service.ts`
- Create: `src/app/api/v1/admin/users/route.ts`
- Create: `src/app/api/v1/admin/users/import/preview/route.ts`
- Create: `src/app/api/v1/admin/users/import/commit/route.ts`
- Create: `src/app/(admin)/admin/users/page.tsx`
- Test: `tests/integration/users/csv-import-and-authz.test.ts`

**Interfaces:**
- Produces: `previewEmployeeCsvImport(csvText, actor)`, `commitEmployeeCsvImport(rows, actor)` (transaction + `IntegrationSyncLog` + `AuditLog`), `recordAuditLog(...)`.

- [ ] **Step 1: Viết integration & authorization tests cho Admin Users & CSV Import**
  Kiểm tra:
  - Employee thường gọi `/api/v1/admin/users` → `403`.
  - Preview CSV phát hiện chính xác dòng trùng `employeeCode`, thiếu `fullName`, mã phòng ban không tồn tại.
  - Commit CSV tạo/cập nhật user đúng scope, ghi `IntegrationSyncLog` và `AuditLog`.
- [ ] **Step 2: Triển khai `audit.service.ts`, `user.service.ts`, `csv-import.service.ts` và APIs**
  Server-side pagination (20–50 dòng/trang), filter theo `status`, `factoryId`, `search`.
- [ ] **Step 3: Tạo màn hình `/admin/users`**
  Bảng danh sách user (có loading skeleton, empty state, error retry), nút Import CSV với luồng 2 bước Preview lỗi → Commit.
- [ ] **Step 4: Chạy full verification suite (Phase 0 + Phase 1) & commit**
  Run: `npm run lint; npm run typecheck; npm run test; npm run build`
  Expected: Toàn bộ PASS. Commit `feat: add admin user management, csv import preview/commit and audit logging`.
