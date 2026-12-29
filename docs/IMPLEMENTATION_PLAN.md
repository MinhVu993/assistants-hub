# Factory Employee Information Hub — Master Implementation Plan (Phase 0 → Phase 8)

> **Tham chiếu thiết kế:** [2026-12-29-factory-hub-design.md](file:///d:/out%20source/assistants-hub/docs/superpowers/specs/2026-12-29-factory-hub-design.md)  
> **Câu hỏi mở:** [OPEN_QUESTIONS.md](file:///d:/out%20source/assistants-hub/docs/OPEN_QUESTIONS.md)  
> **Design System:** [MASTER.md](file:///d:/out%20source/assistants-hub/design-system/MASTER.md)

## Kiến trúc Tổng thể

```mermaid
graph TD
    subgraph "Clients"
        EP["Employee Portal (Mobile-first PWA)"]
        AP["Admin Portal (Desktop-first)"]
    end

    subgraph "Next.js Modular Monolith"
        UI["App Router: (employee) / (admin) / api/v1"]
        MOD["14 Domain Modules (service + dto + schema + rules)"]
        AUTHZ["RBAC + Org-Scope Policy Engine"]
        UI --> AUTHZ --> MOD
    end

    subgraph "Infrastructure (Docker Compose)"
        PG[("PostgreSQL 16 + unaccent/pg_trgm")]
        RD[("Redis + BullMQ Worker")]
        S3[("MinIO / S3 Private Storage")]
    end

    EP --> UI
    AP --> UI
    MOD --> PG
    MOD --> RD
    MOD --> S3
```

## Lộ trình 8 Phase & Kế hoạch chi tiết

Mỗi phase là một gói bàn giao độc lập, có migration, unit/integration/auth tests, lint, typecheck và production build pass trước khi sang phase kế tiếp.

| Phase | Tên Phase | Module / File trọng tâm | Kế hoạch TDD chi tiết |
|---|---|---|---|
| **Phase 0** | Repository Foundation & Infra | Next.js App Router, Tailwind + Industrial Clarity tokens, `docker-compose.yml` (Postgres/Redis/MinIO), Prisma init, Env validation, Pino logger, Health APIs, CI scripts | [2026-12-29-phase-0-1-foundation-auth-rbac.md](file:///d:/out%20source/assistants-hub/docs/superpowers/plans/2026-12-29-phase-0-1-foundation-auth-rbac.md) |
| **Phase 1** | Auth, Users, Org & RBAC+Scope | `modules/auth`, `modules/users`, `modules/organization`, `server/authorization`, Dual Auth Adapter, CSV Import Preview/Commit, Seed 2 nhà máy & 40 nhân viên giả lập | [2026-12-29-phase-0-1-foundation-auth-rbac.md](file:///d:/out%20source/assistants-hub/docs/superpowers/plans/2026-12-29-phase-0-1-foundation-auth-rbac.md) |
| **Phase 2** | Employee Portal Shell & Search | `app/(employee)/*`, Mobile Bottom Nav (360px+), Home sections, Vietnamese `unaccent`+`pg_trgm` Search, `modules/integrations` (Chấm công/Báo cơm shortcuts) | Lập sau khi hoàn tất Phase 1 |
| **Phase 3** | Knowledge Base & Versioning | `modules/content`, `modules/workflow`, Tiptap ProseMirror JSON editor + Mobile preview, Immutable `ContentVersion`, Side-by-Side Diff, Separation of Duties | Lập sau khi hoàn tất Phase 2 |
| **Phase 4** | Private Document & Form Center | `modules/documents`, `server/storage` (MinIO/S3, allowlist, magic bytes, SHA-256, signed download URL), Employee Form Library | Lập sau khi hoàn tất Phase 3 |
| **Phase 5** | Announcements & Audience Fan-out | `modules/announcements`, `modules/audiences`, `server/queue` (BullMQ chunked snapshot + scheduler), 4-step Publish Wizard | Lập sau khi hoàn tất Phase 4 |
| **Phase 6** | Notifications & Read/Ack Reports | `modules/notifications`, `modules/acknowledgements`, Sticky Ack Stamp Bar, Org-Snapshot Reports & Permissioned CSV/XLSX Export | Lập sau khi hoàn tất Phase 5 |
| **Phase 7** | FAQ, Feedback & Admin Dashboard | `modules/faq`, `modules/feedback`, `modules/audit`, Scoped Admin Dashboard, Expiry Reminders, Append-only Audit Viewer | Lập sau khi hoàn tất Phase 6 |
| **Phase 8** | PWA, Hardening & Pilot | Web App Manifest, Network-first Service Worker, OWASP/IDOR full suite, 7.000-recipient Load Test, Backup/Restore & Pilot Checklist | Lập sau khi hoàn tất Phase 7 |

## Ràng buộc Toàn cục (Global Constraints)
- Tuyệt đối không xây dựng chức năng chấm công, tính công/lương hoặc báo cơm/suất ăn.
- Published versions (`ContentVersion`, `AnnouncementVersion`, `DocumentVersion`) bất biến sau khi phát hành.
- Tách biệt `VIEWED` và `ACKNOWLEDGED`; cấm nhận `userId` từ client payload.
- Mọi query/action/API/file download phải qua `authorize(session, permission, scope)` phía server.
- Không dùng dữ liệu cá nhân thật trong seed hoặc test.
- Mọi lệnh kiểm chứng phải pass trước khi chốt phase: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`.
