import { z } from "zod";

export const scopeTypeSchema = z.enum([
  "COMPANY",
  "FACTORY",
  "DIVISION",
  "DEPARTMENT",
  "SECTION",
  "LINE",
]);

export const announcementPrioritySchema = z.enum([
  "NORMAL",
  "IMPORTANT",
  "URGENT",
]);

export const announcementStatusSchema = z.enum([
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
  "ARCHIVED",
  "CANCELLED",
]);

export const targetRuleSchema = z.object({
  scopeType: scopeTypeSchema,
  scopeId: z.string().trim().min(1).nullable().optional(),
  specificUserId: z.string().trim().min(1).nullable().optional(),
  audienceGroupId: z.string().trim().min(1).nullable().optional(),
});

export const createAnnouncementDraftSchema = z.object({
  announcementCode: z.string().trim().min(2).max(64).optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(160)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug phải chỉ gồm chữ thường, số và dấu gạch ngang")
    .optional(),
  title: z.string().trim().min(3).max(240),
  summary: z.string().trim().min(3).max(1000),
  bodyJson: z.unknown(),
  changeSummary: z.string().trim().min(1).max(500).default("Khởi tạo thông báo"),
  priority: announcementPrioritySchema.default("NORMAL"),
  displayFrom: z.coerce.date(),
  displayUntil: z.coerce.date().nullable().optional(),
  isPinned: z.boolean().default(false),
  requiresAck: z.boolean().default(false),
  ownerDepartmentId: z.string().trim().min(1).nullable().optional(),
  linkedDocumentId: z.string().trim().min(1).nullable().optional(),
  locale: z.string().trim().min(2).max(16).default("vi-VN"),
  targets: z.array(targetRuleSchema).min(1, "Cần ít nhất một đối tượng nhận thông báo"),
});

export const listEmployeeAnnouncementsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  priority: announcementPrioritySchema.optional(),
  pinnedOnly: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((v) => (typeof v === "string" ? v === "true" : v))
    .optional(),
});

export const listAdminAnnouncementsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  status: announcementStatusSchema.optional(),
  priority: announcementPrioritySchema.optional(),
});

export const previewAudienceBodySchema = z.object({
  targets: z.array(targetRuleSchema).min(1).optional(),
});

export const approveAnnouncementBodySchema = z.object({
  comment: z.string().trim().max(500).optional(),
});

export const publishAnnouncementBodySchema = z.object({
  comment: z.string().trim().max(500).optional(),
});

export type CreateAnnouncementDraftInput = z.infer<typeof createAnnouncementDraftSchema>;
export type ListEmployeeAnnouncementsQuery = z.infer<
  typeof listEmployeeAnnouncementsQuerySchema
>;
export type ListAdminAnnouncementsQuery = z.infer<
  typeof listAdminAnnouncementsQuerySchema
>;
export type PreviewAudienceBody = z.infer<typeof previewAudienceBodySchema>;
