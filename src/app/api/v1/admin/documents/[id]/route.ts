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

const updateDocumentSchema = z.object({
  title: z.string().trim().min(2).max(240).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  isSensitive: z.boolean().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "EXPIRED", "WITHDRAWN"]).optional(),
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

    requireAccess(actor, PERMISSIONS.DOCUMENT_UPLOAD);

    const { id } = await context.params;
    const rawBody = await request.json().catch(() => null);
    const parsed = updateDocumentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu cập nhật biểu mẫu không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const existing = await prisma.document.findUnique({ where: { id } });
    if (!existing) {
      return errorResponse("NOT_FOUND", "Không tìm thấy biểu mẫu.", 404, requestId);
    }

    const data = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const doc = await tx.document.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.isSensitive !== undefined ? { isSensitive: data.isSensitive } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
        },
      });

      await recordAuditLog(
        {
          actorId: actor.userId,
          action: "DOCUMENT_UPDATE",
          entityType: "Document",
          entityId: id,
          beforeJson: {
            title: existing.title,
            description: existing.description,
            isSensitive: existing.isSensitive,
            status: existing.status,
          },
          afterJson: data,
          requestId,
        },
        tx,
      );

      return doc;
    });

    return okResponse(updated, requestId, 200);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, 403, requestId);
    }
    logger.error({ requestId, err }, "Failed to update document");
    return errorResponse("INTERNAL_SERVER_ERROR", "Không thể cập nhật biểu mẫu.", 500, requestId);
  }
}
