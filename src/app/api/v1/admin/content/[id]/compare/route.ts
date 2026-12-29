import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { compareVersionsQuerySchema } from "@/modules/content/content.schema";
import {
  compareContentVersionsById,
  ContentNotFoundError,
} from "@/modules/content/content.service";

export async function GET(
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

    const sp = request.nextUrl.searchParams;
    const parsed = compareVersionsQuerySchema.safeParse({
      from: sp.get("from"),
      to: sp.get("to"),
    });

    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Tham số so sánh phiên bản (from, to) không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const { id } = await context.params;
    const result = await compareContentVersionsById(
      id,
      parsed.data.from,
      parsed.data.to,
      actor,
    );

    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof ContentNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error comparing content versions");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể so sánh phiên bản nội dung.",
      500,
      requestId,
    );
  }
}
