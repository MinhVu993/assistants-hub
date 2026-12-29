import "server-only";
import type { ContentType, ContentVersionStatus, Prisma, ScopeType } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import {
  assertNotSelfApproval,
  evaluateAccess,
  ForbiddenError,
  requireAccess,
  type ActorContext,
} from "@/server/authorization/policy-engine";
import { PERMISSIONS } from "@/server/authorization/permissions";
import {
  assertValidContentTransition,
  assertVersionMutable,
  computeNextVersionLabel,
} from "@/modules/content/content-state-machine";
import {
  compareContentVersions,
  extractPlainTextFromBodyJson,
} from "@/modules/content/content-diff";
import {
  matchesNormalizedQuery,
  normalizeVietnameseSearchText,
} from "@/server/search/vietnamese";
import { recordAuditLog } from "@/modules/audit/audit.service";
import type {
  CreateContentDraftInput,
  ListAdminContentQuery,
  ListKnowledgeQuery,
  UpdateContentDraftInput,
} from "./content.schema";

export class ContentNotFoundError extends Error {
  readonly statusCode = 404;
  readonly code = "NOT_FOUND";

  constructor(message = "Không tìm thấy nội dung yêu cầu.") {
    super(message);
    this.name = "ContentNotFoundError";
  }
}

export interface ContentTargetLike {
  scopeType: ScopeType;
  scopeId: string | null;
}

export interface EmployeeOrgProfile {
  factoryId?: string | null;
  divisionId?: string | null;
  departmentId?: string | null;
  sectionId?: string | null;
  lineId?: string | null;
}

export function isContentVisibleToProfile(
  targets: readonly ContentTargetLike[],
  profile: EmployeeOrgProfile | null | undefined,
): boolean {
  if (targets.length === 0) {
    return true;
  }

  if (targets.some((target) => target.scopeType === "COMPANY")) {
    return true;
  }

  if (!profile) {
    return false;
  }

  return targets.some((target) => {
    if (!target.scopeId) {
      return false;
    }

    switch (target.scopeType) {
      case "FACTORY":
        return profile.factoryId === target.scopeId;
      case "DIVISION":
        return profile.divisionId === target.scopeId;
      case "DEPARTMENT":
        return profile.departmentId === target.scopeId;
      case "SECTION":
        return profile.sectionId === target.scopeId;
      case "LINE":
        return profile.lineId === target.scopeId;
      default:
        return false;
    }
  });
}

function buildPlainTextSearch(
  title: string,
  summary: string,
  bodyJson: unknown,
): string {
  const bodyText = extractPlainTextFromBodyJson(bodyJson);
  return normalizeVietnameseSearchText([title, summary, bodyText].join(" "));
}

function requireAdminContentAccess(actor: ActorContext): void {
  const canCreate = evaluateAccess(actor, PERMISSIONS.CONTENT_CREATE).allowed;
  const canApprove = evaluateAccess(actor, PERMISSIONS.CONTENT_APPROVE).allowed;
  const canPublish = evaluateAccess(actor, PERMISSIONS.CONTENT_PUBLISH).allowed;
  const canEdit = evaluateAccess(actor, PERMISSIONS.CONTENT_EDIT_DRAFT).allowed;

  if (!canCreate && !canApprove && !canPublish && !canEdit) {
    throw new ForbiddenError("Bạn không có quyền truy cập quản trị nội dung.");
  }
}

export async function listAdminContent(
  query: ListAdminContentQuery,
  actor: ActorContext,
) {
  requireAdminContentAccess(actor);

  const where: Prisma.ContentWhereInput = {};
  if (query.status) {
    where.status = query.status;
  }
  if (query.contentType) {
    where.contentType = query.contentType;
  }
  if (query.categoryId) {
    where.categoryId = query.categoryId;
  }

  const normalizedSearch = query.search
    ? normalizeVietnameseSearchText(query.search)
    : "";

  if (normalizedSearch) {
    where.OR = [
      { contentCode: { contains: query.search, mode: "insensitive" } },
      { slug: { contains: query.search, mode: "insensitive" } },
      {
        versions: {
          some: {
            OR: [
              { plainTextSearch: { contains: normalizedSearch } },
              { title: { contains: query.search, mode: "insensitive" } },
            ],
          },
        },
      },
    ];
  }

  const page = Math.max(1, query.page);
  const pageSize = Math.min(50, Math.max(1, query.pageSize));
  const skip = (page - 1) * pageSize;

  const [total, items] = await Promise.all([
    prisma.content.count({ where }),
    prisma.content.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: { updatedAt: "desc" },
      include: {
        category: {
          select: { id: true, code: true, name: true, slug: true },
        },
        ownerDepartment: {
          select: { id: true, code: true, name: true },
        },
        targets: {
          select: { id: true, scopeType: true, scopeId: true },
        },
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
          select: {
            id: true,
            versionNumber: true,
            versionLabel: true,
            title: true,
            summary: true,
            status: true,
            effectiveFrom: true,
            effectiveUntil: true,
            createdAt: true,
            publishedAt: true,
          },
        },
      },
    }),
  ]);

  return {
    items: items.map((item) => ({
      id: item.id,
      contentCode: item.contentCode,
      slug: item.slug,
      contentType: item.contentType,
      status: item.status,
      currentPublishedVersionId: item.currentPublishedVersionId,
      category: item.category,
      ownerDepartment: item.ownerDepartment,
      targets: item.targets,
      latestVersion: item.versions[0] ?? null,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function getAdminContentById(
  contentId: string,
  actor: ActorContext,
) {
  requireAdminContentAccess(actor);

  const content = await prisma.content.findUnique({
    where: { id: contentId },
    include: {
      category: {
        select: { id: true, code: true, name: true, slug: true },
      },
      ownerDepartment: {
        select: { id: true, code: true, name: true },
      },
      targets: {
        select: { id: true, scopeType: true, scopeId: true },
      },
      versions: {
        orderBy: { versionNumber: "desc" },
      },
    },
  });

  if (!content) {
    throw new ContentNotFoundError();
  }

  return content;
}

export async function createContentDraft(
  input: CreateContentDraftInput,
  actor: ActorContext,
  requestId: string,
) {
  requireAccess(actor, PERMISSIONS.CONTENT_CREATE);

  const plainTextSearch = buildPlainTextSearch(
    input.title,
    input.summary,
    input.bodyJson,
  );

  const created = await prisma.$transaction(async (tx) => {
    const content = await tx.content.create({
      data: {
        contentCode: input.contentCode,
        slug: input.slug,
        contentType: input.contentType as ContentType,
        categoryId: input.categoryId,
        ownerDepartmentId: input.ownerDepartmentId ?? null,
        status: "DRAFT",
        createdById: actor.userId,
        ...(input.targets && input.targets.length > 0
          ? {
              targets: {
                create: input.targets.map((target) => ({
                  scopeType: target.scopeType,
                  scopeId: target.scopeId ?? null,
                })),
              },
            }
          : {}),
        versions: {
          create: {
            versionNumber: 1,
            versionLabel: "1.0",
            title: input.title,
            summary: input.summary,
            bodyJson: input.bodyJson as Prisma.InputJsonValue,
            plainTextSearch,
            changeSummary: input.changeSummary ?? "Khởi tạo bản nháp đầu tiên",
            effectiveFrom: input.effectiveFrom,
            effectiveUntil: input.effectiveUntil ?? null,
            locale: input.locale ?? "vi-VN",
            status: "DRAFT",
            createdById: actor.userId,
          },
        },
      },
      include: {
        targets: true,
        versions: {
          orderBy: { versionNumber: "desc" },
        },
      },
    });

    await recordAuditLog(
      {
        actorId: actor.userId,
        action: "CONTENT_DRAFT_CREATED",
        entityType: "Content",
        entityId: content.id,
        afterJson: {
          contentCode: content.contentCode,
          slug: content.slug,
          contentType: content.contentType,
          versionId: content.versions[0]?.id,
          versionLabel: content.versions[0]?.versionLabel,
        },
        requestId,
      },
      tx,
    );

    return content;
  });

  return created;
}

export async function updateContentDraft(
  contentId: string,
  input: UpdateContentDraftInput,
  actor: ActorContext,
  requestId: string,
) {
  requireAccess(actor, PERMISSIONS.CONTENT_EDIT_DRAFT);

  const content = await prisma.content.findUnique({
    where: { id: contentId },
    select: {
      id: true,
      categoryId: true,
      ownerDepartmentId: true,
      status: true,
    },
  });

  if (!content) {
    throw new ContentNotFoundError();
  }

  const version = input.versionId
    ? await prisma.contentVersion.findFirst({
        where: { id: input.versionId, contentId },
      })
    : await prisma.contentVersion.findFirst({
        where: { contentId },
        orderBy: { versionNumber: "desc" },
      });

  if (!version) {
    throw new ContentNotFoundError("Không tìm thấy phiên bản nội dung.");
  }

  assertVersionMutable(version.status);

  const nextTitle = input.title ?? version.title;
  const nextSummary = input.summary ?? version.summary;
  const nextBodyJson = input.bodyJson ?? version.bodyJson;
  const plainTextSearch = buildPlainTextSearch(
    nextTitle,
    nextSummary,
    nextBodyJson,
  );

  const updated = await prisma.$transaction(async (tx) => {
    if (
      input.categoryId !== undefined ||
      input.ownerDepartmentId !== undefined ||
      input.targets !== undefined
    ) {
      await tx.content.update({
        where: { id: contentId },
        data: {
          ...(input.categoryId !== undefined
            ? { categoryId: input.categoryId }
            : {}),
          ...(input.ownerDepartmentId !== undefined
            ? { ownerDepartmentId: input.ownerDepartmentId }
            : {}),
          ...(input.targets !== undefined
            ? {
                targets: {
                  deleteMany: {},
                  create: input.targets.map((target) => ({
                    scopeType: target.scopeType,
                    scopeId: target.scopeId ?? null,
                  })),
                },
              }
            : {}),
        },
      });
    }

    const updatedVersion = await tx.contentVersion.update({
      where: { id: version.id },
      data: {
        title: nextTitle,
        summary: nextSummary,
        bodyJson: nextBodyJson as Prisma.InputJsonValue,
        plainTextSearch,
        ...(input.changeSummary !== undefined
          ? { changeSummary: input.changeSummary }
          : {}),
        ...(input.effectiveFrom !== undefined
          ? { effectiveFrom: input.effectiveFrom }
          : {}),
        ...(input.effectiveUntil !== undefined
          ? { effectiveUntil: input.effectiveUntil }
          : {}),
      },
    });

    await recordAuditLog(
      {
        actorId: actor.userId,
        action: "CONTENT_DRAFT_UPDATED",
        entityType: "ContentVersion",
        entityId: version.id,
        beforeJson: {
          title: version.title,
          summary: version.summary,
          status: version.status,
        },
        afterJson: {
          title: updatedVersion.title,
          summary: updatedVersion.summary,
          status: updatedVersion.status,
        },
        requestId,
      },
      tx,
    );

    return updatedVersion;
  });

  return updated;
}

export async function createDraftRevision(
  contentId: string,
  input: UpdateContentDraftInput,
  actor: ActorContext,
  requestId: string,
) {
  requireAccess(actor, PERMISSIONS.CONTENT_EDIT_DRAFT);

  const latestVersion = await prisma.contentVersion.findFirst({
    where: { contentId },
    orderBy: { versionNumber: "desc" },
  });

  if (!latestVersion) {
    throw new ContentNotFoundError();
  }

  const nextVersionNumber = latestVersion.versionNumber + 1;
  const nextVersionLabel = computeNextVersionLabel(
    latestVersion.versionLabel,
    input.versionBump ?? "minor",
  );
  const nextTitle = input.title ?? latestVersion.title;
  const nextSummary = input.summary ?? latestVersion.summary;
  const nextBodyJson = input.bodyJson ?? latestVersion.bodyJson;
  const plainTextSearch = buildPlainTextSearch(
    nextTitle,
    nextSummary,
    nextBodyJson,
  );

  const created = await prisma.$transaction(async (tx) => {
    const newVersion = await tx.contentVersion.create({
      data: {
        contentId,
        versionNumber: nextVersionNumber,
        versionLabel: nextVersionLabel,
        title: nextTitle,
        summary: nextSummary,
        bodyJson: nextBodyJson as Prisma.InputJsonValue,
        plainTextSearch,
        changeSummary:
          input.changeSummary ?? `Tạo phiên bản sửa đổi ${nextVersionLabel}`,
        effectiveFrom: input.effectiveFrom ?? latestVersion.effectiveFrom,
        effectiveUntil:
          input.effectiveUntil !== undefined
            ? input.effectiveUntil
            : latestVersion.effectiveUntil,
        locale: latestVersion.locale,
        status: "DRAFT",
        createdById: actor.userId,
      },
    });

    await recordAuditLog(
      {
        actorId: actor.userId,
        action: "CONTENT_REVISION_CREATED",
        entityType: "ContentVersion",
        entityId: newVersion.id,
        afterJson: {
          contentId,
          versionNumber: newVersion.versionNumber,
          versionLabel: newVersion.versionLabel,
        },
        requestId,
      },
      tx,
    );

    return newVersion;
  });

  return created;
}

export async function submitContentForReview(
  contentId: string,
  versionId: string | undefined,
  actor: ActorContext,
  requestId: string,
) {
  requireAccess(actor, PERMISSIONS.CONTENT_SUBMIT_REVIEW);

  const content = await prisma.content.findUnique({
    where: { id: contentId },
    select: { id: true, currentPublishedVersionId: true, status: true },
  });

  if (!content) {
    throw new ContentNotFoundError();
  }

  const version = versionId
    ? await prisma.contentVersion.findFirst({
        where: { id: versionId, contentId },
      })
    : await prisma.contentVersion.findFirst({
        where: { contentId },
        orderBy: { versionNumber: "desc" },
      });

  if (!version) {
    throw new ContentNotFoundError("Không tìm thấy phiên bản nội dung.");
  }

  assertValidContentTransition(version.status, "IN_REVIEW");

  const updated = await prisma.$transaction(async (tx) => {
    const updatedVersion = await tx.contentVersion.update({
      where: { id: version.id },
      data: {
        status: "IN_REVIEW",
        submittedAt: new Date(),
      },
    });

    if (!content.currentPublishedVersionId) {
      await tx.content.update({
        where: { id: contentId },
        data: { status: "IN_REVIEW" },
      });
    }

    await tx.workflowAction.create({
      data: {
        entityType: "Content",
        entityId: contentId,
        versionId: version.id,
        actorId: actor.userId,
        action: "SUBMIT_REVIEW",
        fromState: version.status,
        toState: "IN_REVIEW",
      },
    });

    await recordAuditLog(
      {
        actorId: actor.userId,
        action: "CONTENT_SUBMITTED_FOR_REVIEW",
        entityType: "ContentVersion",
        entityId: version.id,
        beforeJson: { status: version.status },
        afterJson: { status: "IN_REVIEW" },
        requestId,
      },
      tx,
    );

    return updatedVersion;
  });

  return updated;
}

export async function approveContentVersion(
  contentId: string,
  versionId: string | undefined,
  comment: string | undefined,
  actor: ActorContext,
  requestId: string,
) {
  requireAccess(actor, PERMISSIONS.CONTENT_APPROVE);

  const content = await prisma.content.findUnique({
    where: { id: contentId },
    select: {
      id: true,
      contentType: true,
      currentPublishedVersionId: true,
      status: true,
    },
  });

  if (!content) {
    throw new ContentNotFoundError();
  }

  const version = versionId
    ? await prisma.contentVersion.findFirst({
        where: { id: versionId, contentId },
      })
    : await prisma.contentVersion.findFirst({
        where: { contentId },
        orderBy: { versionNumber: "desc" },
      });

  if (!version) {
    throw new ContentNotFoundError("Không tìm thấy phiên bản nội dung.");
  }

  if (content.contentType === "POLICY") {
    assertNotSelfApproval(version.createdById, actor.userId);
  }

  assertValidContentTransition(version.status, "APPROVED");

  const updated = await prisma.$transaction(async (tx) => {
    const updatedVersion = await tx.contentVersion.update({
      where: { id: version.id },
      data: {
        status: "APPROVED",
        approvedAt: new Date(),
        approvedById: actor.userId,
      },
    });

    if (!content.currentPublishedVersionId) {
      await tx.content.update({
        where: { id: contentId },
        data: { status: "APPROVED" },
      });
    }

    await tx.workflowAction.create({
      data: {
        entityType: "Content",
        entityId: contentId,
        versionId: version.id,
        actorId: actor.userId,
        action: "APPROVE",
        comment: comment ?? null,
        fromState: version.status,
        toState: "APPROVED",
      },
    });

    await recordAuditLog(
      {
        actorId: actor.userId,
        action: "CONTENT_APPROVED",
        entityType: "ContentVersion",
        entityId: version.id,
        beforeJson: { status: version.status },
        afterJson: { status: "APPROVED", comment: comment ?? null },
        requestId,
      },
      tx,
    );

    return updatedVersion;
  });

  return updated;
}

export async function publishContentVersion(
  contentId: string,
  versionId: string | undefined,
  actor: ActorContext,
  requestId: string,
) {
  requireAccess(actor, PERMISSIONS.CONTENT_PUBLISH);

  const content = await prisma.content.findUnique({
    where: { id: contentId },
    select: {
      id: true,
      currentPublishedVersionId: true,
      status: true,
    },
  });

  if (!content) {
    throw new ContentNotFoundError();
  }

  const version = versionId
    ? await prisma.contentVersion.findFirst({
        where: { id: versionId, contentId },
      })
    : await prisma.contentVersion.findFirst({
        where: { contentId },
        orderBy: { versionNumber: "desc" },
      });

  if (!version) {
    throw new ContentNotFoundError("Không tìm thấy phiên bản nội dung.");
  }

  assertValidContentTransition(version.status, "PUBLISHED");

  const published = await prisma.$transaction(async (tx) => {
    await tx.contentVersion.updateMany({
      where: {
        contentId,
        status: "PUBLISHED",
        id: { not: version.id },
      },
      data: {
        status: "SUPERSEDED",
      },
    });

    const publishedVersion = await tx.contentVersion.update({
      where: { id: version.id },
      data: {
        status: "PUBLISHED",
        publishedAt: new Date(),
        publishedById: actor.userId,
      },
    });

    await tx.content.update({
      where: { id: contentId },
      data: {
        currentPublishedVersionId: version.id,
        status: "PUBLISHED",
      },
    });

    await tx.workflowAction.create({
      data: {
        entityType: "Content",
        entityId: contentId,
        versionId: version.id,
        actorId: actor.userId,
        action: "PUBLISH",
        fromState: version.status,
        toState: "PUBLISHED",
      },
    });

    await recordAuditLog(
      {
        actorId: actor.userId,
        action: "CONTENT_PUBLISHED",
        entityType: "ContentVersion",
        entityId: version.id,
        beforeJson: {
          status: version.status,
          previousPublishedVersionId: content.currentPublishedVersionId,
        },
        afterJson: {
          status: "PUBLISHED",
          currentPublishedVersionId: version.id,
        },
        requestId,
      },
      tx,
    );

    return publishedVersion;
  });

  return published;
}

export async function compareContentVersionsById(
  contentId: string,
  fromVersionNumber: number,
  toVersionNumber: number,
  actor: ActorContext,
) {
  requireAdminContentAccess(actor);

  const [fromVersion, toVersion] = await Promise.all([
    prisma.contentVersion.findUnique({
      where: {
        contentId_versionNumber: {
          contentId,
          versionNumber: fromVersionNumber,
        },
      },
    }),
    prisma.contentVersion.findUnique({
      where: {
        contentId_versionNumber: {
          contentId,
          versionNumber: toVersionNumber,
        },
      },
    }),
  ]);

  if (!fromVersion || !toVersion) {
    throw new ContentNotFoundError("Không tìm thấy phiên bản cần so sánh.");
  }

  const diff = compareContentVersions(fromVersion, toVersion);

  return {
    contentId,
    fromVersion: {
      id: fromVersion.id,
      versionNumber: fromVersion.versionNumber,
      versionLabel: fromVersion.versionLabel,
      status: fromVersion.status,
      title: fromVersion.title,
    },
    toVersion: {
      id: toVersion.id,
      versionNumber: toVersion.versionNumber,
      versionLabel: toVersion.versionLabel,
      status: toVersion.status,
      title: toVersion.title,
    },
    ...diff,
  };
}

export async function listPublishedKnowledge(
  userId: string,
  query: ListKnowledgeQuery,
) {
  const profile = await prisma.employeeProfile.findUnique({
    where: { userId },
    select: {
      factoryId: true,
      divisionId: true,
      departmentId: true,
      sectionId: true,
      lineId: true,
    },
  });

  const where: Prisma.ContentWhereInput = {
    status: "PUBLISHED",
    currentPublishedVersionId: { not: null },
    archivedAt: null,
  };

  if (query.contentType) {
    where.contentType = query.contentType;
  }
  if (query.categoryId) {
    where.categoryId = query.categoryId;
  }
  if (query.categorySlug) {
    where.category = { slug: query.categorySlug };
  }

  const contents = await prisma.content.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    include: {
      category: {
        select: { id: true, code: true, name: true, slug: true },
      },
      targets: {
        select: { scopeType: true, scopeId: true },
      },
      versions: {
        where: { status: "PUBLISHED" },
        orderBy: { versionNumber: "desc" },
        take: 1,
        select: {
          id: true,
          versionNumber: true,
          versionLabel: true,
          title: true,
          summary: true,
          plainTextSearch: true,
          effectiveFrom: true,
          effectiveUntil: true,
          publishedAt: true,
        },
      },
    },
  });

  const visibleItems = contents
    .filter((item) => isContentVisibleToProfile(item.targets, profile))
    .map((item) => {
      const currentVersion =
        item.versions.find((v) => v.id === item.currentPublishedVersionId) ??
        item.versions[0] ??
        null;
      return { item, currentVersion };
    })
    .filter(({ currentVersion }) => currentVersion !== null)
    .filter(({ item, currentVersion }) => {
      if (!query.search) {
        return true;
      }
      const haystack = [
        item.contentCode,
        item.category.name,
        currentVersion!.title,
        currentVersion!.summary,
        currentVersion!.plainTextSearch,
      ].join(" ");
      return matchesNormalizedQuery(haystack, query.search);
    });

  const page = Math.max(1, query.page);
  const pageSize = Math.min(50, Math.max(1, query.pageSize));
  const total = visibleItems.length;
  const start = (page - 1) * pageSize;
  const paged = visibleItems.slice(start, start + pageSize);

  return {
    items: paged.map(({ item, currentVersion }) => ({
      id: item.id,
      contentCode: item.contentCode,
      slug: item.slug,
      contentType: item.contentType,
      category: item.category,
      currentVersion: {
        id: currentVersion!.id,
        versionNumber: currentVersion!.versionNumber,
        versionLabel: currentVersion!.versionLabel,
        title: currentVersion!.title,
        summary: currentVersion!.summary,
        effectiveFrom: currentVersion!.effectiveFrom,
        effectiveUntil: currentVersion!.effectiveUntil,
        publishedAt: currentVersion!.publishedAt,
      },
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

const EMPLOYEE_VISIBLE_VERSION_STATUSES: ContentVersionStatus[] = [
  "PUBLISHED",
  "SUPERSEDED",
];

export async function getKnowledgeDetailBySlug(
  userId: string,
  slug: string,
  requestedVersionNumber?: number,
) {
  const [profile, content] = await Promise.all([
    prisma.employeeProfile.findUnique({
      where: { userId },
      select: {
        factoryId: true,
        divisionId: true,
        departmentId: true,
        sectionId: true,
        lineId: true,
      },
    }),
    prisma.content.findUnique({
      where: { slug },
      include: {
        category: {
          select: { id: true, code: true, name: true, slug: true },
        },
        ownerDepartment: {
          select: { id: true, code: true, name: true },
        },
        targets: {
          select: { scopeType: true, scopeId: true },
        },
        versions: {
          where: {
            status: { in: EMPLOYEE_VISIBLE_VERSION_STATUSES },
          },
          orderBy: { versionNumber: "desc" },
        },
      },
    }),
  ]);

  if (
    !content ||
    content.status !== "PUBLISHED" ||
    !content.currentPublishedVersionId ||
    content.archivedAt !== null
  ) {
    throw new ContentNotFoundError();
  }

  if (!isContentVisibleToProfile(content.targets, profile)) {
    throw new ForbiddenError("Bạn không có quyền xem nội dung này.");
  }

  const currentVersion =
    content.versions.find((v) => v.id === content.currentPublishedVersionId) ??
    content.versions.find((v) => v.status === "PUBLISHED") ??
    null;

  if (!currentVersion) {
    throw new ContentNotFoundError();
  }

  const activeVersion =
    requestedVersionNumber !== undefined
      ? content.versions.find((v) => v.versionNumber === requestedVersionNumber) ??
        null
      : currentVersion;

  if (!activeVersion) {
    throw new ContentNotFoundError("Không tìm thấy phiên bản được yêu cầu.");
  }

  return {
    id: content.id,
    contentCode: content.contentCode,
    slug: content.slug,
    contentType: content.contentType,
    category: content.category,
    ownerDepartment: content.ownerDepartment,
    currentVersion,
    activeVersion,
    isOutdated: activeVersion.id !== currentVersion.id,
    versions: content.versions.map((v) => ({
      id: v.id,
      versionNumber: v.versionNumber,
      versionLabel: v.versionLabel,
      title: v.title,
      changeSummary: v.changeSummary,
      status: v.status,
      effectiveFrom: v.effectiveFrom,
      effectiveUntil: v.effectiveUntil,
      publishedAt: v.publishedAt,
    })),
  };
}

export async function listKnowledgeVersions(
  userId: string,
  contentIdOrSlug: string,
) {
  const [profile, content] = await Promise.all([
    prisma.employeeProfile.findUnique({
      where: { userId },
      select: {
        factoryId: true,
        divisionId: true,
        departmentId: true,
        sectionId: true,
        lineId: true,
      },
    }),
    prisma.content.findFirst({
      where: {
        OR: [{ id: contentIdOrSlug }, { slug: contentIdOrSlug }],
      },
      include: {
        targets: {
          select: { scopeType: true, scopeId: true },
        },
        versions: {
          where: {
            status: { in: EMPLOYEE_VISIBLE_VERSION_STATUSES },
          },
          orderBy: { versionNumber: "desc" },
          select: {
            id: true,
            versionNumber: true,
            versionLabel: true,
            title: true,
            summary: true,
            changeSummary: true,
            status: true,
            effectiveFrom: true,
            effectiveUntil: true,
            publishedAt: true,
          },
        },
      },
    }),
  ]);

  if (!content || content.status !== "PUBLISHED" || content.archivedAt !== null) {
    throw new ContentNotFoundError();
  }

  if (!isContentVisibleToProfile(content.targets, profile)) {
    throw new ForbiddenError("Bạn không có quyền xem lịch sử phiên bản nội dung này.");
  }

  return {
    contentId: content.id,
    slug: content.slug,
    currentPublishedVersionId: content.currentPublishedVersionId,
    versions: content.versions,
  };
}
