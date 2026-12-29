# Factory Employee Information Hub (Cổng Thông Tin Nội Bộ Nhà Máy)

An internal, mobile-first web portal and PWA for factory employees to read official policies, SOPs, forms, FAQs, and targeted announcements, submit feedback tickets, and acknowledge mandatory notices — paired with a governed Admin Console featuring RBAC/ABAC organizational scoping, multi-stage approval workflows, version diffing, and immutable audit logging.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, React 19, TypeScript)
- **Styling:** Tailwind CSS v4
- **Database:** PostgreSQL 16 + Prisma ORM 6
- **Validation:** Zod
- **Logging:** Pino (structured JSON logging)
- **Testing:** Vitest
- **PWA:** Web App Manifest (`/manifest.webmanifest`) + Safe Network-First Service Worker (`/sw.js`)

---

## Prerequisites

- Node.js 20+ and npm
- Docker & Docker Compose (for local PostgreSQL, Redis, and MinIO)

---

## Quick Start (Local Development)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` (or configure the variables below):

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/factory_hub?schema=public"
SESSION_SECRET="replace-with-a-strong-32-char-random-secret"
AUTH_PROVIDER="mock" # mock | employee_code | oidc
APP_URL="http://localhost:3000"
STORAGE_DRIVER="local" # local | s3
STORAGE_LOCAL_DIR="./storage"
```

### 3. Start local infrastructure with Docker Compose

```bash
docker compose up -d
```

### 4. Run database migrations and seed data

```bash
npm run db:migrate
npm run db:seed
```

### 5. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint checks |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run test` | Run Vitest unit and security test suite |
| `npm run db:migrate` | Run Prisma migrations (`prisma migrate dev`) |
| `npm run db:seed` | Seed initial org hierarchy, roles, permissions, and sample data |

---

## Test Suite

Run the full automated verification suite:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

This includes the **Mandatory 9-Case Authorization & IDOR Security Suite** (`tests/unit/security/mandatory-authz-suite.test.ts`). See [docs/TEST_PLAN.md](docs/TEST_PLAN.md) for details.

---

## Unprovisioned External Integrations

The following external integrations are architected behind adapter interfaces and require customer-specific credentials/provisioning before production cutover:

1. **Enterprise OIDC / SSO Provider** (`src/server/auth/adapters/oidc-adapter.ts`): Requires `OIDC_ISSUER_URL`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, and redirect URI registration.
2. **S3-Compatible Object Storage / MinIO** (`src/server/storage/object-storage.ts`): Production presigned upload/download URLs require `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_REGION`.
3. **HRIS / ERP Employee Sync**: Currently supported via validated CSV import (`preview` + `commit`); automated HRIS API sync is not yet provisioned.
4. **External Push / SMS / Email Notification Gateways**: Announcement fanout currently writes in-app notifications; external push/email/SMS channels require SMTP/FCM/SMS gateway credentials.
5. **Antivirus / Malware Scanning**: File validation enforces MIME/extension/size checks; ClamAV or cloud malware scanning is not yet provisioned.

---

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [Role & Permission Matrix](docs/ROLE_PERMISSION_MATRIX.md)
- [Test Plan](docs/TEST_PLAN.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
