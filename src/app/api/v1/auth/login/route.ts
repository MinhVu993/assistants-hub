import { NextRequest } from "next/server";
import { z } from "zod";
import { authenticateUser } from "@/server/auth/auth-service";
import {
  SESSION_COOKIE_NAME,
  createSessionCookieOptions,
  createUserSession,
} from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import { getEnv } from "@/server/env";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";

const loginSchema = z.object({
  provider: z.enum(["mock", "employee_code", "oidc"]).default("employee_code"),
  employeeCode: z.string().trim().max(64).optional(),
  userId: z.string().trim().max(64).optional(),
  verificationCode: z.string().trim().max(128).optional(),
  oidcCode: z.string().trim().max(512).optional(),
});

function getClientIp(req: NextRequest): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || null;
  }
  return req.headers.get("x-real-ip") ?? null;
}

export async function POST(req: NextRequest) {
  const requestId = createRequestId();

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return errorResponse("INVALID_JSON", "Dữ liệu yêu cầu không hợp lệ.", 400, requestId);
  }

  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorResponse(
      "VALIDATION_ERROR",
      "Thông tin đăng nhập không đúng định dạng.",
      400,
      requestId,
      parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }

  const { provider, employeeCode, userId, verificationCode, oidcCode } = parsed.data;

  try {
    const authResult = await authenticateUser(provider, {
      employeeCode,
      userId,
      verificationCode,
      oidcCode,
    });

    if (!authResult.ok) {
      logger.warn(
        { requestId, provider, code: authResult.code },
        "Authentication failed",
      );
      return errorResponse(authResult.code, authResult.message, authResult.status, requestId);
    }

    const { user } = authResult;
    const { rawToken, sessionId, expiresAt } = await createUserSession(user.id);

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "AUTH_LOGIN",
        entityType: "USER",
        entityId: user.id,
        afterJson: {
          provider,
          sessionId,
        },
        ipAddress: getClientIp(req),
        userAgent: req.headers.get("user-agent") ?? null,
        requestId,
      },
    });

    const env = getEnv();
    const response = okResponse(
      {
        user: {
          id: user.id,
          employeeCode: user.employeeCode,
          displayName: user.displayName,
          email: user.email,
          status: user.status,
          preferredLocale: user.preferredLocale,
          authProvider: user.authProvider,
        },
      },
      requestId,
      200,
    );

    response.cookies.set(
      SESSION_COOKIE_NAME,
      rawToken,
      createSessionCookieOptions(env.NODE_ENV === "production", expiresAt),
    );

    logger.info({ requestId, userId: user.id, provider }, "User logged in");
    return response;
  } catch (err) {
    logger.error({ requestId, err }, "Unexpected error during login");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Đã xảy ra lỗi hệ thống khi đăng nhập. Vui lòng thử lại sau.",
      500,
      requestId,
    );
  }
}
