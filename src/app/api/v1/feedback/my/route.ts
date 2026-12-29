import { NextRequest } from "next/server";
import type { FeedbackStatus } from "@prisma/client";
import { getCurrentSession } from "@/server/auth/session";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { listMyFeedbackTickets } from "@/modules/feedback/feedback.service";

const VALID_STATUSES: ReadonlySet<string> = new Set([
  "OPEN",
  "IN_PROGRESS",
  "WAITING_FOR_EMPLOYEE",
  "RESOLVED",
  "CLOSED",
]);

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
    const statusParam = sp.get("status");
    const status =
      statusParam && VALID_STATUSES.has(statusParam)
        ? (statusParam as FeedbackStatus)
        : undefined;
    const pageRaw = Number(sp.get("page") ?? "1");
    const pageSizeRaw = Number(sp.get("pageSize") ?? "20");

    const result = await listMyFeedbackTickets(session.userId, {
      status,
      page: Number.isFinite(pageRaw) ? pageRaw : 1,
      pageSize: Number.isFinite(pageSizeRaw) ? pageSizeRaw : 20,
    });

    return okResponse(result, requestId, 200);
  } catch (err) {
    logger.error({ requestId, err }, "Unexpected error listing user feedback tickets");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải danh sách phản ánh của bạn.",
      500,
      requestId,
    );
  }
}
