import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { listUserNotifications } from "@/modules/notifications/notification.service";

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get("unreadOnly") === "true";
    const pageRaw = Number(searchParams.get("page") ?? "1");
    const pageSizeRaw = Number(searchParams.get("pageSize") ?? "20");

    const result = await listUserNotifications(session.userId, {
      unreadOnly,
      page: Number.isFinite(pageRaw) ? pageRaw : 1,
      pageSize: Number.isFinite(pageSizeRaw) ? pageSizeRaw : 20,
    });

    return okResponse(result, requestId, 200);
  } catch (err) {
    logger.error({ requestId, err }, "Unexpected error listing notifications");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải danh sách thông báo.",
      500,
      requestId,
    );
  }
}
