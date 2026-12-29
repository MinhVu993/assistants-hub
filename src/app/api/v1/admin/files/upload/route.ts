import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { ForbiddenError, requireAccess } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  FileValidationError,
  computeSha256,
  generatePrivateStorageKey,
  validateMagicBytes,
  validateUploadMetadata,
} from "@/server/storage/file-validator";
import { savePrivateFile } from "@/server/storage/local-private-storage";
import { createPresignedUploadUrl } from "@/server/storage/object-storage";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await getCurrentSession();
    if (!session) {
      return errorResponse("UNAUTHORIZED", "Vui lòng đăng nhập.", 401, requestId);
    }

    const actor = await loadActorContext(session.userId);
    if (!actor) {
      return errorResponse("UNAUTHORIZED", "Không tìm thấy người dùng.", 401, requestId);
    }

    requireAccess(actor, PERMISSIONS.DOCUMENT_UPLOAD);

    const formData = await request.formData().catch(() => null);
    const file = formData?.get("file");
    if (!(file instanceof File)) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Vui lòng đính kèm tệp hợp lệ (field: file).",
        400,
        requestId,
      );
    }

    const validated = validateUploadMetadata({
      fileName: file.name,
      mimeType: file.type || "application/pdf",
      fileSize: file.size,
    });

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);

    if (!validateMagicBytes(bytes, validated.extension)) {
      return errorResponse(
        "FILE_VALIDATION_ERROR",
        "Nội dung tệp không khớp với định dạng khai báo (kiểm tra magic bytes thất bại).",
        400,
        requestId,
      );
    }

    const checksum = computeSha256(bytes);
    const storageKey = generatePrivateStorageKey(validated.extension);

    // 1. Always persist to server private storage (outside public/)
    await savePrivateFile(storageKey, bytes);

    // 2. Best-effort replication to S3/MinIO if configured & reachable
    try {
      const s3UploadUrl = createPresignedUploadUrl({
        storageKey,
        contentType: validated.mimeType,
        expiresInSeconds: 300,
      });
      await fetch(s3UploadUrl, {
        method: "PUT",
        headers: { "Content-Type": validated.mimeType },
        body: bytes,
        signal: AbortSignal.timeout(3000),
      });
    } catch {
      // S3/MinIO is optional in local/on-prem mode; private disk copy is authoritative
    }

    return okResponse(
      {
        storageKey,
        originalFileName: file.name,
        mimeType: validated.mimeType,
        fileSize: validated.fileSize,
        checksum,
      },
      requestId,
      201,
    );
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, 403, requestId);
    }
    if (err instanceof FileValidationError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    logger.error({ requestId, err }, "Failed to upload private document file");
    return errorResponse("INTERNAL_SERVER_ERROR", "Không thể tải tệp lên hệ thống.", 500, requestId);
  }
}
