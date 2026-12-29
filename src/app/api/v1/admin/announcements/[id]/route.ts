import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { ForbiddenError, requireAccess } from "@/server/authorization/policy-engine";
import { prisma } from "@/server/db/prisma";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { recordAuditLog } from "@/modules/audit/audit.service";

export const dynamic = "force-dynamic";

const updateAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(240).optional(),
  summary: z.string().trim().min(3).max(1000).optional(),
  priority: z.enum(["NORMAL", "IMPORTANT", "URGENT"]).optional(),
  isPinned: z.boolean().optional(),
  requiresAck: z.boolean().optional(),
  linkedDocumentId: z.string().trim().min(1).nullable().optional(),
  displayUntil: z.string().datetime().nullable().optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const requestId = createRequestId();
  try {
    const session = await getCurrentSession();
    if (!session) {
      return errorResponse("UNAUTHORIZED", "Vui lòng đăng nhập.", 401, requestId);
    }

    const actor = await loadActorContext(session.userId);
    if (!actor) {
      return errorResponse("UNAUTHORIZED", "Không tìm thấy người dùng.", 401, requestId);
    }

    requireAccess(actor, PERMISSIONS.ANNOUNCEMENT_CREATE);

    const { id } = await context.params;
    const rawBody = await request.json().catch(() => null);
    const parsed = updateAnnouncementSchema.safeParse(rawBody);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu cập nhật thông báo không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const existing = await prisma.announcement.findUnique({
      where: { id },
      include: {
        versions: { orderBy: { versionNumber: "desc" }, take: 1 },
      },
    });
    if (!existing) {
      return errorResponse("NOT_FOUND", "Không tìm thấy thông báo.", 404, requestId);
    }

    const data = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const ann = await tx.announcement.update({
        where: { id },
        data: {
          ...(data.priority !== undefined ? { priority: data.priority } : {}),
          ...(data.isPinned !== undefined ? { isPinned: data.isPinned } : {}),
          ...(data.requiresAck !== undefined ? { requiresAck: data.requiresAck } : {}),
          ...(data.linkedDocumentId !== undefined
            ? { linkedDocumentId: data.linkedDocumentId }
            : {}),
          ...(data.displayUntil !== undefined
            ? { displayUntil: data.displayUntil ? new Date(data.displayUntil) : null }
            : {}),
        },
      });

      const latestVersion = existing.versions[0];
      if (
        latestVersion &&
        existing.status === "DRAFT" &&
        (data.title !== undefined || data.summary !== undefined)
      ) {
        await tx.announcementVersion.update({
          where: { id: latestVersion.id },
          data: {
            ...(data.title !== undefined ? { title: data.title } : {}),
            ...(data.summary !== undefined ? { summary: data.summary } : {}),
          },
        });
      }

      await recordAuditLog(
        {
          actorId: actor.userId,
          action: "ANNOUNCEMENT_UPDATE",
          entityType: "Announcement",
          entityId: id,
          beforeJson: {
            priority: existing.priority,
            isPinned: existing.isPinned,
            requiresAck: existing.requiresAck,
            linkedDocumentId: existing.linkedDocumentId,
          },
          afterJson: data,
          requestId,
        },
        tx,
      );

      return ann;
    });

    return okResponse(updated, requestId, 200);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, 403, requestId);
    }
    logger.error({ requestId, err }, "Failed to update announcement");
    return errorResponse("INTERNAL_SERVER_ERROR", "Không thể cập nhật thông báo.", 500, requestId);
  }
}

export function GET() {
  return NextResponse.json({ error: "Method Not Allowed" }, { status: 405 });
}
