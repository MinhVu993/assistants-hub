import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { publishDocumentBodySchema } from "@/modules/documents/document.schema";
import {
  DocumentNotFoundError,
  publishDocumentVersion,
} from "@/modules/documents/document.service";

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

    const body: unknown = await request.json().catch(() => null);
    const parsed = publishDocumentBodySchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu xuất bản tài liệu không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const { id } = await context.params;
    const published = await publishDocumentVersion(
      id,
      parsed.data.versionId,
      actor,
      requestId,
    );

    return okResponse(published, requestId, 200);
  } catch (err) {
    if (err instanceof DocumentNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error publishing document");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể xuất bản phiên bản tài liệu.",
      500,
      requestId,
    );
  }
}
