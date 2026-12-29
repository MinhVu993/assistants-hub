import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { FileValidationError } from "@/server/storage/file-validator";
import { createDocumentVersionSchema } from "@/modules/documents/document.schema";
import {
  addDocumentVersion,
  DocumentNotFoundError,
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
    const parsed = createDocumentVersionSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu phiên bản tài liệu không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const { id } = await context.params;
    const version = await addDocumentVersion(id, parsed.data, actor, requestId);
    return okResponse(version, requestId, 201);
  } catch (err) {
    if (err instanceof FileValidationError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof DocumentNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error adding document version");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể thêm phiên bản tài liệu.",
      500,
      requestId,
    );
  }
}
