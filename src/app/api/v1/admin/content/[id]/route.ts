import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import { ImmutableVersionError } from "@/modules/content/content-state-machine";
import { updateContentDraftSchema } from "@/modules/content/content.schema";
import {
  ContentNotFoundError,
  createDraftRevision,
  getAdminContentById,
  updateContentDraft,
} from "@/modules/content/content.service";

export async function GET(
  _request: NextRequest,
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
    const content = await getAdminContentById(id, actor);
    return okResponse(content, requestId, 200);
  } catch (err) {
    if (err instanceof ContentNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error fetching admin content");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải chi tiết nội dung.",
      500,
      requestId,
    );
  }
}

export async function PATCH(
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

    const body: unknown = await request.json().catch(() => null);
    const parsed = updateContentDraftSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu cập nhật nội dung không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const { id } = await context.params;
    const result = parsed.data.createNewRevision
      ? await createDraftRevision(id, parsed.data, actor, requestId)
      : await updateContentDraft(id, parsed.data, actor, requestId);

    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof ContentNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ImmutableVersionError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error updating content draft");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể cập nhật bản nháp nội dung.",
      500,
      requestId,
    );
  }
}
