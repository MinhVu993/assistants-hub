import "server-only";
import { prisma } from "@/server/db/prisma";
import type { AuthAdapter, AuthCredentials, AuthResult, AuthenticatedUser } from "../types";

export interface EmployeeCodeAuthAdapterOptions {
  findUserByEmployeeCode?: (employeeCode: string) => Promise<AuthenticatedUser | null>;
  verifyCredential?: (user: AuthenticatedUser, verificationCode: string) => Promise<boolean>;
}

async function defaultFindUserByEmployeeCode(
  employeeCode: string,
): Promise<AuthenticatedUser | null> {
  return prisma.user.findUnique({
    where: { employeeCode: employeeCode.trim().toUpperCase() },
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

/**
 * TODO: BUSINESS_DECISION (docs/OPEN_QUESTIONS.md #6)
 * Confirm the final 2nd-factor verification method with IT/HR for factory workers
 * without corporate email (e.g. DOB/CCCD suffix, HRIS-issued PIN, or OTP).
 * Currently validates non-empty verification credential as a configurable placeholder.
 */
async function defaultVerifyCredential(
  _user: AuthenticatedUser,
  verificationCode: string,
): Promise<boolean> {
  return verificationCode.trim().length >= 4;
}

export class EmployeeCodeAuthAdapter implements AuthAdapter {
  readonly provider = "employee_code";
  private readonly options: EmployeeCodeAuthAdapterOptions;

  constructor(options: EmployeeCodeAuthAdapterOptions = {}) {
    this.options = options;
  }

  async authenticate(input: AuthCredentials): Promise<AuthResult> {
    const employeeCode = input.employeeCode?.trim().toUpperCase();
    const verificationCode = input.verificationCode?.trim() ?? "";

    if (!employeeCode) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Vui lòng nhập mã nhân viên.",
        status: 400,
      };
    }

    if (!verificationCode) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Vui lòng nhập mã xác thực nhân viên.",
        status: 400,
      };
    }

    const findUser = this.options.findUserByEmployeeCode ?? defaultFindUserByEmployeeCode;
    const user = await findUser(employeeCode);

    if (!user) {
      return {
        ok: false,
        code: "INVALID_CREDENTIALS",
        message: "Mã nhân viên hoặc mã xác thực không chính xác.",
        status: 401,
      };
    }

    if (user.status === "INACTIVE") {
      return {
        ok: false,
        code: "USER_INACTIVE",
        message: "Tài khoản đã ngừng hoạt động. Vui lòng liên hệ Phòng Nhân sự.",
        status: 403,
      };
    }

    if (user.status === "LOCKED") {
      return {
        ok: false,
        code: "USER_LOCKED",
        message: "Tài khoản đang bị khóa. Vui lòng liên hệ Bộ phận IT.",
        status: 403,
      };
    }

    const verify = this.options.verifyCredential ?? defaultVerifyCredential;
    const isValid = await verify(user, verificationCode);

    if (!isValid) {
      return {
        ok: false,
        code: "INVALID_CREDENTIALS",
        message: "Mã nhân viên hoặc mã xác thực không chính xác.",
        status: 401,
      };
    }

    return { ok: true, user };
  }
}
