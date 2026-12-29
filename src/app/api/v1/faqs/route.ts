import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { listFaqs } from "@/modules/faq/faq.service";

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
    const categorySlug = sp.get("category") || sp.get("categorySlug") || undefined;
    const search = sp.get("search") || sp.get("q") || undefined;
    const pageRaw = Number(sp.get("page") ?? "1");
    const pageSizeRaw = Number(sp.get("pageSize") ?? "20");

    const result = await listFaqs({
      categorySlug,
      search,
      page: Number.isFinite(pageRaw) ? pageRaw : 1,
      pageSize: Number.isFinite(pageSizeRaw) ? pageSizeRaw : 20,
    });

    return okResponse(result, requestId, 200);
  } catch (err) {
    logger.error({ requestId, err }, "Unexpected error listing FAQs");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải danh sách câu hỏi thường gặp.",
      500,
      requestId,
    );
  }
}
