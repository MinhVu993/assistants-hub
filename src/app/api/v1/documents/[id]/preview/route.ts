import { NextResponse } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  DocumentNotFoundError,
  requestDocumentDownloadUrl,
} from "@/modules/documents/document.service";

export const dynamic = "force-dynamic";

const INLINE_PREVIEW_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
]);

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const requestId = createRequestId();
  try {
    const session = await getCurrentSession();
    if (!session) {
      return errorResponse("UNAUTHORIZED", "Vui lòng đăng nhập để xem tài liệu.", 401, requestId);
    }

    const actor = await loadActorContext(session.userId);
    if (!actor) {
      return errorResponse("UNAUTHORIZED", "Không tìm thấy ngữ cảnh người dùng.", 401, requestId);
    }

    const { id } = await context.params;
    const url = new URL(request.url);
    const versionId = url.searchParams.get("versionId") ?? undefined;

    const result = await requestDocumentDownloadUrl(id, versionId, actor, requestId);

    if (!INLINE_PREVIEW_MIMES.has(result.mimeType.toLowerCase())) {
      return errorResponse(
        "PREVIEW_UNSUPPORTED",
        "Định dạng tệp này không hỗ trợ xem trực tiếp. Vui lòng tải về để mở.",
        415,
        requestId,
      );
    }

    const upstream = await fetch(result.downloadUrl, { cache: "no-store" });
    if (!upstream.ok || !upstream.body) {
      return errorResponse(
        "STORAGE_UNAVAILABLE",
        "Không thể tải nội dung tệp từ kho lưu trữ nội bộ.",
        502,
        requestId,
      );
    }

    const safeFileName = result.fileName.replace(/["\r\n]/g, "_");
    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": result.mimeType,
        "Content-Disposition": `inline; filename="${safeFileName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "SAMEORIGIN",
        "X-Request-Id": requestId,
      },
    });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, 403, requestId);
    }
    if (err instanceof DocumentNotFoundError) {
      return errorResponse("NOT_FOUND", err.message, 404, requestId);
    }
    logger.error({ requestId, err }, "Failed to stream inline document preview");
    return errorResponse("INTERNAL_SERVER_ERROR", "Không thể hiển thị tài liệu.", 500, requestId);
  }
}
