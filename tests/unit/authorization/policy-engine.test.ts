import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "@/server/authorization/permissions";
import {
  type ActorContext,
  ForbiddenError,
  assertNotSelfApproval,
  assertSelfActionOnly,
  evaluateAccess,
  requireAccess,
} from "@/server/authorization/policy-engine";

describe("policy-engine", () => {
  it("denies inactive and locked actors even when they hold the permission and COMPANY scope", () => {
    const inactiveActor: ActorContext = {
      userId: "user-inactive",
      status: "INACTIVE",
      roles: ["CONTENT_MANAGER"],
      permissions: [PERMISSIONS.CONTENT_READ, PERMISSIONS.CONTENT_CREATE],
      scopes: [{ scopeType: "COMPANY", scopeId: null }],
    };

    const lockedActor: ActorContext = {
      ...inactiveActor,
      userId: "user-locked",
      status: "LOCKED",
    };

    expect(evaluateAccess(inactiveActor, PERMISSIONS.CONTENT_READ).allowed).toBe(false);
    expect(evaluateAccess(lockedActor, PERMISSIONS.CONTENT_CREATE).allowed).toBe(false);

    expect(() => requireAccess(inactiveActor, PERMISSIONS.CONTENT_READ)).toThrow(ForbiddenError);
    expect(() => requireAccess(lockedActor, PERMISSIONS.CONTENT_CREATE)).toThrow(ForbiddenError);
  });

  it("denies employee admin permissions such as user:manage and content:create", () => {
    const employee: ActorContext = {
      userId: "user-emp",
      status: "ACTIVE",
      roles: ["EMPLOYEE"],
      permissions: [PERMISSIONS.CONTENT_READ],
      scopes: [{ scopeType: "LINE", scopeId: "line-01" }],
    };

    expect(evaluateAccess(employee, PERMISSIONS.CONTENT_READ).allowed).toBe(true);
    expect(evaluateAccess(employee, PERMISSIONS.USER_MANAGE).allowed).toBe(false);
    expect(evaluateAccess(employee, PERMISSIONS.CONTENT_CREATE).allowed).toBe(false);
  });

  it("allows department-scoped contributor on matching department, denies other department and companyWide", () => {
    const contributor: ActorContext = {
      userId: "user-contrib",
      status: "ACTIVE",
      roles: ["CONTENT_CONTRIBUTOR"],
      permissions: [PERMISSIONS.CONTENT_CREATE, PERMISSIONS.ANNOUNCEMENT_CREATE],
      scopes: [{ scopeType: "DEPARTMENT", scopeId: "dept-prod" }],
    };

    expect(
      evaluateAccess(contributor, PERMISSIONS.CONTENT_CREATE, { departmentId: "dept-prod" }).allowed,
    ).toBe(true);

    expect(
      evaluateAccess(contributor, PERMISSIONS.CONTENT_CREATE, { departmentId: "dept-hr" }).allowed,
    ).toBe(false);

    expect(
      evaluateAccess(contributor, PERMISSIONS.ANNOUNCEMENT_CREATE, { companyWide: true }).allowed,
    ).toBe(false);
  });

  it("allows COMPANY-scoped actor on any factory/department and companyWide targets", () => {
    const companyManager: ActorContext = {
      userId: "user-company",
      status: "ACTIVE",
      roles: ["CONTENT_MANAGER"],
      permissions: [PERMISSIONS.CONTENT_PUBLISH, PERMISSIONS.ANNOUNCEMENT_PUBLISH_COMPANY_WIDE],
      scopes: [{ scopeType: "COMPANY", scopeId: null }],
    };

    expect(
      evaluateAccess(companyManager, PERMISSIONS.CONTENT_PUBLISH, {
        factoryId: "fac-01",
        departmentId: "dept-hr",
      }).allowed,
    ).toBe(true);

    expect(
      evaluateAccess(companyManager, PERMISSIONS.ANNOUNCEMENT_PUBLISH_COMPANY_WIDE, {
        companyWide: true,
      }).allowed,
    ).toBe(true);
  });

  it("denies SYSTEM_ADMIN document:download_sensitive when not explicitly granted", () => {
    const sysAdmin: ActorContext = {
      userId: "user-sysadmin",
      status: "ACTIVE",
      roles: ["SYSTEM_ADMIN"],
      permissions: [PERMISSIONS.USER_MANAGE, PERMISSIONS.ORG_MANAGE, PERMISSIONS.AUDIT_READ],
      scopes: [{ scopeType: "COMPANY", scopeId: null }],
    };

    expect(evaluateAccess(sysAdmin, PERMISSIONS.USER_MANAGE).allowed).toBe(true);
    expect(evaluateAccess(sysAdmin, PERMISSIONS.DOCUMENT_DOWNLOAD_SENSITIVE).allowed).toBe(false);
  });

  it("matches FACTORY, DIVISION, SECTION, and LINE scopes accurately", () => {
    const scopedActor: ActorContext = {
      userId: "user-multi-scope",
      status: "ACTIVE",
      roles: ["DEPT_MANAGER"],
      permissions: [PERMISSIONS.REPORT_VIEW],
      scopes: [
        { scopeType: "FACTORY", scopeId: "fac-1" },
        { scopeType: "DIVISION", scopeId: "div-2" },
        { scopeType: "SECTION", scopeId: "sec-3" },
        { scopeType: "LINE", scopeId: "line-4" },
      ],
    };

    expect(evaluateAccess(scopedActor, PERMISSIONS.REPORT_VIEW, { factoryId: "fac-1" }).allowed).toBe(true);
    expect(evaluateAccess(scopedActor, PERMISSIONS.REPORT_VIEW, { divisionId: "div-2" }).allowed).toBe(true);
    expect(evaluateAccess(scopedActor, PERMISSIONS.REPORT_VIEW, { sectionId: "sec-3" }).allowed).toBe(true);
    expect(evaluateAccess(scopedActor, PERMISSIONS.REPORT_VIEW, { lineId: "line-4" }).allowed).toBe(true);
    expect(evaluateAccess(scopedActor, PERMISSIONS.REPORT_VIEW, { factoryId: "fac-999" }).allowed).toBe(false);
  });

  it("throws ForbiddenError with statusCode 403 and code FORBIDDEN on requireAccess denial", () => {
    const actor: ActorContext = {
      userId: "user-1",
      status: "ACTIVE",
      roles: ["EMPLOYEE"],
      permissions: [],
      scopes: [],
    };

    try {
      requireAccess(actor, PERMISSIONS.AUDIT_READ);
      expect.unreachable("Expected requireAccess to throw ForbiddenError");
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenError);
      expect((error as ForbiddenError).statusCode).toBe(403);
      expect((error as ForbiddenError).code).toBe("FORBIDDEN");
    }
  });

  it("assertNotSelfApproval blocks creatorId === actorId and allows distinct users", () => {
    expect(() => assertNotSelfApproval("user-1", "user-1")).toThrow(ForbiddenError);
    expect(() => assertNotSelfApproval("user-1", "user-2")).not.toThrow();
  });

  it("assertSelfActionOnly blocks acting on behalf of another user and allows self", () => {
    expect(() => assertSelfActionOnly("user-1", "user-2")).toThrow(ForbiddenError);
    expect(() => assertSelfActionOnly("user-1", "user-1")).not.toThrow();
  });
});
