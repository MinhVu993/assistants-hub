import { getCurrentSession } from "@/server/auth/session";
import { listActiveExternalApplications } from "@/modules/integrations/external-app.service";
import {
  createRequestId,
  errorResponse,
  okResponse,
} from "@/server/http/response";
import { logger } from "@/server/logging/logger";

export async function GET() {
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

    const items = await listActiveExternalApplications(session.userId);
    return okResponse({ items }, requestId, 200);
  } catch (err) {
    logger.error(
      { requestId, err },
      "Unexpected error loading external applications",
    );
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải danh sách ứng dụng liên kết.",
      500,
      requestId,
    );
  }
}
