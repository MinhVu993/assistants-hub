import type { PermissionCode } from "./permissions";

export type ActorStatus = "ACTIVE" | "INACTIVE" | "LOCKED";

export type ScopeType =
  | "COMPANY"
  | "FACTORY"
  | "DIVISION"
  | "DEPARTMENT"
  | "SECTION"
  | "LINE";

export interface ActorScope {
  scopeType: ScopeType;
  scopeId: string | null;
}

export interface ActorContext {
  userId: string;
  status: ActorStatus;
  roles: string[];
  permissions: string[];
  scopes: ActorScope[];
}

export interface OrgScopeTarget {
  factoryId?: string | null;
  divisionId?: string | null;
  departmentId?: string | null;
  sectionId?: string | null;
  lineId?: string | null;
  companyWide?: boolean;
}

export interface AccessDecision {
  allowed: boolean;
  reason?: string;
}

export class ForbiddenError extends Error {
  public readonly statusCode = 403;
  public readonly code = "FORBIDDEN";

  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

function matchesTargetScope(scopes: ActorScope[], targetScope: OrgScopeTarget): boolean {
  if (targetScope.companyWide === true) {
    return scopes.some((scope) => scope.scopeType === "COMPANY");
  }

  return scopes.some((scope) => {
    switch (scope.scopeType) {
      case "COMPANY":
        return true;
      case "FACTORY":
        return Boolean(scope.scopeId && targetScope.factoryId === scope.scopeId);
      case "DIVISION":
        return Boolean(scope.scopeId && targetScope.divisionId === scope.scopeId);
      case "DEPARTMENT":
        return Boolean(scope.scopeId && targetScope.departmentId === scope.scopeId);
      case "SECTION":
        return Boolean(scope.scopeId && targetScope.sectionId === scope.scopeId);
      case "LINE":
        return Boolean(scope.scopeId && targetScope.lineId === scope.scopeId);
      default:
        return false;
    }
  });
}

export function evaluateAccess(
  actor: ActorContext,
  permission: PermissionCode,
  targetScope?: OrgScopeTarget,
): AccessDecision {
  if (actor.status !== "ACTIVE") {
    return {
      allowed: false,
      reason: `Actor status is ${actor.status}`,
    };
  }

  if (!actor.permissions.includes(permission)) {
    return {
      allowed: false,
      reason: `Missing required permission: ${permission}`,
    };
  }

  if (!targetScope) {
    return { allowed: true };
  }

  if (!matchesTargetScope(actor.scopes, targetScope)) {
    return {
      allowed: false,
      reason: "Actor organizational scope does not cover target scope",
    };
  }

  return { allowed: true };
}

export function requireAccess(
  actor: ActorContext,
  permission: PermissionCode,
  targetScope?: OrgScopeTarget,
): void {
  const decision = evaluateAccess(actor, permission, targetScope);
  if (!decision.allowed) {
    throw new ForbiddenError(decision.reason ?? "Forbidden");
  }
}

export function assertNotSelfApproval(creatorId: string, actorId: string): void {
  if (creatorId === actorId) {
    throw new ForbiddenError("Self-approval is not permitted");
  }
}

export function assertSelfActionOnly(sessionUserId: string, targetUserId: string): void {
  if (sessionUserId !== targetUserId) {
    throw new ForbiddenError("Action may only be performed for the authenticated user");
  }
}
