import "server-only";
import { prisma } from "@/server/db/prisma";
import { PERMISSIONS, type PermissionCode } from "@/server/authorization/permissions";
import {
  evaluateAccess,
  ForbiddenError,
  type ActorContext,
} from "@/server/authorization/policy-engine";

const ADMIN_DASHBOARD_PERMISSIONS: readonly PermissionCode[] = [
  PERMISSIONS.CONTENT_CREATE,
  PERMISSIONS.CONTENT_APPROVE,
  PERMISSIONS.CONTENT_PUBLISH,
  PERMISSIONS.ANNOUNCEMENT_CREATE,
  PERMISSIONS.FEEDBACK_MANAGE,
  PERMISSIONS.USER_MANAGE,
  PERMISSIONS.AUDIT_READ,
];

export async function getScopedAdminDashboard(actor: ActorContext) {
  const hasAdminPermission = ADMIN_DASHBOARD_PERMISSIONS.some(
    (permission) => evaluateAccess(actor, permission).allowed,
  );

  if (!hasAdminPermission) {
    throw new ForbiddenError("Bạn không có quyền truy cập bảng điều khiển quản trị.");
  }

  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const canReadAudit = evaluateAccess(actor, PERMISSIONS.AUDIT_READ).allowed;

  const [
    publishedContentCount,
    pendingReviewCount,
    expiringSoonCount,
    activeAnnouncementsCount,
    openFeedbackCount,
    recentAuditLogs,
  ] = await Promise.all([
    prisma.content.count({
      where: { status: "PUBLISHED" },
    }),
    prisma.content.count({
      where: { status: "IN_REVIEW" },
    }),
    prisma.contentVersion.count({
      where: {
        status: "PUBLISHED",
        effectiveUntil: {
          gte: now,
          lte: in30Days,
        },
      },
    }),
    prisma.announcement.count({
      where: { status: "PUBLISHED" },
    }),
    prisma.feedbackTicket.count({
      where: {
        status: {
          in: ["OPEN", "IN_PROGRESS", "WAITING_FOR_EMPLOYEE"],
        },
      },
    }),
    canReadAudit
      ? prisma.auditLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 10,
          include: {
            actor: {
              select: { id: true, displayName: true, employeeCode: true },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  return {
    publishedContentCount,
    pendingReviewCount,
    expiringSoonCount,
    activeAnnouncementsCount,
    openFeedbackCount,
    recentAuditLogs,
  };
}
