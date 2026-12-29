import "server-only";
import crypto from "node:crypto";
import { NextResponse } from "next/server";

export function createRequestId(): string {
  return crypto.randomUUID();
}

export function okResponse<T>(
  data: T,
  requestId: string = createRequestId(),
  status: number = 200
): NextResponse {
  return NextResponse.json(
    {
      data,
      meta: {
        requestId,
      },
    },
    { status }
  );
}

function sanitizeDetailValue(value: unknown): unknown {
  if (value instanceof Error) {
    return { name: value.name, message: value.message };
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeDetailValue);
  }
  if (value !== null && typeof value === "object") {
    const sanitized: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.toLowerCase() === "stack") {
        continue;
      }
      sanitized[key] = sanitizeDetailValue(val);
    }
    return sanitized;
  }
  return value;
}

export function errorResponse(
  code: string,
  message: string,
  status: number,
  requestId: string = createRequestId(),
  details?: unknown[]
): NextResponse {
  const sanitizedDetails = Array.isArray(details)
    ? details.map(sanitizeDetailValue)
    : undefined;

  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(sanitizedDetails !== undefined ? { details: sanitizedDetails } : {}),
        requestId,
      },
    },
    { status }
  );
}
