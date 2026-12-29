import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { listEmployeeAnnouncementsQuerySchema } from "@/modules/announcements/announcement.schema";
import { listEmployeeAnnouncements } from "@/modules/announcements/announcement.service";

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

    const sp = request.nextUrl.searchParams;
    const parsed = listEmployeeAnnouncementsQuerySchema.safeParse({
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      search: sp.get("search") || undefined,
      priority: sp.get("priority") || undefined,
      pinnedOnly: sp.get("pinnedOnly") ?? undefined,
    });

    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Tham số truy vấn không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const result = await listEmployeeAnnouncements(session.userId, parsed.data);
    return okResponse(result, requestId, 200);
  } catch (err) {
    logger.error({ requestId, err }, "Unexpected error listing employee announcements");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải danh sách thông báo.",
      500,
      requestId,
    );
  }
}
