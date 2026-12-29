import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { FileValidationError } from "@/server/storage/file-validator";
import { presignUploadSchema } from "@/modules/documents/document.schema";
import { createPresignedDocumentUpload } from "@/modules/documents/document.service";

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

    const body: unknown = await request.json().catch(() => null);
    const parsed = presignUploadSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Thông tin tệp tải lên không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const result = await createPresignedDocumentUpload(parsed.data, actor);
    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof FileValidationError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error presigning upload URL");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tạo liên kết tải tệp lên.",
      500,
      requestId,
    );
  }
}
