# Phase 2 — Employee Portal Shell, Search Foundation & External App Shortcuts Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng vỏ ứng dụng Employee Portal chuẩn Mobile-first (360px+), nền tảng tìm kiếm tiếng Việt không dấu/có dấu, bộ component 5 trạng thái UI chuẩn (Loading/Empty/Error/AccessDenied/Offline), Trang chủ `/home` và lối tắt cấu hình được tới ứng dụng Chấm công / Báo cơm (`/applications`, `/api/v1/external-applications`).

**Architecture:** React Server Components mặc định cho `src/app/(employee)/*`, gọi trực tiếp domain services (`modules/integrations`, `modules/home`) và dùng Client Components gọn nhẹ chỉ cho Search Bar, Bottom Nav active state, Logout và Offline detection.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4 (Industrial Clarity tokens), Lucide React, Prisma, Vitest.

## Global Constraints
- Employee Portal tuyệt đối KHÔNG có biểu đồ KPI quản trị.
- KHÔNG xây dựng tính năng chấm công hoặc báo cơm — chỉ hiển thị shortcut cấu hình từ bảng `ExternalApplication`.
- Hỗ trợ màn hình nhỏ từ `360px`, vùng chạm tối thiểu `44×44px`, không cuộn ngang.
- Không dùng emoji làm UI icon; dùng duy nhất `lucide-react`.
- Không hard-code dữ liệu production; dùng dữ liệu DB thật kèm Empty State rõ ràng.

---

### Task 1: Vietnamese Search Normalizer & External Applications Module
- Create: `src/server/search/vietnamese.ts`, `src/modules/integrations/external-app.service.ts`, `src/app/api/v1/external-applications/route.ts`, `tests/unit/search/vietnamese-and-external-apps.test.ts`

### Task 2: Employee Portal Mobile-First Shell & 5 Standard UI State Views
- Create: `src/components/ui/state-views.tsx`, `src/components/layout/employee-shell.tsx`, `src/app/(employee)/layout.tsx`, `tests/unit/ui/employee-nav.test.ts`

### Task 3: Employee Home Page, Search Bar & External Applications Page
- Create: `src/modules/home/home.service.ts`, `src/app/api/v1/home/route.ts`, `src/app/(employee)/home/page.tsx`, `src/app/(employee)/home/_components/home-search-bar.tsx`, `src/app/(employee)/applications/page.tsx`, `tests/unit/home/home-service.test.ts`
- Modify: `src/app/page.tsx`
