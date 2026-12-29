import "server-only";
import { prisma } from "@/server/db/prisma";
import { PERMISSIONS } from "@/server/authorization/permissions";
import {
  assertSelfActionOnly,
  ForbiddenError,
  requireAccess,
  type ActorContext,
} from "@/server/authorization/policy-engine";
import { recordAuditLog } from "@/modules/audit/audit.service";

export class AcknowledgementNotFoundError extends Error {
  public readonly statusCode = 404;
  public readonly code = "NOT_FOUND";

  constructor(message = "Không tìm thấy thông báo.") {
    super(message);
    this.name = "AcknowledgementNotFoundError";
  }
}

export class AcknowledgementInvalidStateError extends Error {
  public readonly statusCode = 400;
  public readonly code = "INVALID_STATE";

  constructor(message = "Thông báo này không yêu cầu xác nhận đã đọc.") {
    super(message);
    this.name = "AcknowledgementInvalidStateError";
  }
}

export interface RecipientReportRow {
  userId: string;
  employeeCodeSnapshot: string;
  factoryCodeSnapshot: string | null;
  departmentCodeSnapshot: string | null;
}

export interface InteractionReportRow {
  userId: string;
  viewedAt: Date | null;
  acknowledgedAt: Date | null;
  acknowledgementVersion: number | null;
}

export interface OrgBreakdownRow {
  factoryCode: string | null;
  departmentCode: string | null;
  total: number;
  viewed: number;
  acknowledged: number;
}

export interface ReadAckReportSummary {
  totalRecipients: number;
  viewedCount: number;
  unviewedCount: number;
  acknowledgedCount: number;
  unacknowledgedCount: number;
  viewedRate: number;
  acknowledgedRate: number;
  breakdownByOrg: OrgBreakdownRow[];
}

export function aggregateReadAckReport(
  recipients: RecipientReportRow[],
  interactions: InteractionReportRow[],
): ReadAckReportSummary {
  const interactionByUserId = new Map<string, InteractionReportRow>();
  for (const interaction of interactions) {
    interactionByUserId.set(interaction.userId, interaction);
  }

  let viewedCount = 0;
  let acknowledgedCount = 0;

  const orgMap = new Map<string, OrgBreakdownRow>();

  for (const recipient of recipients) {
    const interaction = interactionByUserId.get(recipient.userId);
    const isViewed = Boolean(interaction?.viewedAt);
    const isAcknowledged = Boolean(interaction?.acknowledgedAt);

    if (isViewed) viewedCount += 1;
    if (isAcknowledged) acknowledgedCount += 1;

    const key = `${recipient.factoryCodeSnapshot ?? ""}::${recipient.departmentCodeSnapshot ?? ""}`;
    let group = orgMap.get(key);
    if (!group) {
      group = {
        factoryCode: recipient.factoryCodeSnapshot,
        departmentCode: recipient.departmentCodeSnapshot,
        total: 0,
        viewed: 0,
        acknowledged: 0,
      };
      orgMap.set(key, group);
    }
    group.total += 1;
    if (isViewed) group.viewed += 1;
    if (isAcknowledged) group.acknowledged += 1;
  }

  const totalRecipients = recipients.length;
  const unviewedCount = totalRecipients - viewedCount;
  const unacknowledgedCount = totalRecipients - acknowledgedCount;
  const viewedRate = totalRecipients > 0 ? viewedCount / totalRecipients : 0;
  const acknowledgedRate = totalRecipients > 0 ? acknowledgedCount / totalRecipients : 0;

  const breakdownByOrg = Array.from(orgMap.values()).sort((a, b) => {
    const fCmp = (a.factoryCode ?? "").localeCompare(b.factoryCode ?? "");
    if (fCmp !== 0) return fCmp;
    return (a.departmentCode ?? "").localeCompare(b.departmentCode ?? "");
  });

  return {
    totalRecipients,
    viewedCount,
    unviewedCount,
    acknowledgedCount,
    unacknowledgedCount,
    viewedRate,
    acknowledgedRate,
    breakdownByOrg,
  };
}

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  let text = String(value);
  if (CSV_FORMULA_PREFIX.test(text)) {
    text = `'${text}`;
  }
  if (text.includes(",") || text.includes('"') || text.includes("\n") || text.includes("\r")) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function formatReadAckCsv(
  recipients: RecipientReportRow[],
  interactionMap: Map<string, InteractionReportRow>,
): string {
  const header = [
    "employeeCode",
    "factoryCode",
    "departmentCode",
    "viewedAt",
    "acknowledgedAt",
    "acknowledgementVersion",
  ].join(",");

  const rows = recipients.map((recipient) => {
    const interaction = interactionMap.get(recipient.userId);
    return [
      escapeCsvCell(recipient.employeeCodeSnapshot),
      escapeCsvCell(recipient.factoryCodeSnapshot),
      escapeCsvCell(recipient.departmentCodeSnapshot),
      escapeCsvCell(interaction?.viewedAt ? interaction.viewedAt.toISOString() : ""),
      escapeCsvCell(interaction?.acknowledgedAt ? interaction.acknowledgedAt.toISOString() : ""),
      escapeCsvCell(interaction?.acknowledgementVersion ?? ""),
    ].join(",");
  });

  return [header, ...rows].join("\n");
}

async function findAnnouncementByIdOrSlug(announcementIdOrSlug: string) {
  return prisma.announcement.findFirst({
    where: {
      OR: [{ id: announcementIdOrSlug }, { slug: announcementIdOrSlug }],
    },
    select: {
      id: true,
      slug: true,
      announcementCode: true,
      status: true,
      requiresAck: true,
      currentVersionNumber: true,
    },
  });
}

export async function recordAnnouncementView(
  announcementIdOrSlug: string,
  sessionUserId: string,
) {
  const announcement = await findAnnouncementByIdOrSlug(announcementIdOrSlug);
  if (!announcement) {
    throw new AcknowledgementNotFoundError();
  }

  const recipient = await prisma.announcementRecipient.findUnique({
    where: {
      announcementId_userId: {
        announcementId: announcement.id,
        userId: sessionUserId,
      },
    },
    select: { id: true },
  });

  if (!recipient) {
    throw new ForbiddenError("Bạn không nằm trong danh sách người nhận thông báo này.");
  }

  const existing = await prisma.announcementInteraction.findUnique({
    where: {
      announcementId_userId: {
        announcementId: announcement.id,
        userId: sessionUserId,
      },
    },
  });

  if (existing?.viewedAt) {
    return existing;
  }

  const now = new Date();
  return prisma.announcementInteraction.upsert({
    where: {
      announcementId_userId: {
        announcementId: announcement.id,
        userId: sessionUserId,
      },
    },
    create: {
      announcementId: announcement.id,
      userId: sessionUserId,
      viewedAt: now,
    },
    update: {
      viewedAt: now,
    },
  });
}

export async function recordAnnouncementAcknowledgement(
  announcementIdOrSlug: string,
  sessionUserId: string,
  requestId: string,
  bodyUserId?: string,
) {
  if (bodyUserId !== undefined) {
    assertSelfActionOnly(sessionUserId, bodyUserId);
  }

  const announcement = await findAnnouncementByIdOrSlug(announcementIdOrSlug);
  if (!announcement) {
    throw new AcknowledgementNotFoundError();
  }

  if (!announcement.requiresAck) {
    throw new AcknowledgementInvalidStateError();
  }

  const recipient = await prisma.announcementRecipient.findUnique({
    where: {
      announcementId_userId: {
        announcementId: announcement.id,
        userId: sessionUserId,
      },
    },
    select: { id: true },
  });

  if (!recipient) {
    throw new ForbiddenError("Bạn không nằm trong danh sách người nhận thông báo này.");
  }

  const now = new Date();

  const interaction = await prisma.$transaction(async (tx) => {
    const existing = await tx.announcementInteraction.findUnique({
      where: {
        announcementId_userId: {
          announcementId: announcement.id,
          userId: sessionUserId,
        },
      },
    });

    const upserted = await tx.announcementInteraction.upsert({
      where: {
        announcementId_userId: {
          announcementId: announcement.id,
          userId: sessionUserId,
        },
      },
      create: {
        announcementId: announcement.id,
        userId: sessionUserId,
        viewedAt: now,
        acknowledgedAt: now,
        acknowledgementVersion: announcement.currentVersionNumber,
      },
      update: {
        viewedAt: existing?.viewedAt ?? now,
        acknowledgedAt: existing?.acknowledgedAt ?? now,
        acknowledgementVersion:
          existing?.acknowledgementVersion ?? announcement.currentVersionNumber,
      },
    });

    await recordAuditLog(
      {
        actorId: sessionUserId,
        action: "ANNOUNCEMENT_ACKNOWLEDGED",
        entityType: "AnnouncementInteraction",
        entityId: upserted.id,
        afterJson: {
          announcementId: announcement.id,
          announcementCode: announcement.announcementCode,
          userId: sessionUserId,
          acknowledgedAt: upserted.acknowledgedAt,
          acknowledgementVersion: upserted.acknowledgementVersion,
        },
        requestId,
      },
      tx,
    );

    return upserted;
  });

  return interaction;
}

export async function getAnnouncementReadAckReport(
  announcementId: string,
  actor: ActorContext,
) {
  requireAccess(actor, PERMISSIONS.REPORT_VIEW);

  const announcement = await prisma.announcement.findUnique({
    where: { id: announcementId },
    select: {
      id: true,
      announcementCode: true,
      slug: true,
      requiresAck: true,
      currentVersionNumber: true,
      publishedAt: true,
    },
  });

  if (!announcement) {
    throw new AcknowledgementNotFoundError();
  }

  const [recipients, interactions] = await Promise.all([
    prisma.announcementRecipient.findMany({
      where: { announcementId: announcement.id },
      select: {
        userId: true,
        employeeCodeSnapshot: true,
        factoryCodeSnapshot: true,
        departmentCodeSnapshot: true,
      },
    }),
    prisma.announcementInteraction.findMany({
      where: { announcementId: announcement.id },
      select: {
        userId: true,
        viewedAt: true,
        acknowledgedAt: true,
        acknowledgementVersion: true,
      },
    }),
  ]);

  const summary = aggregateReadAckReport(recipients, interactions);

  return {
    announcement,
    summary,
  };
}

export async function exportAnnouncementReportCsv(
  announcementId: string,
  actor: ActorContext,
  requestId: string,
) {
  requireAccess(actor, PERMISSIONS.REPORT_EXPORT);

  const announcement = await prisma.announcement.findUnique({
    where: { id: announcementId },
    select: {
      id: true,
      announcementCode: true,
      slug: true,
    },
  });

  if (!announcement) {
    throw new AcknowledgementNotFoundError();
  }

  const [recipients, interactions] = await Promise.all([
    prisma.announcementRecipient.findMany({
      where: { announcementId: announcement.id },
      select: {
        userId: true,
        employeeCodeSnapshot: true,
        factoryCodeSnapshot: true,
        departmentCodeSnapshot: true,
      },
      orderBy: { employeeCodeSnapshot: "asc" },
    }),
    prisma.announcementInteraction.findMany({
      where: { announcementId: announcement.id },
      select: {
        userId: true,
        viewedAt: true,
        acknowledgedAt: true,
        acknowledgementVersion: true,
      },
    }),
  ]);

  const interactionMap = new Map<string, InteractionReportRow>();
  for (const interaction of interactions) {
    interactionMap.set(interaction.userId, interaction);
  }

  const csv = formatReadAckCsv(recipients, interactionMap);

  await recordAuditLog({
    actorId: actor.userId,
    action: "REPORT_EXPORT",
    entityType: "Announcement",
    entityId: announcement.id,
    afterJson: {
      announcementCode: announcement.announcementCode,
      format: "csv",
      recipientCount: recipients.length,
    },
    requestId,
  });

  return {
    filename: `announcement-${announcement.announcementCode}-report.csv`,
    csv,
  };
}
