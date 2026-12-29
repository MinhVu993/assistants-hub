import "server-only";
import { prisma } from "@/server/db/prisma";
import { getEnv } from "@/server/env";
import type { AuthAdapter, AuthCredentials, AuthResult, AuthenticatedUser } from "../types";

export interface MockAuthAdapterOptions {
  nodeEnv?: string;
  authProvider?: string;
  findUser?: (criteria: { employeeCode?: string; userId?: string }) => Promise<AuthenticatedUser | null>;
}

async function defaultFindUser(criteria: {
  employeeCode?: string;
  userId?: string;
}): Promise<AuthenticatedUser | null> {
  if (criteria.userId) {
    return prisma.user.findUnique({
      where: { id: criteria.userId },
      select: {
        id: true,
        employeeCode: true,
        displayName: true,
        email: true,
        status: true,
        preferredLocale: true,
        authProvider: true,
      },
    });
  }

  if (criteria.employeeCode) {
    return prisma.user.findUnique({
      where: { employeeCode: criteria.employeeCode.trim().toUpperCase() },
      select: {
        id: true,
        employeeCode: true,
        displayName: true,
        email: true,
        status: true,
        preferredLocale: true,
        authProvider: true,
      },
    });
  }

  return null;
}

export class MockAuthAdapter implements AuthAdapter {
  readonly provider = "mock";
  private readonly options: MockAuthAdapterOptions;

  constructor(options: MockAuthAdapterOptions = {}) {
    this.options = options;
  }

  async authenticate(input: AuthCredentials): Promise<AuthResult> {
    const nodeEnv = this.options.nodeEnv ?? getEnv().NODE_ENV;
    const authProvider = this.options.authProvider ?? getEnv().AUTH_PROVIDER;

    if (nodeEnv === "production" || authProvider !== "mock") {
      return {
        ok: false,
        code: "MOCK_FORBIDDEN_IN_PRODUCTION",
        message: "Mock authentication is disabled in production or when AUTH_PROVIDER is not mock.",
        status: 403,
      };
    }

    const employeeCode = input.employeeCode?.trim();
    const userId = input.userId?.trim();

    if (!employeeCode && !userId) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Vui lòng nhập mã nhân viên hoặc chọn tài khoản thử nghiệm.",
        status: 400,
      };
    }

    const findUser = this.options.findUser ?? defaultFindUser;
    const user = await findUser({ employeeCode, userId });

    if (!user) {
      return {
        ok: false,
        code: "INVALID_CREDENTIALS",
        message: "Không tìm thấy tài khoản nhân viên tương ứng.",
        status: 401,
      };
    }

    return { ok: true, user };
  }
}
