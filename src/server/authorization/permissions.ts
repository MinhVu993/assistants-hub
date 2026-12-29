export const PERMISSIONS = {
  CONTENT_READ: "content:read",
  CONTENT_CREATE: "content:create",
  CONTENT_EDIT_DRAFT: "content:edit_draft",
  CONTENT_SUBMIT_REVIEW: "content:submit_review",
  CONTENT_APPROVE: "content:approve",
  CONTENT_PUBLISH: "content:publish",
  ANNOUNCEMENT_CREATE: "announcement:create",
  ANNOUNCEMENT_PUBLISH: "announcement:publish",
  ANNOUNCEMENT_PUBLISH_COMPANY_WIDE: "announcement:publish_company_wide",
  AUDIENCE_MANAGE: "audience:manage",
  DOCUMENT_UPLOAD: "document:upload",
  DOCUMENT_DOWNLOAD_SENSITIVE: "document:download_sensitive",
  REPORT_VIEW: "report:view",
  REPORT_EXPORT: "report:export",
  FEEDBACK_MANAGE: "feedback:manage",
  USER_MANAGE: "user:manage",
  USER_IMPORT: "user:import",
  ORG_MANAGE: "org:manage",
  INTEGRATION_MANAGE: "integration:manage",
  AUDIT_READ: "audit:read",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
