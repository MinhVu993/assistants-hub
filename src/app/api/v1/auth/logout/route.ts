import { NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createSessionCookieOptions,
  revokeCurrentSession,
} from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import { getEnv } from "@/server/env";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";

function getClientIp(req: NextRequest): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || null;
  }
  return req.headers.get("x-real-ip") ?? null;
}

export async function POST(req: NextRequest) {
  const requestId = createRequestId();

  try {
    const result = await revokeCurrentSession();

    if (result.revoked && result.userId) {
      await prisma.auditLog.create({
        data: {
          actorId: result.userId,
          action: "AUTH_LOGOUT",
          entityType: "USER_SESSION",
          entityId: result.sessionId ?? null,
          ipAddress: getClientIp(req),
          userAgent: req.headers.get("user-agent") ?? null,
          requestId,
        },
      });
      logger.info({ requestId, userId: result.userId }, "User logged out");
    }

    const env = getEnv();
    const response = okResponse({ loggedOut: true }, requestId, 200);
    response.cookies.set(
      SESSION_COOKIE_NAME,
      "",
      createSessionCookieOptions(env.NODE_ENV === "production", new Date(0)),
    );

    return response;
  } catch (err) {
    logger.error({ requestId, err }, "Unexpected error during logout");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Đã xảy ra lỗi hệ thống khi đăng xuất.",
      500,
      requestId,
    );
  }
}
