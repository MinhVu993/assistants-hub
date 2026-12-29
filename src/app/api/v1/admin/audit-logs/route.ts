import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { listAuditLogs } from "@/modules/audit/audit.service";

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
    const pageRaw = Number(sp.get("page") ?? "1");
    const pageSizeRaw = Number(sp.get("pageSize") ?? "20");
    const action = sp.get("action") || undefined;
    const entityType = sp.get("entityType") || undefined;

    const result = await listAuditLogs(
      {
        page: Number.isFinite(pageRaw) ? pageRaw : 1,
        pageSize: Number.isFinite(pageSizeRaw) ? pageSizeRaw : 20,
        action,
        entityType,
      },
      actor,
    );

    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(
        "FORBIDDEN",
        "Bạn không có quyền xem nhật ký hệ thống.",
        403,
        requestId,
      );
    }

    logger.error({ requestId, err }, "Unexpected error listing audit logs");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải nhật ký hệ thống.",
      500,
      requestId,
    );
  }
}
