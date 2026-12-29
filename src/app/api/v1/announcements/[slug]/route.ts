import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  AnnouncementNotFoundError,
  getEmployeeAnnouncementBySlug,
} from "@/modules/announcements/announcement.service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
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

    const { slug } = await context.params;
    const result = await getEmployeeAnnouncementBySlug(session.userId, slug);
    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof AnnouncementNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error getting employee announcement");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải chi tiết thông báo.",
      500,
      requestId,
    );
  }
}
