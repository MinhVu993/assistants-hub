import { describe, expect, it, vi } from "vitest";
import {
  SESSION_COOKIE_NAME,
  createSessionCookieOptions,
  generateSessionToken,
  hashSessionToken,
} from "@/server/auth/session";
import { MockAuthAdapter } from "@/server/auth/adapters/mock-adapter";
import { EmployeeCodeAuthAdapter } from "@/server/auth/adapters/employee-code-adapter";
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

describe("EmployeeCodeAuthAdapter", () => {
  const activeUser: AuthenticatedUser = {
    id: "user-active-1",
    employeeCode: "DEMO-0011",
    displayName: "Demo Worker",
    email: "demo.0011@demo.local",
    status: "ACTIVE",
    preferredLocale: "vi-VN",
    authProvider: "employee_code",
  };

  it("returns 400 VALIDATION_ERROR when employeeCode or verificationCode is missing", async () => {
    const adapter = new EmployeeCodeAuthAdapter({
      findUserByEmployeeCode: vi.fn().mockResolvedValue(activeUser),
      verifyCredential: vi.fn().mockResolvedValue(true),
    });

    const missingCode = await adapter.authenticate({ verificationCode: "1234" });
    expect(missingCode.ok).toBe(false);
    if (!missingCode.ok) {
      expect(missingCode.code).toBe("VALIDATION_ERROR");
      expect(missingCode.status).toBe(400);
    }

    const missingSecret = await adapter.authenticate({ employeeCode: "DEMO-0011" });
    expect(missingSecret.ok).toBe(false);
    if (!missingSecret.ok) {
      expect(missingSecret.code).toBe("VALIDATION_ERROR");
      expect(missingSecret.status).toBe(400);
    }
  });

  it("returns 401 INVALID_CREDENTIALS for unknown user", async () => {
    const adapter = new EmployeeCodeAuthAdapter({
      findUserByEmployeeCode: vi.fn().mockResolvedValue(null),
      verifyCredential: vi.fn().mockResolvedValue(true),
    });

    const result = await adapter.authenticate({
      employeeCode: "UNKNOWN-999",
      verificationCode: "1234",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("INVALID_CREDENTIALS");
      expect(result.status).toBe(401);
    }
  });

  it("returns 401 INVALID_CREDENTIALS when verification code is wrong", async () => {
    const adapter = new EmployeeCodeAuthAdapter({
      findUserByEmployeeCode: vi.fn().mockResolvedValue(activeUser),
      verifyCredential: vi.fn().mockResolvedValue(false),
    });

    const result = await adapter.authenticate({
      employeeCode: "DEMO-0011",
      verificationCode: "wrong",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("INVALID_CREDENTIALS");
      expect(result.status).toBe(401);
    }
  });

  it("succeeds for active user with valid credentials", async () => {
    const adapter = new EmployeeCodeAuthAdapter({
      findUserByEmployeeCode: vi.fn().mockResolvedValue(activeUser),
      verifyCredential: vi.fn().mockResolvedValue(true),
    });

    const result = await adapter.authenticate({
      employeeCode: "demo-0011",
      verificationCode: "1234",
    });
    expect(result).toEqual({ ok: true, user: activeUser });
  });

  it("returns 401 INVALID_CREDENTIALS when credential is invalid even if user is INACTIVE or LOCKED", async () => {
    const inactiveUser: AuthenticatedUser = { ...activeUser, status: "INACTIVE" };
    const lockedUser: AuthenticatedUser = { ...activeUser, status: "LOCKED" };

    const inactiveAdapter = new EmployeeCodeAuthAdapter({
      findUserByEmployeeCode: vi.fn().mockResolvedValue(inactiveUser),
      verifyCredential: vi.fn().mockResolvedValue(false),
    });
    const inactiveRes = await inactiveAdapter.authenticate({
      employeeCode: "DEMO-0011",
      verificationCode: "wrong",
    });
    expect(inactiveRes.ok).toBe(false);
    if (!inactiveRes.ok) {
      expect(inactiveRes.code).toBe("INVALID_CREDENTIALS");
      expect(inactiveRes.status).toBe(401);
    }

    const lockedAdapter = new EmployeeCodeAuthAdapter({
      findUserByEmployeeCode: vi.fn().mockResolvedValue(lockedUser),
      verifyCredential: vi.fn().mockResolvedValue(false),
    });
    const lockedRes = await lockedAdapter.authenticate({
      employeeCode: "DEMO-0011",
      verificationCode: "wrong",
    });
    expect(lockedRes.ok).toBe(false);
    if (!lockedRes.ok) {
      expect(lockedRes.code).toBe("INVALID_CREDENTIALS");
      expect(lockedRes.status).toBe(401);
    }
  });
});
