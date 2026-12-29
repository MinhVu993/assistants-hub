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

const updateUserSchema = z.object({
  displayName: z.string().trim().min(2).max(160).optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "LOCKED"]).optional(),
  positionName: z.string().trim().max(120).nullable().optional(),
  roleCodes: z.array(z.string().trim().min(1)).min(1).optional(),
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

    requireAccess(actor, PERMISSIONS.USER_MANAGE);

    const { id } = await context.params;
    const rawBody = await request.json().catch(() => null);
    const parsed = updateUserSchema.safeParse(rawBody);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu cập nhật người dùng không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const existing = await prisma.user.findUnique({
      where: { id },
      include: {
        employeeProfile: true,
        roles: { include: { role: true } },
      },
    });
    if (!existing) {
      return errorResponse("NOT_FOUND", "Không tìm thấy tài khoản.", 404, requestId);
    }

    const data = parsed.data;
    if (data.roleCodes && id === actor.userId) {
      return errorResponse(
        "FORBIDDEN",
        "Không thể tự thay đổi vai trò của chính tài khoản đang đăng nhập.",
        403,
        requestId,
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: {
          ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
        },
        select: {
          id: true,
          employeeCode: true,
          displayName: true,
          status: true,
        },
      });

      if (existing.employeeProfile && (data.displayName !== undefined || data.positionName !== undefined)) {
        await tx.employeeProfile.update({
          where: { userId: id },
          data: {
            ...(data.displayName !== undefined ? { fullName: data.displayName } : {}),
            ...(data.positionName !== undefined ? { positionName: data.positionName } : {}),
          },
        });
      }

      if (data.roleCodes) {
        const roles = await tx.role.findMany({
          where: { code: { in: data.roleCodes } },
          select: { id: true, code: true },
        });
        if (roles.length === 0) {
          throw new Error("NO_VALID_ROLES");
        }
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.createMany({
          data: roles.map((r) => ({ userId: id, roleId: r.id })),
          skipDuplicates: true,
        });
      }

      await recordAuditLog(
        {
          actorId: actor.userId,
          action: "USER_UPDATE",
          entityType: "User",
          entityId: id,
          beforeJson: {
            displayName: existing.displayName,
            status: existing.status,
            positionName: existing.employeeProfile?.positionName ?? null,
            roles: existing.roles.map((ur) => ur.role.code),
          },
          afterJson: data,
          requestId,
        },
        tx,
      );

      return user;
    });

    return okResponse(updated, requestId, 200);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, 403, requestId);
    }
    logger.error({ requestId, err }, "Failed to update user");
    return errorResponse("INTERNAL_SERVER_ERROR", "Không thể cập nhật người dùng.", 500, requestId);
  }
}
