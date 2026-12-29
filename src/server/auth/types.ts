import "server-only";
import type { UserStatus } from "@prisma/client";

export type AuthProviderType = "mock" | "employee_code" | "oidc" | "saml";

export type AuthErrorCode =
  | "INVALID_CREDENTIALS"
  | "USER_INACTIVE"
  | "USER_LOCKED"
  | "MOCK_FORBIDDEN_IN_PRODUCTION"
  | "NOT_CONFIGURED"
  | "INVALID_PROVIDER"
  | "VALIDATION_ERROR";

export interface AuthCredentials {
  employeeCode?: string;
  userId?: string;
  verificationCode?: string;
  oidcCode?: string;
}

export interface AuthenticatedUser {
  id: string;
  employeeCode: string | null;
  displayName: string;
  email: string | null;
  status: UserStatus;
  preferredLocale: string;
  authProvider: string;
}

export type AuthResult =
  | {
      ok: true;
      user: AuthenticatedUser;
    }
  | {
      ok: false;
      code: AuthErrorCode;
      message: string;
      status: number;
    };

export interface AuthAdapter {
  readonly provider: string;
  authenticate(input: AuthCredentials): Promise<AuthResult>;
}

export interface SessionInfo {
  sessionId: string;
  userId: string;
  expiresAt: Date;
  user: AuthenticatedUser;
}
