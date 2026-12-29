# Test Plan

## 1. Automated Verification Strategy

Every release must pass four automated gates:

1. **Static Analysis (Lint):** `npm run lint`
2. **Type Safety:** `npm run typecheck` (`tsc --noEmit`)
3. **Unit & Security Test Suite:** `npm run test` (Vitest)
4. **Production Build:** `npm run build` (`next build`)

## 2. Mandatory 9-Case Authorization & IDOR Security Suite

Implemented in `tests/unit/security/mandatory-authz-suite.test.ts`, directly exercising the production policy engine, state machine, audience resolver, and feedback IDOR guard:

| # | Security Requirement | Verified Function | Expected Result |
| --- | --- | --- | --- |
| 1 | Employee A cannot access Employee B's feedback | `assertCanAccessFeedbackTicket` | Throws `ForbiddenError` |
| 2 | Employee cannot access Admin operations (`USER_MANAGE`, `AUDIT_READ`, `CONTENT_CREATE`) | `evaluateAccess` | `allowed: false` |
| 3 | Contributor in `DEPT-A` cannot edit `DEPT-B` content | `evaluateAccess` (`departmentId: "DEPT-B"`) | `allowed: false` |
| 4 | Approver in `FAC-01` cannot approve `FAC-02` content | `evaluateAccess` (`factoryId: "FAC-02"`) | `allowed: false` |
| 5 | Publisher cannot publish unapproved `DRAFT` content | `assertValidContentTransition("DRAFT", "PUBLISHED")` | Throws `InvalidStateTransitionError` |
| 6 | User outside target audience cannot access private announcement | `matchesAnyTargetRule` | Returns `false` |
| 7 | `SYSTEM_ADMIN` without `document:download_sensitive` is denied sensitive download | `evaluateAccess` | `allowed: false` |
| 8 | User cannot spoof `userId` to acknowledge on behalf of another user | `assertSelfActionOnly` | Throws `ForbiddenError` |
| 9 | Creator cannot self-approve their own `POLICY` | `assertNotSelfApproval` | Throws `ForbiddenError` |

## 3. Domain & Module Test Coverage

- **Authorization & Policy Engine:** RBAC permission checks, org scope matching (`COMPANY`, `FACTORY`, `DIVISION`, `DEPARTMENT`, `SECTION`, `LINE`), inactive/locked actor denial.
- **Content Lifecycle:** State transitions, immutability of published/approved versions, version label bumping, and line-level diffing.
- **Audience & Fanout:** Target rule matching, scope boundary enforcement, idempotency key generation, and chunking.
- **File Validation & Vietnamese Search:** Extension/MIME/size checks and diacritic-insensitive search normalization.
- **CSV User Import:** Preview validation and error reporting.
- **PWA Safety:** Verify `/sw.js` never caches `/api/*` or navigation HTML responses and purges static caches on `CLEAR_CACHES`.
