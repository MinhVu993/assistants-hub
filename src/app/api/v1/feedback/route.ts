import { NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { createFeedbackTicket } from "@/modules/feedback/feedback.service";

const createFeedbackSchema = z.object({
  category: z.string().trim().min(1, "Vui lòng chọn danh mục.").max(100),
  subject: z.string().trim().min(3, "Tiêu đề tối thiểu 3 ký tự.").max(200),
  body: z.string().trim().min(5, "Nội dung tối thiểu 5 ký tự.").max(5000),
  departmentId: z.string().trim().min(1).nullable().optional(),
});

export async function POST(request: NextRequest) {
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
    const parsed = createFeedbackSchema.safeParse(json);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu gửi phản ánh không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const ticket = await createFeedbackTicket(parsed.data, actor, {
      ipAddress: request.headers.get("x-forwarded-for") ?? null,
      userAgent: request.headers.get("user-agent") ?? null,
      requestId,
    });

    return okResponse(ticket, requestId, 201);
  } catch (err) {
    logger.error({ requestId, err }, "Unexpected error creating feedback ticket");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể gửi phản ánh.",
      500,
      requestId,
    );
  }
}
