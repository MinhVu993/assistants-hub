import "server-only";
import { getEnv } from "@/server/env";
import type { AuthAdapter, AuthCredentials, AuthResult } from "../types";

export interface OidcAuthAdapterOptions {
  issuerUrl?: string;
  clientId?: string;
}

export class OidcAuthAdapter implements AuthAdapter {
  readonly provider = "oidc";
  private readonly options: OidcAuthAdapterOptions;

  constructor(options: OidcAuthAdapterOptions = {}) {
    this.options = options;
  }

  async authenticate(input: AuthCredentials): Promise<AuthResult> {
    void input;
    const issuerUrl =
      "issuerUrl" in this.options ? this.options.issuerUrl : getEnv().AUTH_ISSUER_URL;
    const clientId =
      "clientId" in this.options ? this.options.clientId : getEnv().AUTH_CLIENT_ID;

    if (!issuerUrl || !clientId) {
      return {
        ok: false,
        code: "NOT_CONFIGURED",
        message:
          "Đăng nhập SSO doanh nghiệp (OIDC) chưa được cấu hình. Vui lòng liên hệ Bộ phận IT.",
        status: 501,
      };
    }

    // Configured stub: actual authorization-code exchange with corporate IdP
    // will be wired once tenant credentials & callback URL are provisioned.
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message:
        "Luồng trao đổi mã xác thực OIDC/SSO đang chờ hoàn tất cấu hình IdP doanh nghiệp.",
      status: 501,
    };
  }
}
