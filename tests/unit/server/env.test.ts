import { describe, expect, it } from "vitest";
import { parseEnv } from "@/server/env";

describe("parseEnv", () => {
  const validDevEnv = {
    NODE_ENV: "development",
    DATABASE_URL: "postgresql://employee_hub:employee_hub_dev@localhost:5432/employee_hub",
    AUTH_PROVIDER: "mock",
    SESSION_SECRET: "dev-session-secret-change-in-production-32chars",
  };

  it("throws a clear validation error when DATABASE_URL is missing", () => {
    const { DATABASE_URL: _removed, ...envWithoutDb } = validDevEnv;
    void _removed;

    expect(() => parseEnv(envWithoutDb)).toThrow(/DATABASE_URL/i);
  });

  it("throws a security error when NODE_ENV=production and AUTH_PROVIDER=mock", () => {
    expect(() =>
      parseEnv({
        ...validDevEnv,
        NODE_ENV: "production",
        AUTH_PROVIDER: "mock",
        SESSION_SECRET: "prod-strong-secret-value-at-least-32-chars",
      }),
    ).toThrow(/AUTH_PROVIDER=mock.*production|production.*AUTH_PROVIDER=mock/i);
  });

  it("throws a security error when NODE_ENV=production and SESSION_SECRET is omitted or uses the dev default", () => {
    const { SESSION_SECRET: _removed, ...envWithoutSecret } = validDevEnv;
    void _removed;

    expect(() =>
      parseEnv({
        ...envWithoutSecret,
        NODE_ENV: "production",
        AUTH_PROVIDER: "oidc",
      }),
    ).toThrow(/SESSION_SECRET/i);

    expect(() =>
      parseEnv({
        ...validDevEnv,
        NODE_ENV: "production",
        AUTH_PROVIDER: "oidc",
      }),
    ).toThrow(/SESSION_SECRET/i);
  });

  it("parses valid development env and defaults APP_TIMEZONE and DEFAULT_LOCALE", () => {
    const parsed = parseEnv(validDevEnv);

    expect(parsed.NODE_ENV).toBe("development");
    expect(parsed.DATABASE_URL).toBe(validDevEnv.DATABASE_URL);
    expect(parsed.AUTH_PROVIDER).toBe("mock");
    expect(parsed.APP_TIMEZONE).toBe("Asia/Ho_Chi_Minh");
    expect(parsed.DEFAULT_LOCALE).toBe("vi-VN");
  });
});
