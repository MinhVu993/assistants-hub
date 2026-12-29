import { z } from "zod";

export const USER_SORT_FIELDS = [
  "createdAt",
  "employeeCode",
  "displayName",
  "status",
] as const;

export type UserSortField = (typeof USER_SORT_FIELDS)[number];

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(20).max(50).default(20),
  search: z.string().trim().max(120).optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "LOCKED"]).optional(),
  factoryCode: z.string().trim().max(64).optional(),
  departmentCode: z.string().trim().max(64).optional(),
  sortBy: z.enum(USER_SORT_FIELDS).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export const csvPreviewRequestSchema = z.object({
  csvText: z
    .string()
    .trim()
    .min(1, "Nội dung CSV không được để trống.")
    .max(5_000_000, "Tệp CSV vượt quá giới hạn kích thước cho phép (5MB)."),
});

export const csvImportValidRowSchema = z.object({
  rowNumber: z.number().int().min(2),
  action: z.enum(["CREATE", "UPDATE"]),
  employeeCode: z.string().trim().min(1).max(64),
  fullName: z.string().trim().min(1).max(160),
  email: z.string().trim().email().nullable(),
  factoryCode: z.string().trim().max(64).nullable(),
  divisionCode: z.string().trim().max(64).nullable(),
  departmentCode: z.string().trim().max(64).nullable(),
  sectionCode: z.string().trim().max(64).nullable(),
  lineCode: z.string().trim().max(64).nullable(),
  positionName: z.string().trim().max(120).nullable(),
  employmentStatus: z.string().trim().min(1).max(32),
});

export type CsvImportValidRow = z.infer<typeof csvImportValidRowSchema>;

export const csvCommitRequestSchema = z.object({
  rows: z
    .array(csvImportValidRowSchema)
    .min(1, "Cần ít nhất 1 dòng hợp lệ để thực hiện import.")
    .max(2000, "Mỗi lần import tối đa 2.000 dòng."),
});
