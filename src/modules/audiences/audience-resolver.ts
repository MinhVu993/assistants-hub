import { PERMISSIONS } from "@/server/authorization/permissions";
import {
  ForbiddenError,
  type ActorContext,
  type ScopeType,
} from "@/server/authorization/policy-engine";

export interface TargetRuleInput {
  scopeType: ScopeType;
  scopeId?: string | null;
  specificUserId?: string | null;
}

export interface AudienceProfileInput {
  userId: string;
  factoryId?: string | null;
  divisionId?: string | null;
  departmentId?: string | null;
  sectionId?: string | null;
  lineId?: string | null;
}

export function assertTargetsWithinActorScope(
  targets: TargetRuleInput[],
  actor: ActorContext,
): void {
  if (actor.status !== "ACTIVE") {
    throw new ForbiddenError(`Actor status is ${actor.status}`);
  }

  const hasCompanyScope = actor.scopes.some((s) => s.scopeType === "COMPANY");
  const hasCompanyWidePermission = actor.permissions.includes(
    PERMISSIONS.ANNOUNCEMENT_PUBLISH_COMPANY_WIDE,
  );

  for (const target of targets) {
    if (target.scopeType === "COMPANY") {
      if (!hasCompanyScope || !hasCompanyWidePermission) {
        throw new ForbiddenError(
          "Company-wide targeting requires COMPANY scope and announcement:publish_company_wide permission",
        );
      }
      continue;
    }

    if (hasCompanyScope) {
      continue;
    }

    const coveredByScope = actor.scopes.some(
      (scope) =>
        scope.scopeType === target.scopeType &&
        Boolean(scope.scopeId) &&
        scope.scopeId === target.scopeId,
    );

    if (!coveredByScope) {
      throw new ForbiddenError(
        `Actor organizational scope does not cover target ${target.scopeType}:${target.scopeId ?? "null"}`,
      );
    }
  }
}

export function matchesAnyTargetRule(
  profile: AudienceProfileInput,
  targets: TargetRuleInput[],
): boolean {
  if (targets.length === 0) {
    return false;
  }

  return targets.some((target) => {
    if (target.specificUserId && profile.userId === target.specificUserId) {
      return true;
    }

    switch (target.scopeType) {
      case "COMPANY":
        return true;
      case "FACTORY":
        return Boolean(target.scopeId && profile.factoryId === target.scopeId);
      case "DIVISION":
        return Boolean(target.scopeId && profile.divisionId === target.scopeId);
      case "DEPARTMENT":
        return Boolean(target.scopeId && profile.departmentId === target.scopeId);
      case "SECTION":
        return Boolean(target.scopeId && profile.sectionId === target.scopeId);
      case "LINE":
        return Boolean(target.scopeId && profile.lineId === target.scopeId);
      default:
        return false;
    }
  });
}

export function buildFanoutIdempotencyKey(
  announcementId: string,
  versionNumber: number,
): string {
  return `publish:announcement:${announcementId}:v${versionNumber}`;
}

export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  if (chunkSize <= 0) {
    throw new RangeError("chunkSize must be greater than 0");
  }

  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}
