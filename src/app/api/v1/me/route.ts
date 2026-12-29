import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { prisma } from "@/server/db/prisma";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";

export async function GET() {
  const requestId = createRequestId();

  try {
    const session = await getCurrentSession();
    if (!session) {
      return errorResponse(
        "UNAUTHORIZED",
        "Vui lòng đăng nhập để tiếp tục.",
        401,
        requestId,
      );
    }

    const [actor, profile] = await Promise.all([
      loadActorContext(session.userId),
      prisma.employeeProfile.findUnique({
        where: { userId: session.userId },
        select: {
          employeeCode: true,
          fullName: true,
          positionName: true,
          employmentStatus: true,
          factory: { select: { id: true, code: true, name: true } },
          division: { select: { id: true, code: true, name: true } },
          department: { select: { id: true, code: true, name: true } },
          section: { select: { id: true, code: true, name: true } },
          line: { select: { id: true, code: true, name: true } },
        },
      }),
    ]);

    if (!actor) {
      return errorResponse(
        "UNAUTHORIZED",
        "Không tìm thấy thông tin người dùng.",
        401,
        requestId,
      );
    }

    return okResponse(
      {
        user: {
          id: session.user.id,
          employeeCode: session.user.employeeCode,
          displayName: session.user.displayName,
          email: session.user.email,
          status: session.user.status,
          preferredLocale: session.user.preferredLocale,
          authProvider: session.user.authProvider,
        },
        profile,
        authorization: {
          roles: actor.roles,
          permissions: actor.permissions,
          scopes: actor.scopes,
        },
      },
      requestId,
      200,
    );
  } catch (err) {
    logger.error({ requestId, err }, "Unexpected error loading current user");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải thông tin tài khoản.",
      500,
      requestId,
    );
  }
}
