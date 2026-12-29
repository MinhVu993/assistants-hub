import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { PERMISSIONS } from "@/server/authorization/permissions";
import {
  assertNotSelfApproval,
  ForbiddenError,
  requireAccess,
  type ActorContext,
} from "@/server/authorization/policy-engine";
import { recordAuditLog } from "@/modules/audit/audit.service";
import {
  assertTargetsWithinActorScope,
  buildFanoutIdempotencyKey,
  matchesAnyTargetRule,
  type TargetRuleInput,
} from "@/modules/audiences/audience-resolver";
import { executeRecipientSnapshotFanout } from "@/server/queue/announcement-fanout";
import {
  matchesNormalizedQuery,
  normalizeVietnameseSearchText,
} from "@/server/search/vietnamese";
import type {
  CreateAnnouncementDraftInput,
  ListAdminAnnouncementsQuery,
  ListEmployeeAnnouncementsQuery,
} from "./announcement.schema";

export class AnnouncementNotFoundError extends Error {
  public readonly statusCode = 404;
  public readonly code = "ANNOUNCEMENT_NOT_FOUND";

  constructor(message = "Không tìm thấy thông báo.") {
    super(message);
    this.name = "AnnouncementNotFoundError";
  }
}

export class AnnouncementStateError extends Error {
  public readonly statusCode = 409;
  public readonly code = "INVALID_ANNOUNCEMENT_STATE";

  constructor(message: string) {
    super(message);
    this.name = "AnnouncementStateError";
  }
}

function slugifyTitle(title: string): string {
  const base = normalizeVietnameseSearchText(title)
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);

  const suffix = Math.random().toString(36).slice(2, 8);
  return `${base || "thong-bao"}-${suffix}`;
}

function generateAnnouncementCode(): string {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `ANN-${ym}-${rand}`;
}

function extractPlainTextFromBody(bodyJson: unknown): string {
  if (typeof bodyJson === "string") {
    return bodyJson;
  }
  if (Array.isArray(bodyJson)) {
    return bodyJson.map(extractPlainTextFromBody).join(" ");
  }
  if (bodyJson !== null && typeof bodyJson === "object") {
    return Object.values(bodyJson as Record<string, unknown>)
      .map(extractPlainTextFromBody)
      .join(" ");
  }
  return "";
}

export async function listEmployeeAnnouncements(
  userId: string,
  query: ListEmployeeAnnouncementsQuery,
) {
  const now = new Date();

  const where: Prisma.AnnouncementWhereInput = {
    status: "PUBLISHED",
    displayFrom: { lte: now },
    OR: [{ displayUntil: null }, { displayUntil: { gte: now } }],
    recipients: {
      some: { userId },
    },
    ...(query.priority ? { priority: query.priority } : {}),
    ...(query.pinnedOnly ? { isPinned: true } : {}),
  };

  const rows = await prisma.announcement.findMany({
    where,
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
      },
      ownerDepartment: {
        select: { id: true, code: true, name: true },
      },
    },
    orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
  });

  const filtered = query.search
    ? rows.filter((ann) => {
        const latest = ann.versions[0];
        if (!latest) return false;
        const haystack = `${latest.title} ${latest.summary} ${latest.plainTextSearch}`;
        return matchesNormalizedQuery(haystack, query.search ?? "");
      })
    : rows;

  const total = filtered.length;
  const start = (query.page - 1) * query.pageSize;
  const paged = filtered.slice(start, start + query.pageSize);

  return {
    items: paged.map((ann) => {
      const latest = ann.versions[0];
      return {
        id: ann.id,
        announcementCode: ann.announcementCode,
        slug: ann.slug,
        priority: ann.priority,
        status: ann.status,
        isPinned: ann.isPinned,
        requiresAck: ann.requiresAck,
        displayFrom: ann.displayFrom,
        displayUntil: ann.displayUntil,
        publishedAt: ann.publishedAt,
        currentVersionNumber: ann.currentVersionNumber,
        ownerDepartment: ann.ownerDepartment,
        title: latest?.title ?? "",
        summary: latest?.summary ?? "",
      };
    }),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getEmployeeAnnouncementBySlug(userId: string, slug: string) {
  const now = new Date();

  const announcement = await prisma.announcement.findUnique({
    where: { slug },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
      },
      ownerDepartment: {
        select: { id: true, code: true, name: true },
      },
      linkedDocument: {
        select: {
          id: true,
          documentCode: true,
          title: true,
          versions: {
            where: { status: "PUBLISHED" },
            orderBy: { versionNumber: "desc" },
            take: 1,
            select: {
              id: true,
              versionLabel: true,
              originalFileName: true,
              mimeType: true,
            },
          },
        },
      },
      recipients: {
        where: { userId },
        take: 1,
      },
    },
  });

  if (!announcement) {
    throw new AnnouncementNotFoundError();
  }

  // Strict audience isolation: if the announcement exists but the user is not a recipient, return 403.
  if (announcement.recipients.length === 0) {
    throw new ForbiddenError("Bạn không nằm trong đối tượng nhận thông báo này.");
  }

  if (
    announcement.status !== "PUBLISHED" ||
    announcement.displayFrom > now ||
    (announcement.displayUntil !== null && announcement.displayUntil < now)
  ) {
    throw new AnnouncementNotFoundError("Thông báo hiện không khả dụng.");
  }

  const latest = announcement.versions[0];

  return {
    id: announcement.id,
    announcementCode: announcement.announcementCode,
    slug: announcement.slug,
    priority: announcement.priority,
    status: announcement.status,
    isPinned: announcement.isPinned,
    requiresAck: announcement.requiresAck,
    displayFrom: announcement.displayFrom,
    displayUntil: announcement.displayUntil,
    publishedAt: announcement.publishedAt,
    currentVersionNumber: announcement.currentVersionNumber,
    ownerDepartment: announcement.ownerDepartment,
    linkedDocument: announcement.linkedDocument
      ? {
          id: announcement.linkedDocument.id,
          documentCode: announcement.linkedDocument.documentCode,
          title: announcement.linkedDocument.title,
          version: announcement.linkedDocument.versions[0] ?? null,
        }
      : null,
    version: latest
      ? {
          id: latest.id,
          versionNumber: latest.versionNumber,
          title: latest.title,
          summary: latest.summary,
          bodyJson: latest.bodyJson,
          changeSummary: latest.changeSummary,
          locale: latest.locale,
          createdAt: latest.createdAt,
        }
      : null,
  };
}

export async function listAdminAnnouncements(
  query: ListAdminAnnouncementsQuery,
  actor: ActorContext,
) {
  requireAccess(actor, PERMISSIONS.ANNOUNCEMENT_CREATE);

  const where: Prisma.AnnouncementWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.priority ? { priority: query.priority } : {}),
  };

  const rows = await prisma.announcement.findMany({
    where,
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 1,
      },
      targets: true,
      _count: {
        select: { recipients: true },
      },
      createdBy: {
        select: { id: true, displayName: true, employeeCode: true },
      },
    },
    orderBy: [{ updatedAt: "desc" }],
  });

  const filtered = query.search
    ? rows.filter((ann) => {
        const latest = ann.versions[0];
        const haystack = `${ann.announcementCode} ${latest?.title ?? ""} ${latest?.summary ?? ""}`;
        return matchesNormalizedQuery(haystack, query.search ?? "");
      })
    : rows;

  const total = filtered.length;
  const start = (query.page - 1) * query.pageSize;
  const paged = filtered.slice(start, start + query.pageSize);

  return {
    items: paged.map((ann) => {
      const latest = ann.versions[0];
      return {
        id: ann.id,
        announcementCode: ann.announcementCode,
        slug: ann.slug,
        priority: ann.priority,
        status: ann.status,
        isPinned: ann.isPinned,
        requiresAck: ann.requiresAck,
        displayFrom: ann.displayFrom,
        displayUntil: ann.displayUntil,
        currentVersionNumber: ann.currentVersionNumber,
        recipientCount: ann._count.recipients,
        targetsCount: ann.targets.length,
        createdBy: ann.createdBy,
        title: latest?.title ?? "",
        summary: latest?.summary ?? "",
        publishedAt: ann.publishedAt,
        updatedAt: ann.updatedAt,
      };
    }),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function createAnnouncementDraft(
  input: CreateAnnouncementDraftInput,
  actor: ActorContext,
  requestId?: string,
) {
  requireAccess(actor, PERMISSIONS.ANNOUNCEMENT_CREATE);
  assertTargetsWithinActorScope(input.targets, actor);

  const announcementCode = input.announcementCode ?? generateAnnouncementCode();
  const slug = input.slug ?? slugifyTitle(input.title);
  const plainTextSearch = normalizeVietnameseSearchText(
    `${input.title} ${input.summary} ${extractPlainTextFromBody(input.bodyJson)}`,
  );

  return prisma.$transaction(async (tx) => {
    const created = await tx.announcement.create({
      data: {
        announcementCode,
        slug,
        priority: input.priority,
        status: "DRAFT",
        currentVersionNumber: 1,
        displayFrom: input.displayFrom,
        displayUntil: input.displayUntil ?? null,
        isPinned: input.isPinned,
        requiresAck: input.requiresAck,
        ownerDepartmentId: input.ownerDepartmentId ?? null,
        linkedDocumentId: input.linkedDocumentId ?? null,
        createdById: actor.userId,
        versions: {
          create: {
            versionNumber: 1,
            title: input.title,
            summary: input.summary,
            bodyJson: input.bodyJson as Prisma.InputJsonValue,
            plainTextSearch,
            changeSummary: input.changeSummary,
            locale: input.locale,
            createdById: actor.userId,
          },
        },
        targets: {
          create: input.targets.map((target) => ({
            audienceGroupId: target.audienceGroupId ?? null,
            scopeType: target.scopeType,
            scopeId: target.scopeId ?? null,
            specificUserId: target.specificUserId ?? null,
          })),
        },
      },
      include: {
        versions: true,
        targets: true,
      },
    });

    await recordAuditLog(
      {
        actorId: actor.userId,
        action: "ANNOUNCEMENT_CREATE_DRAFT",
        entityType: "Announcement",
        entityId: created.id,
        afterJson: {
          announcementCode: created.announcementCode,
          slug: created.slug,
          priority: created.priority,
          status: created.status,
          targetsCount: created.targets.length,
        },
        requestId,
      },
      tx,
    );

    return created;
  });
}

export async function previewAnnouncementAudience(
  announcementId: string,
  targetsOverride: TargetRuleInput[] | undefined,
  actor: ActorContext,
) {
  requireAccess(actor, PERMISSIONS.ANNOUNCEMENT_CREATE);

  const announcement = await prisma.announcement.findUnique({
    where: { id: announcementId },
    include: { targets: true },
  });

  if (!announcement) {
    throw new AnnouncementNotFoundError();
  }

  const effectiveTargets: TargetRuleInput[] =
    targetsOverride ??
    announcement.targets.map((t) => ({
      scopeType: t.scopeType,
      scopeId: t.scopeId,
      specificUserId: t.specificUserId,
    }));

  assertTargetsWithinActorScope(effectiveTargets, actor);

  const activeProfiles = await prisma.employeeProfile.findMany({
    where: {
      employmentStatus: "ACTIVE",
      user: { status: "ACTIVE" },
    },
    select: {
      userId: true,
      employeeCode: true,
      fullName: true,
      factoryId: true,
      divisionId: true,
      departmentId: true,
      sectionId: true,
      lineId: true,
      factory: { select: { code: true, name: true } },
      department: { select: { code: true, name: true } },
    },
  });

  const matched = activeProfiles.filter((profile) =>
    matchesAnyTargetRule(profile, effectiveTargets),
  );

  const byFactoryMap = new Map<string, number>();
  for (const profile of matched) {
    const key = profile.factory?.code ?? "UNASSIGNED";
    byFactoryMap.set(key, (byFactoryMap.get(key) ?? 0) + 1);
  }

  return {
    announcementId,
    totalMatched: matched.length,
    byFactory: Array.from(byFactoryMap.entries()).map(([factoryCode, count]) => ({
      factoryCode,
      count,
    })),
    sampleRecipients: matched.slice(0, 20).map((p) => ({
      userId: p.userId,
      employeeCode: p.employeeCode,
      fullName: p.fullName,
      factoryCode: p.factory?.code ?? null,
      departmentCode: p.department?.code ?? null,
    })),
  };
}

export async function approveAnnouncement(
  announcementId: string,
  actor: ActorContext,
  requestId?: string,
  comment?: string,
) {
  requireAccess(actor, PERMISSIONS.ANNOUNCEMENT_PUBLISH);

  const announcement = await prisma.announcement.findUnique({
    where: { id: announcementId },
    include: { targets: true },
  });

  if (!announcement) {
    throw new AnnouncementNotFoundError();
  }

  if (announcement.status !== "DRAFT" && announcement.status !== "IN_REVIEW") {
    throw new AnnouncementStateError(
      `Không thể phê duyệt thông báo đang ở trạng thái ${announcement.status}.`,
    );
  }

  if (announcement.priority === "IMPORTANT" || announcement.priority === "URGENT") {
    assertNotSelfApproval(announcement.createdById, actor.userId);
  }

  const fromState = announcement.status;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.announcement.update({
      where: { id: announcementId },
      data: {
        status: "APPROVED",
        approvedById: actor.userId,
        approvedAt: new Date(),
      },
    });

    await tx.workflowAction.create({
      data: {
        entityType: "Announcement",
        entityId: announcementId,
        actorId: actor.userId,
        action: "APPROVE",
        comment: comment ?? null,
        fromState,
        toState: "APPROVED",
      },
    });

    await recordAuditLog(
      {
        actorId: actor.userId,
        action: "ANNOUNCEMENT_APPROVE",
        entityType: "Announcement",
        entityId: announcementId,
        beforeJson: { status: fromState },
        afterJson: { status: updated.status, approvedById: actor.userId },
        requestId,
      },
      tx,
    );

    return updated;
  });
}

export async function publishAnnouncement(
  announcementId: string,
  actor: ActorContext,
  requestId?: string,
  comment?: string,
) {
  requireAccess(actor, PERMISSIONS.ANNOUNCEMENT_PUBLISH);

  const announcement = await prisma.announcement.findUnique({
    where: { id: announcementId },
    include: { targets: true },
  });

  if (!announcement) {
    throw new AnnouncementNotFoundError();
  }

  if (announcement.status !== "APPROVED" && announcement.status !== "SCHEDULED") {
    throw new AnnouncementStateError(
      `Chỉ có thể xuất bản thông báo ở trạng thái APPROVED hoặc SCHEDULED (hiện tại: ${announcement.status}).`,
    );
  }

  const targets: TargetRuleInput[] = announcement.targets.map((t) => ({
    scopeType: t.scopeType,
    scopeId: t.scopeId,
    specificUserId: t.specificUserId,
  }));

  assertTargetsWithinActorScope(targets, actor);

  const fromState = announcement.status;
  const idempotencyKey = buildFanoutIdempotencyKey(
    announcement.id,
    announcement.currentVersionNumber,
  );

  return prisma.$transaction(async (tx) => {
    const updated = await tx.announcement.update({
      where: { id: announcementId },
      data: {
        status: "PUBLISHED",
        publishedById: actor.userId,
        publishedAt: new Date(),
      },
    });

    const fanout = await executeRecipientSnapshotFanout(
      announcement.id,
      targets,
      500,
      tx,
    );

    await tx.workflowAction.create({
      data: {
        entityType: "Announcement",
        entityId: announcementId,
        actorId: actor.userId,
        action: "PUBLISH",
        comment: comment ?? null,
        fromState,
        toState: "PUBLISHED",
      },
    });

    await recordAuditLog(
      {
        actorId: actor.userId,
        action: "ANNOUNCEMENT_PUBLISH",
        entityType: "Announcement",
        entityId: announcementId,
        beforeJson: { status: fromState },
        afterJson: {
          status: updated.status,
          publishedById: actor.userId,
          idempotencyKey,
          totalRecipients: fanout.totalRecipients,
          chunksProcessed: fanout.chunksProcessed,
        },
        requestId,
      },
      tx,
    );

    return {
      announcement: updated,
      idempotencyKey,
      fanout,
    };
  });
}
