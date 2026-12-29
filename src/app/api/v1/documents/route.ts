import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { listDocumentsQuerySchema } from "@/modules/documents/document.schema";
import { listPublishedDocuments } from "@/modules/documents/document.service";

export async function GET(request: NextRequest) {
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
    const parsed = listDocumentsQuerySchema.safeParse({
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      search: sp.get("search") || undefined,
      categoryId: sp.get("categoryId") || undefined,
    });

    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Tham số truy vấn không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const result = await listPublishedDocuments(parsed.data, actor);
    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error listing documents");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải danh sách tài liệu.",
      500,
      requestId,
    );
  }
}
