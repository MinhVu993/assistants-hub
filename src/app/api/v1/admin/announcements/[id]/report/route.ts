import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  AcknowledgementNotFoundError,
  exportAnnouncementReportCsv,
  getAnnouncementReadAckReport,
} from "@/modules/acknowledgements/acknowledgement.service";

export async function GET(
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

    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format");

    if (format === "csv") {
      const { filename, csv } = await exportAnnouncementReportCsv(id, actor, requestId);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-Request-Id": requestId,
        },
      });
    }

    const report = await getAnnouncementReadAckReport(id, actor);
    return okResponse(report, requestId, 200);
  } catch (err) {
    if (err instanceof AcknowledgementNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error getting announcement report");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải báo cáo thông báo.",
      500,
      requestId,
    );
  }
}
