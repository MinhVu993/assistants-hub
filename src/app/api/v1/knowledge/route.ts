import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { listKnowledgeQuerySchema } from "@/modules/content/content.schema";
import { listPublishedKnowledge } from "@/modules/content/content.service";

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

    const sp = request.nextUrl.searchParams;
    const parsed = listKnowledgeQuerySchema.safeParse({
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      search: sp.get("search") || undefined,
      contentType: sp.get("contentType") || undefined,
      categoryId: sp.get("categoryId") || undefined,
      categorySlug: sp.get("categorySlug") || undefined,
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

    const result = await listPublishedKnowledge(session.userId, parsed.data);
    return okResponse(result, requestId, 200);
  } catch (err) {
    logger.error({ requestId, err }, "Unexpected error listing knowledge");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải danh sách tri thức.",
      500,
      requestId,
    );
  }
}
