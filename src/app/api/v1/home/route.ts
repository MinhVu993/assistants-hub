import type { NextRequest } from "next/server";
import { getEmployeeHomeData } from "@/modules/home/home.service";
import { getCurrentSession } from "@/server/auth/session";
import {
  createRequestId,
  errorResponse,
  okResponse,
} from "@/server/http/response";
import { logger } from "@/server/logging/logger";

export async function GET(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const session = await getCurrentSession();

    if (!session) {
      return errorResponse(
        "UNAUTHORIZED",
        "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
        401,
        requestId,
      );
    }

    const query = request.nextUrl.searchParams.get("q") ?? undefined;
    const data = await getEmployeeHomeData(session.userId, query);

    return okResponse(data, requestId);
  } catch (err) {
    logger.error({ requestId, err }, "Failed to load employee home data");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Đã xảy ra lỗi hệ thống.",
      500,
      requestId,
    );
  }
}
