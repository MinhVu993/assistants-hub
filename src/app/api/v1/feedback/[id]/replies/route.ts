import { NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  addFeedbackReply,
  FeedbackNotFoundError,
} from "@/modules/feedback/feedback.service";

const createReplySchema = z.object({
  body: z.string().trim().min(1, "Nội dung phản hồi không được để trống.").max(5000),
  isInternalNote: z.boolean().optional(),
});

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

    const json = await request.json().catch(() => null);
    const parsed = createReplySchema.safeParse(json);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu phản hồi không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const { id } = await context.params;
    const reply = await addFeedbackReply(id, parsed.data, session.userId, actor, {
      ipAddress: request.headers.get("x-forwarded-for") ?? null,
      userAgent: request.headers.get("user-agent") ?? null,
      requestId,
    });

    return okResponse(reply, requestId, 201);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(
        "FORBIDDEN",
        "Bạn không có quyền phản hồi phiếu phản ánh này.",
        403,
        requestId,
      );
    }
    if (err instanceof FeedbackNotFoundError) {
      return errorResponse("NOT_FOUND", err.message, 404, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error replying to feedback ticket");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể gửi phản hồi.",
      500,
      requestId,
    );
  }
}
