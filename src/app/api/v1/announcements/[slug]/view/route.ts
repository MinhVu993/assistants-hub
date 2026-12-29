import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  AcknowledgementNotFoundError,
  recordAnnouncementView,
} from "@/modules/acknowledgements/acknowledgement.service";

export async function POST(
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
    const interaction = await recordAnnouncementView(slug, session.userId);
    return okResponse(interaction, requestId, 200);
  } catch (err) {
    if (err instanceof AcknowledgementNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error recording announcement view");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể ghi nhận lượt xem thông báo.",
      500,
      requestId,
    );
  }
}
