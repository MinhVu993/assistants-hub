import { NextRequest } from "next/server";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  createAnnouncementDraftSchema,
  listAdminAnnouncementsQuerySchema,
} from "@/modules/announcements/announcement.schema";
import {
  createAnnouncementDraft,
  listAdminAnnouncements,
} from "@/modules/announcements/announcement.service";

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

    const actor = await loadActorContext(session.userId);
    if (!actor) {
      return errorResponse(
        "UNAUTHORIZED",
        "Không tìm thấy thông tin tài khoản.",
        401,
        requestId,
      );
    }

    const sp = request.nextUrl.searchParams;
    const parsed = listAdminAnnouncementsQuerySchema.safeParse({
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      search: sp.get("search") || undefined,
      status: sp.get("status") || undefined,
      priority: sp.get("priority") || undefined,
    });

    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Tham số truy vấn không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const result = await listAdminAnnouncements(parsed.data, actor);
    return okResponse(result, requestId, 200);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error listing admin announcements");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tải danh sách thông báo quản trị.",
      500,
      requestId,
    );
  }
}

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

    const body: unknown = await request.json().catch(() => null);
    const parsed = createAnnouncementDraftSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu tạo thông báo không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const created = await createAnnouncementDraft(parsed.data, actor, requestId);
    return okResponse(created, requestId, 201);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error creating announcement draft");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể tạo bản nháp thông báo.",
      500,
      requestId,
    );
  }
}
