import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";

const SENSITIVE_KEY_PATTERN = /(password|token|secret)/i;

export function sanitizeAuditPayload(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditPayload(item));
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "object") {
    const sanitized: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        continue;
      }
      sanitized[key] = sanitizeAuditPayload(val);
    }
    return sanitized;
  }

  return value;
}

export interface RecordAuditLogInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeJson?: unknown;
  afterJson?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

export async function recordAuditLog(
  input: RecordAuditLogInput,
  tx?: Prisma.TransactionClient,
) {
  const client = tx ?? prisma;

  const beforeJson =
    input.beforeJson !== undefined
      ? (sanitizeAuditPayload(input.beforeJson) as Prisma.InputJsonValue)
      : undefined;
  const afterJson =
    input.afterJson !== undefined
      ? (sanitizeAuditPayload(input.afterJson) as Prisma.InputJsonValue)
      : undefined;

  return client.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      beforeJson,
      afterJson,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      requestId: input.requestId ?? null,
    },
  });
}
