# Architecture Overview

## 1. System Topology

Factory Employee Information Hub is a modular monolith built on **Next.js 15 App Router** with **PostgreSQL (Prisma)** as the primary system of record.

```text
[Employee Mobile/Desktop PWA]   [Admin Console]
             \                       /
              v                     v
     +---------------------------------------+
     |   Next.js 15 App Router (SSR + API)   |
     |  - Security Headers (OWASP)           |
     |  - Session Auth (HttpOnly Cookies)    |
     |  - Policy Engine (RBAC + Org ABAC)    |
     +---------------------------------------+
          |              |               |
          v              v               v
   [PostgreSQL 16]  [Object Storage]  [Structured Logs]
   (Prisma ORM)     (Local / S3)      (Pino JSON)
```

## 2. Layer Boundaries

- **Presentation (`src/app/(employee)`, `src/app/(admin)`, `src/components`):**
  - Employee Portal: Mobile-first shell with Home, Knowledge Base, Announcements, Forms/Documents, FAQ, Feedback, Applications, and Notifications.
  - Admin Console: Governed workspace with Dashboard, Content Management & Version Diff, Announcements & Read-Receipt Reports, Document Repository, User Management & CSV Import, and Audit Logs.
- **API Layer (`src/app/api/v1/**`, `src/app/api/health/**`):**
  - RESTful JSON endpoints with Zod request validation, standardized error envelopes, and server-side authorization checks.
  - Health probes: `/api/health/live` and `/api/health/ready`.
- **Domain & Service Layer (`src/modules/**`):**
  - `content`: Versioned content lifecycle (`DRAFT -> IN_REVIEW -> APPROVED -> PUBLISHED -> SUPERSEDED/EXPIRED/WITHDRAWN`), immutability enforcement, and line-level version diffing.
  - `announcements`: Targeted announcements, audience preview, fanout idempotency, read receipts, and mandatory acknowledgements.
  - `audiences`: Organizational scope resolution (`COMPANY`, `FACTORY`, `DIVISION`, `DEPARTMENT`, `SECTION`, `LINE`, `specificUserId`).
  - `acknowledgements`: Self-only acknowledgement recording.
  - `documents`: Versioned document/form management, file validation, and presigned download authorization.
  - `feedback`: Employee feedback tickets with strict owner/manager IDOR protection.
  - `users`: User management and two-step (`preview` / `commit`) CSV import.
  - `audit`: Append-only audit log recording for sensitive and administrative actions.
- **Server Infrastructure (`src/server/**`):**
  - `auth`: Pluggable adapters (`mock`, `employee_code`, `oidc`) and signed HttpOnly session cookies.
  - `authorization`: `evaluateAccess`, `requireAccess`, `assertNotSelfApproval`, `assertSelfActionOnly`.
  - `storage`: File validation and local/S3 object storage abstraction.
  - `search`: Vietnamese diacritic-insensitive search normalization.
  - `queue`: Idempotent announcement fanout helpers.

## 3. Security & PWA Design

- **OWASP HTTP Headers** (`next.config.ts`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **Safe PWA Service Worker** (`public/sw.js`):
  - Strictly **network-first** for navigation requests.
  - **Never caches** `/api/*` or authenticated HTML responses.
  - Supports `CLEAR_CACHES` postMessage to purge static caches on logout.
- **Defense-in-Depth Authorization**:
  - Every admin and sensitive endpoint enforces `requireAccess(actor, permission, targetScope)`.
  - Separation of duties: creators cannot self-approve (`assertNotSelfApproval`), and acknowledgements are strictly self-only (`assertSelfActionOnly`).
