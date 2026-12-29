import { describe, expect, it, vi } from "vitest";
import {
  SESSION_COOKIE_NAME,
  createSessionCookieOptions,
  generateSessionToken,
  hashSessionToken,
} from "@/server/auth/session";
import { MockAuthAdapter } from "@/server/auth/adapters/mock-adapter";
import { OidcAuthAdapter } from "@/server/auth/adapters/oidc-adapter";
import { authenticateUser } from "@/server/auth/auth-service";
import type { AuthAdapter, AuthenticatedUser } from "@/server/auth/types";

describe("session helpers", () => {
  it("exports the expected session cookie name", () => {
    expect(SESSION_COOKIE_NAME).toBe("ehub_session");
  });

  it("hashSessionToken produces deterministic HMAC-SHA256 hex digest and differs across secrets/tokens", () => {
    const tokenA = "token-alpha-123456";
    const tokenB = "token-beta-123456";
    const secretA = "super-secret-key-a-123456";
    const secretB = "super-secret-key-b-123456";

    const hash1 = hashSessionToken(tokenA, secretA);
    const hash2 = hashSessionToken(tokenA, secretA);
    const hashDiffToken = hashSessionToken(tokenB, secretA);
    const hashDiffSecret = hashSessionToken(tokenA, secretB);

    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hashDiffToken);
    expect(hash1).not.toBe(hashDiffSecret);
  });

  it("generateSessionToken returns a 64-char hex token and is unique", () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();
    expect(t1).toMatch(/^[a-f0-9]{64}$/);
    expect(t1).not.toBe(t2);
  });

  it("createSessionCookieOptions sets httpOnly, sameSite lax, path / and secure based on isProd", () => {
    const prodOpts = createSessionCookieOptions(true);
    expect(prodOpts).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });

    const devOpts = createSessionCookieOptions(false);
    expect(devOpts).toMatchObject({
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/",
    });
  });
});

describe("MockAuthAdapter", () => {
  it("rejects execution when NODE_ENV is production", async () => {
    const adapter = new MockAuthAdapter({
      nodeEnv: "production",
      authProvider: "mock",
    });

    const result = await adapter.authenticate({ employeeCode: "DEMO-0001" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("MOCK_FORBIDDEN_IN_PRODUCTION");
      expect(result.status).toBe(403);
    }
  });
});

describe("OidcAuthAdapter", () => {
  it("returns structured NOT_CONFIGURED error when AUTH_ISSUER_URL is missing", async () => {
    const adapter = new OidcAuthAdapter({
      issuerUrl: undefined,
      clientId: undefined,
    });

    const result = await adapter.authenticate({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("NOT_CONFIGURED");
      expect(result.status).toBe(501);
    }
  });
});

describe("authenticateUser", () => {
  const makeAdapterReturning = (user: AuthenticatedUser): AuthAdapter => ({
    provider: "mock",
    authenticate: vi.fn().mockResolvedValue({ ok: true, user }),
  });

  it("rejects INACTIVE users even if credentials match", async () => {
    const adapter = makeAdapterReturning({
      id: "user-inactive",
      employeeCode: "DEMO-0099",
      displayName: "Inactive Worker",
      email: "inactive@demo.local",
      status: "INACTIVE",
      preferredLocale: "vi-VN",
      authProvider: "mock",
    });

    const result = await authenticateUser("mock", { employeeCode: "DEMO-0099" }, { adapter });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("USER_INACTIVE");
      expect(result.status).toBe(403);
    }
  });

  it("rejects LOCKED users even if credentials match", async () => {
    const adapter = makeAdapterReturning({
      id: "user-locked",
      employeeCode: "DEMO-0098",
      displayName: "Locked Worker",
      email: "locked@demo.local",
      status: "LOCKED",
      preferredLocale: "vi-VN",
      authProvider: "mock",
    });

    const result = await authenticateUser("mock", { employeeCode: "DEMO-0098" }, { adapter });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("USER_LOCKED");
      expect(result.status).toBe(403);
    }
  });
});
