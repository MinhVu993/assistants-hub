import "server-only";
import { ContentVersionStatus, Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { PERMISSIONS } from "@/server/authorization/permissions";
import {
  requireAccess,
  type ActorContext,
} from "@/server/authorization/policy-engine";
import {
  generatePrivateStorageKey,
  validateUploadMetadata,
} from "@/server/storage/file-validator";
import {
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
} from "@/server/storage/object-storage";
import { hasPrivateFile } from "@/server/storage/local-private-storage";
import type {
  CreateDocumentInput,
  CreateDocumentVersionInput,
  ListAdminDocumentsQuery,
  ListDocumentsQuery,
  PresignUploadInput,
} from "./document.schema";

export class DocumentNotFoundError extends Error {
  public readonly statusCode = 404;
  public readonly code = "DOCUMENT_NOT_FOUND";

  constructor(message = "Không tìm thấy tài liệu.") {
    super(message);
    this.name = "DocumentNotFoundError";
  }
}

export class DocumentConflictError extends Error {
  public readonly statusCode = 409;
  public readonly code = "DOCUMENT_CONFLICT";

  constructor(message: string) {
    super(message);
    this.name = "DocumentConflictError";
  }
}

export interface DocumentVersionDto {
  id: string;
  versionNumber: number;
  versionLabel: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  effectiveFrom: Date;
  effectiveUntil: Date | null;
  changeSummary: string;
  uploadedAt: Date;
  status: ContentVersionStatus;
  isExpired: boolean;
}

export interface DocumentSummaryDto {
  id: string;
  documentCode: string;
  title: string;
  description: string | null;
  categoryId: string;
  categoryName?: string;
  ownerDepartmentId: string | null;
  ownerDepartmentName?: string | null;
  linkedContentId: string | null;
  isSensitive: boolean;
  status: ContentVersionStatus;
  currentPublishedVersionId: string | null;
  createdAt: Date;
  updatedAt: Date;
  latestVersion: DocumentVersionDto | null;
}

export interface DocumentDetailDto extends DocumentSummaryDto {
  versions: DocumentVersionDto[];
}

export interface DocumentDownloadUrlDto {
  downloadUrl: string;
  expiresInSeconds: number;
  fileName: string;
  mimeType: string;
  fileSize: number;
  isExpired: boolean;
}

const PUBLIC_DOWNLOADABLE_STATUSES = new Set<ContentVersionStatus>([
  ContentVersionStatus.PUBLISHED,
  ContentVersionStatus.SUPERSEDED,
  ContentVersionStatus.EXPIRED,
]);

export function isDocumentVersionExpired(
  effectiveUntil: Date | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!effectiveUntil) {
    return false;
  }
  return effectiveUntil.getTime() < now.getTime();
}

function toVersionDto(v: {
  id: string;
  versionNumber: number;
  versionLabel: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  checksum: string;
  effectiveFrom: Date;
  effectiveUntil: Date | null;
  changeSummary: string;
  uploadedAt: Date;
  status: ContentVersionStatus;
}): DocumentVersionDto {
  return {
    id: v.id,
    versionNumber: v.versionNumber,
    versionLabel: v.versionLabel,
    originalFileName: v.originalFileName,
    mimeType: v.mimeType,
    fileSize: v.fileSize,
    checksum: v.checksum,
    effectiveFrom: v.effectiveFrom,
    effectiveUntil: v.effectiveUntil,
    changeSummary: v.changeSummary,
    uploadedAt: v.uploadedAt,
    status: v.status,
    isExpired: isDocumentVersionExpired(v.effectiveUntil),
  };
}

function canManageDocuments(actor: ActorContext): boolean {
  return (
    actor.status === "ACTIVE" &&
    (actor.permissions.includes(PERMISSIONS.DOCUMENT_UPLOAD) ||
      actor.permissions.includes(PERMISSIONS.CONTENT_PUBLISH))
  );
}

export async function listPublishedDocuments(
  query: ListDocumentsQuery,
  actor: ActorContext,
) {
  requireAccess(actor, PERMISSIONS.CONTENT_READ);

  const where: Prisma.DocumentWhereInput = {
    status: {
      in: [ContentVersionStatus.PUBLISHED, ContentVersionStatus.EXPIRED],
    },
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: "insensitive" } },
            { documentCode: { contains: query.search, mode: "insensitive" } },
            { description: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [total, docs] = await Promise.all([
    prisma.document.count({ where }),
    prisma.document.findMany({
      where,
      skip,
      take: query.pageSize,
      orderBy: { updatedAt: "desc" },
      include: {
        category: { select: { name: true } },
        ownerDepartment: { select: { name: true } },
        versions: {
          where: {
            status: {
              in: [
                ContentVersionStatus.PUBLISHED,
                ContentVersionStatus.SUPERSEDED,
                ContentVersionStatus.EXPIRED,
              ],
            },
          },
          orderBy: { versionNumber: "desc" },
          take: 1,
        },
      },
    }),
  ]);

  const items: DocumentSummaryDto[] = docs.map((doc) => ({
    id: doc.id,
    documentCode: doc.documentCode,
    title: doc.title,
    description: doc.description,
    categoryId: doc.categoryId,
    categoryName: doc.category.name,
    ownerDepartmentId: doc.ownerDepartmentId,
    ownerDepartmentName: doc.ownerDepartment?.name ?? null,
    linkedContentId: doc.linkedContentId,
    isSensitive: doc.isSensitive,
    status: doc.status,
    currentPublishedVersionId: doc.currentPublishedVersionId,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    latestVersion: doc.versions[0] ? toVersionDto(doc.versions[0]) : null,
  }));

  return {
    items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getDocumentDetail(
  documentId: string,
  actor: ActorContext,
): Promise<DocumentDetailDto> {
  requireAccess(actor, PERMISSIONS.CONTENT_READ);

  const isAdmin = canManageDocuments(actor);

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: {
      category: { select: { name: true } },
      ownerDepartment: { select: { name: true } },
      versions: {
        where: isAdmin
          ? undefined
          : {
              status: {
                in: [
                  ContentVersionStatus.PUBLISHED,
                  ContentVersionStatus.SUPERSEDED,
                  ContentVersionStatus.EXPIRED,
                ],
              },
            },
        orderBy: { versionNumber: "desc" },
      },
    },
  });

  if (!doc) {
    throw new DocumentNotFoundError();
  }

  if (!isAdmin && !PUBLIC_DOWNLOADABLE_STATUSES.has(doc.status)) {
    throw new DocumentNotFoundError();
  }

  const versionDtos = doc.versions.map(toVersionDto);

  return {
    id: doc.id,
    documentCode: doc.documentCode,
    title: doc.title,
    description: doc.description,
    categoryId: doc.categoryId,
    categoryName: doc.category.name,
    ownerDepartmentId: doc.ownerDepartmentId,
    ownerDepartmentName: doc.ownerDepartment?.name ?? null,
    linkedContentId: doc.linkedContentId,
    isSensitive: doc.isSensitive,
    status: doc.status,
    currentPublishedVersionId: doc.currentPublishedVersionId,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    latestVersion: versionDtos[0] ?? null,
    versions: versionDtos,
  };
}

export interface ResolvedAuthorizedDocumentFile extends DocumentDownloadUrlDto {
  storageKey: string;
}

export async function resolveAuthorizedDocumentFile(
  documentId: string,
  versionId: string | undefined,
  actor: ActorContext,
  requestId: string,
): Promise<ResolvedAuthorizedDocumentFile> {
  requireAccess(actor, PERMISSIONS.CONTENT_READ);

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
      },
    },
  });

  if (!doc) {
    throw new DocumentNotFoundError();
  }

  const isAdmin = canManageDocuments(actor);

  if (!isAdmin && !PUBLIC_DOWNLOADABLE_STATUSES.has(doc.status)) {
    throw new DocumentNotFoundError("Tài liệu chưa được xuất bản để tải xuống.");
  }

  if (doc.isSensitive) {
    requireAccess(actor, PERMISSIONS.DOCUMENT_DOWNLOAD_SENSITIVE);
  }

  const targetVersion = versionId
    ? doc.versions.find((v) => v.id === versionId)
    : doc.versions.find((v) => v.id === doc.currentPublishedVersionId) ??
      doc.versions.find((v) => PUBLIC_DOWNLOADABLE_STATUSES.has(v.status));

  if (!targetVersion) {
    throw new DocumentNotFoundError("Không tìm thấy phiên bản tài liệu phù hợp.");
  }

  if (!isAdmin && !PUBLIC_DOWNLOADABLE_STATUSES.has(targetVersion.status)) {
    throw new DocumentNotFoundError("Phiên bản tài liệu này không khả dụng để tải xuống.");
  }

  const expiresInSeconds = 60;
  const localExists = await hasPrivateFile(targetVersion.storageKey);
  const downloadUrl = localExists
    ? `/api/v1/documents/${encodeURIComponent(doc.id)}/preview?versionId=${encodeURIComponent(targetVersion.id)}&download=1`
    : createPresignedDownloadUrl({
        storageKey: targetVersion.storageKey,
        downloadFileName: targetVersion.originalFileName,
        expiresInSeconds,
      });

  const isExpired = isDocumentVersionExpired(targetVersion.effectiveUntil);

  await prisma.auditLog.create({
    data: {
      actorId: actor.userId,
      action: "DOCUMENT_DOWNLOAD",
      entityType: "Document",
      entityId: doc.id,
      afterJson: {
        documentCode: doc.documentCode,
        versionId: targetVersion.id,
        versionNumber: targetVersion.versionNumber,
        fileName: targetVersion.originalFileName,
        isSensitive: doc.isSensitive,
        isExpired,
      },
      requestId,
    },
  });

  return {
    storageKey: targetVersion.storageKey,
    downloadUrl,
    expiresInSeconds,
    fileName: targetVersion.originalFileName,
    mimeType: targetVersion.mimeType,
    fileSize: targetVersion.fileSize,
    isExpired,
  };
}

export async function requestDocumentDownloadUrl(
  documentId: string,
  versionId: string | undefined,
  actor: ActorContext,
  requestId: string,
): Promise<DocumentDownloadUrlDto> {
  const resolved = await resolveAuthorizedDocumentFile(
    documentId,
    versionId,
    actor,
    requestId,
  );
  return {
    downloadUrl: resolved.downloadUrl,
    expiresInSeconds: resolved.expiresInSeconds,
    fileName: resolved.fileName,
    mimeType: resolved.mimeType,
    fileSize: resolved.fileSize,
    isExpired: resolved.isExpired,
  };
}

export async function listAdminDocuments(
  query: ListAdminDocumentsQuery,
  actor: ActorContext,
) {
  requireAccess(actor, PERMISSIONS.DOCUMENT_UPLOAD);

  const where: Prisma.DocumentWhereInput = {
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: "insensitive" } },
            { documentCode: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;

  const [total, docs] = await Promise.all([
    prisma.document.count({ where }),
    prisma.document.findMany({
      where,
      skip,
      take: query.pageSize,
      orderBy: { updatedAt: "desc" },
      include: {
        category: { select: { name: true } },
        ownerDepartment: { select: { name: true } },
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
        },
      },
    }),
  ]);

  const items: DocumentSummaryDto[] = docs.map((doc) => ({
    id: doc.id,
    documentCode: doc.documentCode,
    title: doc.title,
    description: doc.description,
    categoryId: doc.categoryId,
    categoryName: doc.category.name,
    ownerDepartmentId: doc.ownerDepartmentId,
    ownerDepartmentName: doc.ownerDepartment?.name ?? null,
    linkedContentId: doc.linkedContentId,
    isSensitive: doc.isSensitive,
    status: doc.status,
    currentPublishedVersionId: doc.currentPublishedVersionId,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    latestVersion: doc.versions[0] ? toVersionDto(doc.versions[0]) : null,
  }));

  return {
    items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function createDocument(
  input: CreateDocumentInput,
  actor: ActorContext,
  requestId: string,
): Promise<DocumentSummaryDto> {
  requireAccess(actor, PERMISSIONS.DOCUMENT_UPLOAD);

  const existing = await prisma.document.findUnique({
    where: { documentCode: input.documentCode },
    select: { id: true },
  });

  if (existing) {
    throw new DocumentConflictError(
      `Mã tài liệu "${input.documentCode}" đã tồn tại.`,
    );
  }

  const created = await prisma.document.create({
    data: {
      documentCode: input.documentCode,
      title: input.title,
      description: input.description ?? null,
      categoryId: input.categoryId,
      ownerDepartmentId: input.ownerDepartmentId ?? null,
      linkedContentId: input.linkedContentId ?? null,
      isSensitive: input.isSensitive,
      status: ContentVersionStatus.DRAFT,
      createdById: actor.userId,
    },
    include: {
      category: { select: { name: true } },
      ownerDepartment: { select: { name: true } },
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actor.userId,
      action: "DOCUMENT_CREATE",
      entityType: "Document",
      entityId: created.id,
      afterJson: {
        documentCode: created.documentCode,
        title: created.title,
        isSensitive: created.isSensitive,
      },
      requestId,
    },
  });

  return {
    id: created.id,
    documentCode: created.documentCode,
    title: created.title,
    description: created.description,
    categoryId: created.categoryId,
    categoryName: created.category.name,
    ownerDepartmentId: created.ownerDepartmentId,
    ownerDepartmentName: created.ownerDepartment?.name ?? null,
    linkedContentId: created.linkedContentId,
    isSensitive: created.isSensitive,
    status: created.status,
    currentPublishedVersionId: created.currentPublishedVersionId,
    createdAt: created.createdAt,
    updatedAt: created.updatedAt,
    latestVersion: null,
  };
}

export async function addDocumentVersion(
  documentId: string,
  input: CreateDocumentVersionInput,
  actor: ActorContext,
  requestId: string,
): Promise<DocumentVersionDto> {
  requireAccess(actor, PERMISSIONS.DOCUMENT_UPLOAD);

  validateUploadMetadata({
    fileName: input.originalFileName,
    mimeType: input.mimeType,
    fileSize: input.fileSize,
  });

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
      },
    },
  });

  if (!doc) {
    throw new DocumentNotFoundError();
  }

  const nextVersionNumber = (doc.versions[0]?.versionNumber ?? 0) + 1;

  const created = await prisma.documentVersion.create({
    data: {
      documentId: doc.id,
      versionNumber: nextVersionNumber,
      versionLabel: input.versionLabel,
      storageKey: input.storageKey,
      originalFileName: input.originalFileName,
      mimeType: input.mimeType,
      fileSize: input.fileSize,
      checksum: input.checksum,
      effectiveFrom: input.effectiveFrom,
      effectiveUntil: input.effectiveUntil ?? null,
      changeSummary: input.changeSummary,
      uploadedById: actor.userId,
      status: ContentVersionStatus.DRAFT,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actor.userId,
      action: "DOCUMENT_VERSION_CREATE",
      entityType: "DocumentVersion",
      entityId: created.id,
      afterJson: {
        documentId: doc.id,
        versionNumber: created.versionNumber,
        versionLabel: created.versionLabel,
        originalFileName: created.originalFileName,
        fileSize: created.fileSize,
      },
      requestId,
    },
  });

  return toVersionDto(created);
}

export async function publishDocumentVersion(
  documentId: string,
  versionId: string,
  actor: ActorContext,
  requestId: string,
): Promise<DocumentVersionDto> {
  requireAccess(actor, PERMISSIONS.CONTENT_PUBLISH);

  const result = await prisma.$transaction(async (tx) => {
    const doc = await tx.document.findUnique({
      where: { id: documentId },
      include: { versions: true },
    });

    if (!doc) {
      throw new DocumentNotFoundError();
    }

    const targetVersion = doc.versions.find((v) => v.id === versionId);
    if (!targetVersion) {
      throw new DocumentNotFoundError("Không tìm thấy phiên bản cần xuất bản.");
    }

    await tx.documentVersion.updateMany({
      where: {
        documentId: doc.id,
        status: ContentVersionStatus.PUBLISHED,
        id: { not: targetVersion.id },
      },
      data: {
        status: ContentVersionStatus.SUPERSEDED,
      },
    });

    const publishedVersion = await tx.documentVersion.update({
      where: { id: targetVersion.id },
      data: {
        status: ContentVersionStatus.PUBLISHED,
      },
    });

    await tx.document.update({
      where: { id: doc.id },
      data: {
        status: ContentVersionStatus.PUBLISHED,
        currentPublishedVersionId: publishedVersion.id,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.userId,
        action: "DOCUMENT_PUBLISH",
        entityType: "Document",
        entityId: doc.id,
        beforeJson: {
          previousStatus: doc.status,
          previousPublishedVersionId: doc.currentPublishedVersionId,
        },
        afterJson: {
          status: ContentVersionStatus.PUBLISHED,
          currentPublishedVersionId: publishedVersion.id,
          versionNumber: publishedVersion.versionNumber,
        },
        requestId,
      },
    });

    return publishedVersion;
  });

  return toVersionDto(result);
}

export async function createPresignedDocumentUpload(
  input: PresignUploadInput,
  actor: ActorContext,
) {
  requireAccess(actor, PERMISSIONS.DOCUMENT_UPLOAD);

  const validated = validateUploadMetadata({
    fileName: input.fileName,
    mimeType: input.mimeType,
    fileSize: input.fileSize,
  });

  const storageKey = generatePrivateStorageKey(validated.extension);
  const expiresInSeconds = 300;
  const uploadUrl = createPresignedUploadUrl({
    storageKey,
    contentType: validated.mimeType,
    expiresInSeconds,
  });

  return {
    uploadUrl,
    storageKey,
    expiresInSeconds,
    contentType: validated.mimeType,
  };
}
