import { z } from "zod";

export const scopeTypeSchema = z.enum([
  "COMPANY",
  "FACTORY",
  "DIVISION",
  "DEPARTMENT",
  "SECTION",
  "LINE",
]);

export const contentTypeSchema = z.enum([
  "POLICY",
  "GUIDE",
  "PROCEDURE",
  "FAQ",
  "PAGE",
  "OTHER",
]);

export const contentVersionStatusSchema = z.enum([
  "DRAFT",
  "IN_REVIEW",
  "CHANGES_REQUESTED",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
  "SUPERSEDED",
  "EXPIRED",
  "WITHDRAWN",
  "REJECTED",
]);

export const contentTargetSchema = z.object({
  scopeType: scopeTypeSchema,
  scopeId: z.string().trim().min(1).nullable().optional(),
});

export const structuredBodySchema = z.record(z.unknown());

export const createContentDraftSchema = z.object({
  contentCode: z.string().trim().min(2).max(64),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(160)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug chỉ gồm chữ thường, số và dấu gạch ngang"),
  contentType: contentTypeSchema,
  categoryId: z.string().trim().min(1),
  ownerDepartmentId: z.string().trim().min(1).nullable().optional(),
  title: z.string().trim().min(1).max(255),
  summary: z.string().trim().min(1).max(1000),
  bodyJson: structuredBodySchema,
  changeSummary: z.string().trim().max(500).default("Khởi tạo bản nháp đầu tiên"),
  effectiveFrom: z.coerce.date(),
  effectiveUntil: z.coerce.date().nullable().optional(),
  locale: z.string().trim().min(2).max(16).default("vi-VN"),
  targets: z.array(contentTargetSchema).optional(),
});

export const updateContentDraftSchema = z.object({
  versionId: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1).max(255).optional(),
  summary: z.string().trim().min(1).max(1000).optional(),
  bodyJson: structuredBodySchema.optional(),
  changeSummary: z.string().trim().max(500).optional(),
  effectiveFrom: z.coerce.date().optional(),
  effectiveUntil: z.coerce.date().nullable().optional(),
  categoryId: z.string().trim().min(1).optional(),
  ownerDepartmentId: z.string().trim().min(1).nullable().optional(),
  targets: z.array(contentTargetSchema).optional(),
  createNewRevision: z.boolean().optional(),
  versionBump: z.enum(["minor", "major"]).optional(),
});

export const listAdminContentQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(200).optional(),
  status: contentVersionStatusSchema.optional(),
  contentType: contentTypeSchema.optional(),
  categoryId: z.string().trim().min(1).optional(),
});

export const listKnowledgeQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(200).optional(),
  contentType: contentTypeSchema.optional(),
  categoryId: z.string().trim().min(1).optional(),
  categorySlug: z.string().trim().min(1).optional(),
});

export const submitReviewBodySchema = z.object({
  versionId: z.string().trim().min(1).optional(),
});

export const approveContentBodySchema = z.object({
  versionId: z.string().trim().min(1).optional(),
  comment: z.string().trim().max(1000).optional(),
});

export const publishContentBodySchema = z.object({
  versionId: z.string().trim().min(1).optional(),
});

export const compareVersionsQuerySchema = z.object({
  from: z.coerce.number().int().min(1),
  to: z.coerce.number().int().min(1),
});

export type CreateContentDraftInput = z.input<typeof createContentDraftSchema>;
export type UpdateContentDraftInput = z.infer<typeof updateContentDraftSchema>;
export type ListAdminContentQuery = z.infer<typeof listAdminContentQuerySchema>;
export type ListKnowledgeQuery = z.infer<typeof listKnowledgeQuerySchema>;
