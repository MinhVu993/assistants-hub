import { getCurrentSession } from "@/server/auth/session";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { markAllNotificationsRead } from "@/modules/notifications/notification.service";

export async function POST() {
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

    const result = await markAllNotificationsRead(session.userId);
    return okResponse(result, requestId, 200);
  } catch (err) {
    logger.error({ requestId, err }, "Unexpected error marking all notifications as read");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể đánh dấu đã đọc tất cả thông báo.",
      500,
      requestId,
    );
  }
}
