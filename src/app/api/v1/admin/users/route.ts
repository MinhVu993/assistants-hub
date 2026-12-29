import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { ForbiddenError, requireAccess } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { listUsersQuerySchema } from "@/modules/users/user.schema";
import { listUsers } from "@/modules/users/user.service";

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

    requireAccess(actor, PERMISSIONS.USER_MANAGE);

    const sp = request.nextUrl.searchParams;
    const parsed = listUsersQuerySchema.safeParse({
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      search: sp.get("search") || undefined,
      status: sp.get("status") || undefined,
      factoryCode: sp.get("factoryCode") || undefined,
      departmentCode: sp.get("departmentCode") || undefined,
      sortBy: sp.get("sortBy") ?? undefined,
      sortOrder: sp.get("sortOrder") ?? undefined,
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

    const result = await listUsers(parsed.data, actor);
    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(
        "FORBIDDEN",
        "Bạn không có quyền truy cập chức năng quản lý người dùng.",
        403,
        requestId,
      );
    }

    logger.error({ requestId, err }, "Unexpected error listing admin users");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải danh sách nhân viên.",
      500,
      requestId,
    );
  }
}
