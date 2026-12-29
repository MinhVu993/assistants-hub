import { NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  FeedbackNotFoundError,
  updateFeedbackStatus,
} from "@/modules/feedback/feedback.service";

const updateFeedbackSchema = z
  .object({
    status: z
      .enum(["OPEN", "IN_PROGRESS", "WAITING_FOR_EMPLOYEE", "RESOLVED", "CLOSED"])
      .optional(),
    assignedToId: z.string().trim().min(1).nullable().optional(),
    departmentId: z.string().trim().min(1).nullable().optional(),
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.assignedToId !== undefined ||
      data.departmentId !== undefined,
    { message: "Cần cung cấp ít nhất một trường để cập nhật." },
  );

export async function PATCH(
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
    const parsed = updateFeedbackSchema.safeParse(json);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu cập nhật phiếu phản ánh không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const { id } = await context.params;
    const updated = await updateFeedbackStatus(id, parsed.data, actor, {
      ipAddress: request.headers.get("x-forwarded-for") ?? null,
      userAgent: request.headers.get("user-agent") ?? null,
      requestId,
    });

    return okResponse(updated, requestId, 200);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(
        "FORBIDDEN",
        "Bạn không có quyền quản lý phiếu phản ánh.",
        403,
        requestId,
      );
    }
    if (err instanceof FeedbackNotFoundError) {
      return errorResponse("NOT_FOUND", err.message, 404, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error updating feedback ticket");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể cập nhật phiếu phản ánh.",
      500,
      requestId,
    );
  }
}
