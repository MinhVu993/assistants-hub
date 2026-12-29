import "server-only";
import { EmployeeCodeAuthAdapter } from "./adapters/employee-code-adapter";
import { MockAuthAdapter } from "./adapters/mock-adapter";
import { OidcAuthAdapter } from "./adapters/oidc-adapter";
import type { AuthAdapter, AuthCredentials, AuthResult } from "./types";

export function resolveAuthAdapter(provider: string): AuthAdapter | null {
  switch (provider) {
    case "mock":
      return new MockAuthAdapter();
    case "employee_code":
      return new EmployeeCodeAuthAdapter();
    case "oidc":
      return new OidcAuthAdapter();
    default:
      return null;
  }
}

export async function authenticateUser(
  provider: string,
  input: AuthCredentials,
  deps?: { adapter?: AuthAdapter },
): Promise<AuthResult> {
  const adapter = deps?.adapter ?? resolveAuthAdapter(provider);
  if (!adapter) {
    return {
      ok: false,
      code: "INVALID_PROVIDER",
      message: "Phương thức đăng nhập không được hỗ trợ.",
      status: 400,
    };
  }

  const result = await adapter.authenticate(input);
  if (!result.ok) {
    return result;
  }

  if (result.user.status === "INACTIVE") {
    return {
      ok: false,
      code: "USER_INACTIVE",
      message: "Tài khoản đã ngừng hoạt động. Vui lòng liên hệ Phòng Nhân sự.",
      status: 403,
    };
  }

  if (result.user.status === "LOCKED") {
    return {
      ok: false,
      code: "USER_LOCKED",
      message: "Tài khoản đang bị khóa. Vui lòng liên hệ Bộ phận IT.",
      status: 403,
    };
  }

  return result;
}
