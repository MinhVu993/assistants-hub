import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  ContentNotFoundError,
  getKnowledgeDetailBySlug,
} from "@/modules/content/content.service";

export async function GET(
  request: NextRequest,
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
    const versionParam = request.nextUrl.searchParams.get("version");
    let requestedVersionNumber: number | undefined;

    if (versionParam !== null && versionParam.trim() !== "") {
      const parsedVersion = Number.parseInt(versionParam, 10);
      if (Number.isNaN(parsedVersion) || parsedVersion < 1) {
        return errorResponse(
          "VALIDATION_ERROR",
          "Tham số phiên bản không hợp lệ.",
          400,
          requestId,
        );
      }
      requestedVersionNumber = parsedVersion;
    }

    const result = await getKnowledgeDetailBySlug(
      session.userId,
      slug,
      requestedVersionNumber,
    );

    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof ContentNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error getting knowledge detail");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải chi tiết nội dung.",
      500,
      requestId,
    );
  }
}
