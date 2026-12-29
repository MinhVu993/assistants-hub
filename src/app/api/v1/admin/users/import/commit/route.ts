import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { ForbiddenError, requireAccess } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { csvCommitRequestSchema } from "@/modules/users/user.schema";
import {
  commitEmployeeCsvImport,
  CsvImportValidationError,
} from "@/modules/users/csv-import.service";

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

    requireAccess(actor, PERMISSIONS.USER_IMPORT);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(
        "INVALID_JSON",
        "Dữ liệu gửi lên không đúng định dạng JSON.",
        400,
        requestId,
      );
    }

    const parsed = csvCommitRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Danh sách dòng import không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const result = await commitEmployeeCsvImport(parsed.data.rows, actor, requestId);
    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(
        "FORBIDDEN",
        "Bạn không có quyền import dữ liệu nhân viên.",
        403,
        requestId,
      );
    }

    if (err instanceof CsvImportValidationError) {
      return errorResponse(
        err.code,
        err.message,
        err.statusCode,
        requestId,
        err.details,
      );
    }

    logger.error({ requestId, err }, "Unexpected error committing CSV import");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể hoàn tất import nhân viên.",
      500,
      requestId,
    );
  }
}
