import net from "node:net";
import {
  createRequestId,
  errorResponse,
  okResponse,
} from "@/server/http/response";

export const dynamic = "force-dynamic";

function checkTcpConnectivity(
  host: string,
  port: number,
  timeoutMs: number = 2000
): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const finish = (result: boolean) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(result);
      }
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));

    socket.connect(port, host);
  });
}

export async function GET() {
  const requestId = createRequestId();
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    return errorResponse(
      "SERVICE_UNAVAILABLE",
      "Database connection is not configured",
      503,
      requestId
    );
  }

  try {
    const parsed = new URL(databaseUrl);
    const host = parsed.hostname;
    const port = parsed.port ? Number(parsed.port) : 5432;

    if (!host || Number.isNaN(port)) {
      return errorResponse(
        "SERVICE_UNAVAILABLE",
        "Database configuration is invalid",
        503,
        requestId
      );
    }

    const reachable = await checkTcpConnectivity(host, port, 2000);
    if (!reachable) {
      return errorResponse(
        "SERVICE_UNAVAILABLE",
        "Database is unreachable",
        503,
        requestId
      );
    }

    return okResponse(
      {
        status: "ready",
        checks: {
          database: "ok",
        },
        timestamp: new Date().toISOString(),
      },
      requestId,
      200
    );
  } catch {
    return errorResponse(
      "SERVICE_UNAVAILABLE",
      "Readiness check failed",
      503,
      requestId
    );
  }
}
