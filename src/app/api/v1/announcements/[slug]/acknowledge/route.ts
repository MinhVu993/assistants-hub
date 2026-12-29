import { NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/server/auth/session";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { createRequestId, errorResponse, okResponse } from "@/server/http/response";
import { logger } from "@/server/logging/logger";
import {
  AcknowledgementInvalidStateError,
  AcknowledgementNotFoundError,
  recordAnnouncementAcknowledgement,
} from "@/modules/acknowledgements/acknowledgement.service";

const acknowledgeBodySchema = z
  .object({
    userId: z.string().min(1).optional(),
  })
  .optional();

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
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

    const rawBody: unknown = await request.json().catch(() => undefined);
    const parsed = acknowledgeBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return errorResponse(
        "VALIDATION_ERROR",
        "Dữ liệu xác nhận không hợp lệ.",
        400,
        requestId,
        parsed.error.issues,
      );
    }

    const { slug } = await context.params;
    const interaction = await recordAnnouncementAcknowledgement(
      slug,
      session.userId,
      requestId,
      parsed.data?.userId,
    );
    return okResponse(interaction, requestId, 200);
  } catch (err) {
    if (err instanceof AcknowledgementNotFoundError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof AcknowledgementInvalidStateError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }
    if (err instanceof ForbiddenError) {
      return errorResponse(err.code, err.message, err.statusCode, requestId);
    }

    logger.error({ requestId, err }, "Unexpected error acknowledging announcement");
    return errorResponse(
      "INTERNAL_SERVER_ERROR",
      "Không thể xác nhận đã đọc thông báo.",
      500,
      requestId,
    );
  }
}
