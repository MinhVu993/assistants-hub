import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/server/db/prisma";
import { getEnv } from "@/server/env";
import type { SessionInfo } from "./types";

export const SESSION_COOKIE_NAME = "ehub_session";
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export class UnauthorizedError extends Error {
  readonly code = "UNAUTHORIZED";
  readonly status = 401;

  constructor(message = "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashSessionToken(token: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(token).digest("hex");
}

export interface SessionCookieOptions {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  expires?: Date;
}

export function createSessionCookieOptions(
  isProd: boolean,
  expiresAt?: Date,
): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    ...(expiresAt ? { expires: expiresAt } : {}),
  };
}

export async function createUserSession(userId: string): Promise<{
  rawToken: string;
  sessionId: string;
  expiresAt: Date;
}> {
  const env = getEnv();
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken, env.SESSION_SECRET);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const session = await prisma.userSession.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
    },
    select: {
      id: true,
      expiresAt: true,
    },
  });

  return {
    rawToken,
    sessionId: session.id,
    expiresAt: session.expiresAt,
  };
}

export async function getCurrentSession(): Promise<SessionInfo | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  const env = getEnv();
  const tokenHash = hashSessionToken(rawToken, env.SESSION_SECRET);
  const now = new Date();

  const session = await prisma.userSession.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      revokedAt: true,
      user: {
        select: {
          id: true,
          employeeCode: true,
          displayName: true,
          email: true,
          status: true,
          preferredLocale: true,
          authProvider: true,
        },
      },
    },
  });

  if (!session || session.revokedAt !== null || session.expiresAt <= now) {
    return null;
  }

  if (session.user.status !== "ACTIVE") {
    return null;
  }

  return {
    sessionId: session.id,
    userId: session.userId,
    expiresAt: session.expiresAt,
    user: session.user,
  };
}

export async function requireSession(): Promise<SessionInfo> {
  const session = await getCurrentSession();
  if (!session) {
    throw new UnauthorizedError();
  }
  return session;
}

export async function revokeCurrentSession(): Promise<{
  revoked: boolean;
  sessionId?: string;
  userId?: string;
}> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return { revoked: false };
  }

  const env = getEnv();
  const tokenHash = hashSessionToken(rawToken, env.SESSION_SECRET);

  const existing = await prisma.userSession.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, revokedAt: true },
  });

  if (!existing) {
    return { revoked: false };
  }

  if (existing.revokedAt === null) {
    await prisma.userSession.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });
  }

  return {
    revoked: true,
    sessionId: existing.id,
    userId: existing.userId,
  };
}
