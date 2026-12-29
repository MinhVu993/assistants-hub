import { NextResponse } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { readPrivateFile } from "@/server/storage/local-private-storage";
import {
  DocumentNotFoundError,
  resolveAuthorizedDocumentFile,
} from "@/modules/documents/document.service";

export const dynamic = "force-dynamic";

const INLINE_PREVIEW_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
]);

function buildSafeContentDisposition(
  disposition: "inline" | "attachment",
  fileName: string,
): string {
  const asciiFallback =
    fileName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .replace(/[^\x20-\x7E]/g, "_")
      .replace(/["\\\r\n]/g, "_") || "document";
  const encodedUtf8 = encodeURIComponent(fileName).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8}`;
}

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
    const isDownload = url.searchParams.get("download") === "1";

    const result = await resolveAuthorizedDocumentFile(id, versionId, actor, requestId);

    if (!isDownload && !INLINE_PREVIEW_MIMES.has(result.mimeType.toLowerCase())) {
      return errorResponse(
        "PREVIEW_UNSUPPORTED",
        "Định dạng tệp này không hỗ trợ xem trực tiếp. Vui lòng tải về để mở.",
        415,
        requestId,
      );
    }

    const dispositionHeader = buildSafeContentDisposition(
      isDownload ? "attachment" : "inline",
      result.fileName,
    );

    const commonHeaders = {
      "Content-Type": result.mimeType,
      "Content-Disposition": dispositionHeader,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "X-Request-Id": requestId,
    };

    // 1. Serve from local private storage if present
    const localBytes = await readPrivateFile(result.storageKey);
    if (localBytes) {
      return new NextResponse(new Uint8Array(localBytes), {
        status: 200,
        headers: {
          ...commonHeaders,
          "Content-Length": String(localBytes.byteLength),
        },
      });
    }

    // 2. Fallback to S3/MinIO presigned URL if external object storage is reachable
    if (result.downloadUrl.startsWith("http://") || result.downloadUrl.startsWith("https://")) {
      try {
        const upstream = await fetch(result.downloadUrl, {
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        });
        if (upstream.ok && upstream.body) {
          return new NextResponse(upstream.body, {
            status: 200,
            headers: commonHeaders,
          });
        }
      } catch {
        // Fall through to clear 404 message below
      }
    }

    return errorResponse(
      "FILE_NOT_FOUND",
      "Chưa tìm thấy nội dung tệp trên máy chủ lưu trữ. Vui lòng tải lại phiên bản tệp mới trong trang Quản trị Biểu mẫu.",
      404,
      requestId,
    );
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
