# Role & Permission Matrix

Access control combines **RBAC** (role-to-permission grants) with **ABAC Organizational Scoping** (`COMPANY`, `FACTORY`, `DIVISION`, `DEPARTMENT`, `SECTION`, `LINE`). An actor must be `ACTIVE`, hold the required permission, and hold a scope covering the target resource.

## 1. Permission Catalog (`src/server/authorization/permissions.ts`)

| Permission Code | Description |
| --- | --- |
| `content:read` | Read published knowledge base articles and policies |
| `content:create` | Create new draft content items |
| `content:edit_draft` | Edit content versions in `DRAFT` or `CHANGES_REQUESTED` status |
| `content:submit_review` | Submit a draft content version for approval |
| `content:approve` | Approve or request changes on `IN_REVIEW` content (non-self only) |
| `content:publish` | Publish `APPROVED` content versions |
| `announcement:create` | Create draft announcements |
| `announcement:publish` | Publish approved announcements within actor's org scope |
| `announcement:publish_company_wide` | Target `COMPANY`-wide announcements |
| `audience:manage` | Manage saved audience rules |
| `document:upload` | Upload new documents and document versions |
| `document:download_sensitive` | Download documents marked as sensitive/restricted |
| `report:view` | View announcement read-receipt and acknowledgement reports |
| `report:export` | Export compliance reports |
| `feedback:manage` | View and respond to employee feedback tickets across scope |
| `user:manage` | Create, update, lock/unlock user accounts and role assignments |
| `user:import` | Run CSV user import preview and commit |
| `org:manage` | Manage factory/division/department/section/line hierarchy |
| `integration:manage` | Manage external application links and integrations |
| `audit:read` | View immutable audit logs |

## 2. Standard Role Matrix

| Role | Typical Scope | Key Permissions | Restrictions |
| --- | --- | --- | --- |
| `EMPLOYEE` | Own Department / Line | `content:read` | Cannot access admin routes; can only view own feedback tickets and acknowledge for self |
| `CONTENT_CONTRIBUTOR` | Department / Factory | `content:read`, `content:create`, `content:edit_draft`, `content:submit_review`, `announcement:create`, `document:upload` | Cannot approve or publish; restricted to assigned org scope |
| `CONTENT_APPROVER` | Factory / Company | `content:read`, `content:approve`, `report:view` | Cannot self-approve own content (`assertNotSelfApproval`); restricted to assigned org scope |
| `CONTENT_PUBLISHER` | Factory / Company | `content:read`, `content:publish`, `announcement:publish`, `report:view`, `report:export` | Cannot publish unapproved `DRAFT` content; company-wide targeting requires `COMPANY` scope + `announcement:publish_company_wide` |
| `FEEDBACK_MANAGER` | Factory / Company | `content:read`, `feedback:manage`, `report:view` | Cannot manage users or system settings |
| `SYSTEM_ADMIN` | Company | `user:manage`, `user:import`, `org:manage`, `integration:manage`, `audit:read` | **Least privilege:** Does NOT automatically hold `document:download_sensitive` unless explicitly granted |

## 3. Hard Security Invariants

1. **No IDOR on Feedback:** Employees can only access tickets where `ticket.createdById === session.userId`, unless they hold `feedback:manage`.
2. **No Self-Approval:** `assertNotSelfApproval(creatorId, actorId)` blocks any user from approving their own policy or content.
3. **No Spoofed Acknowledgements:** `assertSelfActionOnly(sessionUserId, targetUserId)` ensures acknowledgements are always recorded for the authenticated session user.
4. **Strict Content State Machine:** `DRAFT` cannot transition directly to `PUBLISHED`; it must pass through `IN_REVIEW` and `APPROVED`.
