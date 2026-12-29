import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  FeedbackNotFoundError,
  getFeedbackTicketById,
} from "@/modules/feedback/feedback.service";

export async function GET(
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

    const actor = await loadActorContext(session.userId);
    if (!actor) {
      return errorResponse(
        "UNAUTHORIZED",
        "Không tìm thấy thông tin tài khoản.",
        401,
        requestId,
      );
    }

    const { id } = await context.params;
    const ticket = await getFeedbackTicketById(id, session.userId, actor);
    return okResponse(ticket, requestId, 200);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(
        "FORBIDDEN",
        "Bạn không có quyền truy cập phiếu phản ánh này.",
        403,
        requestId,
      );
    }
    if (err instanceof FeedbackNotFoundError) {
      return errorResponse("NOT_FOUND", err.message, 404, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error fetching feedback ticket");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải chi tiết phiếu phản ánh.",
      500,
      requestId,
    );
  }
}
