# Deployment Guide

## 1. Runtime Requirements

- **Node.js:** 20 LTS or newer
- **PostgreSQL:** 16+
- **Object Storage:** S3-compatible storage (MinIO / AWS S3) or persistent volume for local driver
- **Reverse Proxy / TLS:** Nginx, Caddy, or cloud load balancer terminating HTTPS (required for PWA Service Worker and `Secure` cookies)

## 2. Production Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | Yes | Set to `production` |
| `DATABASE_URL` | Yes | PostgreSQL connection string with TLS (`?sslmode=require`) |
| `SESSION_SECRET` | Yes | Minimum 32-character cryptographically random secret |
| `APP_URL` | Yes | Public HTTPS origin (e.g., `https://hub.factory.internal`) |
| `AUTH_PROVIDER` | Yes | `employee_code` or `oidc` (do NOT use `mock` in production) |
| `STORAGE_DRIVER` | Yes | `s3` (recommended) or `local` |
| `S3_ENDPOINT` | If `s3` | S3/MinIO endpoint URL |
| `S3_BUCKET` | If `s3` | Bucket name for documents/attachments |
| `S3_ACCESS_KEY_ID` | If `s3` | S3 access key |
| `S3_SECRET_ACCESS_KEY` | If `s3` | S3 secret key |
| `S3_REGION` | If `s3` | S3 region |
| `OIDC_ISSUER_URL` | If `oidc` | Enterprise IdP issuer URL |
| `OIDC_CLIENT_ID` | If `oidc` | OIDC client ID |
| `OIDC_CLIENT_SECRET` | If `oidc` | OIDC client secret |

## 3. Build & Release Steps

```bash
# 1. Install production + build dependencies
npm ci

# 2. Generate Prisma client and apply migrations
npx prisma generate
npx prisma migrate deploy

# 3. Build Next.js production bundle
npm run build

# 4. Start the server
npm run start
```

## 4. Health Checks & Monitoring

- **Liveness Probe:** `GET /api/health/live` — returns HTTP 200 when the Node.js process is responsive.
- **Readiness Probe:** `GET /api/health/ready` — verifies database connectivity before accepting traffic.
- **Logging:** Structured JSON logs emitted to `stdout` via Pino; collect with Fluent Bit / Vector / Loki.

## 5. Security Checklist Before Go-Live

- [ ] `AUTH_PROVIDER` is not set to `mock`.
- [ ] HTTPS is enforced at the ingress/reverse proxy; HSTS enabled.
- [ ] OWASP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) verified on responses.
- [ ] Database backups and point-in-time recovery (PITR) configured.
- [ ] S3 bucket is private (no public read); all downloads served via short-lived presigned URLs after server-side permission checks.
