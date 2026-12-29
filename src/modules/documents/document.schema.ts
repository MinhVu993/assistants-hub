import { z } from "zod";
import { ContentVersionStatus } from "@prisma/client";

export const listDocumentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(200).optional(),
  categoryId: z.string().trim().min(1).optional(),
});

export const listAdminDocumentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(200).optional(),
  categoryId: z.string().trim().min(1).optional(),
  status: z.nativeEnum(ContentVersionStatus).optional(),
});

export const presignUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(150),
  fileSize: z.number().int().positive(),
});

export const createDocumentSchema = z.object({
  documentCode: z.string().trim().min(2).max(64),
  title: z.string().trim().min(2).max(255),
  description: z.string().trim().max(2000).optional().nullable(),
  categoryId: z.string().trim().min(1),
  ownerDepartmentId: z.string().trim().min(1).optional().nullable(),
  linkedContentId: z.string().trim().min(1).optional().nullable(),
  isSensitive: z.boolean().default(false),
});

export const createDocumentVersionSchema = z.object({
  versionLabel: z.string().trim().min(1).max(50),
  storageKey: z
    .string()
    .trim()
    .regex(
      /^documents\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(pdf|docx|xlsx|png|jpg|jpeg)$/,
      "storageKey phải được tạo từ API presign-upload",
    ),
  originalFileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(150),
  fileSize: z.number().int().positive(),
  checksum: z.string().trim().min(16).max(128),
  effectiveFrom: z.coerce.date(),
  effectiveUntil: z.coerce.date().optional().nullable(),
  changeSummary: z.string().trim().min(1).max(1000),
});

export const publishDocumentBodySchema = z.object({
  versionId: z.string().trim().min(1),
});

export const downloadUrlBodySchema = z.object({
  versionId: z.string().trim().min(1).optional(),
});

export type ListDocumentsQuery = z.infer<typeof listDocumentsQuerySchema>;
export type ListAdminDocumentsQuery = z.infer<typeof listAdminDocumentsQuerySchema>;
export type PresignUploadInput = z.infer<typeof presignUploadSchema>;
export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type CreateDocumentVersionInput = z.infer<typeof createDocumentVersionSchema>;
export type PublishDocumentBody = z.infer<typeof publishDocumentBodySchema>;
export type DownloadUrlBody = z.infer<typeof downloadUrlBodySchema>;
