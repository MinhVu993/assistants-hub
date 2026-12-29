import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { ForbiddenError, requireAccess } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { csvPreviewRequestSchema } from "@/modules/users/user.schema";
import {
  loadCsvValidationContext,
  previewEmployeeCsv,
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

    const parsed = csvPreviewRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu CSV không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const { existingEmployeeCodes, validOrgCodes } = await loadCsvValidationContext();
    const preview = previewEmployeeCsv(
      parsed.data.csvText,
      existingEmployeeCodes,
      validOrgCodes,
    );

    return okResponse(preview, requestId, 200);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(
        "FORBIDDEN",
        "Bạn không có quyền import dữ liệu nhân viên.",
        403,
        requestId,
      );
    }

    logger.error({ requestId, err }, "Unexpected error previewing CSV import");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể kiểm tra tệp CSV.",
      500,
      requestId,
    );
  }
}
