import { createRequestId, okResponse } from "@/server/http/response";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = createRequestId();
  return okResponse(
    {
      status: "ok",
      timestamp: new Date().toISOString(),
    },
    requestId,
    200
  );
}
