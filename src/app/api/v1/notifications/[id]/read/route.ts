import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  markNotificationRead,
  NotificationNotFoundError,
} from "@/modules/notifications/notification.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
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

    const { id } = await context.params;
    const result = await markNotificationRead(id, session.userId);
    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof NotificationNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error marking notification as read");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể đánh dấu đã đọc thông báo.",
      500,
      requestId,
    );
  }
}
