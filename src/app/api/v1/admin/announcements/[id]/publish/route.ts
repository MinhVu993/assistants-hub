import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { publishAnnouncementBodySchema } from "@/modules/announcements/announcement.schema";
import {
  AnnouncementNotFoundError,
  AnnouncementStateError,
  publishAnnouncement,
} from "@/modules/announcements/announcement.service";

export async function POST(
  request: NextRequest,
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

    const body: unknown = await request.json().catch(() => ({}));
    const parsed = publishAnnouncementBodySchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu xuất bản thông báo không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const { id } = await context.params;
    const result = await publishAnnouncement(id, actor, requestId, parsed.data.comment);
    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof AnnouncementNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof AnnouncementStateError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error publishing announcement");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể xuất bản thông báo.",
      500,
      requestId,
    );
  }
}
