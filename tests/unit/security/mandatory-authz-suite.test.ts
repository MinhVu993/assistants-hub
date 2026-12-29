import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "@/server/authorization/permissions";
import {
  assertNotSelfApproval,
  assertSelfActionOnly,
  evaluateAccess,
  ForbiddenError,
  type ActorContext,
} from "@/server/authorization/policy-engine";
import { assertCanAccessFeedbackTicket } from "@/modules/feedback/feedback.service";
import {
  assertValidContentTransition,
  InvalidStateTransitionError,
} from "@/modules/content/content-state-machine";
import { matchesAnyTargetRule } from "@/modules/audiences/audience-resolver";

describe("Mandatory 9-Case Authorization & IDOR Security Suite (Spec 16.4)", () => {
  it("Case 1: Employee A cannot access Employee B's feedback ticket", () => {
    const employeeA: ActorContext = {
      userId: "user-emp-a",
      status: "ACTIVE",
      roles: ["EMPLOYEE"],
      permissions: [PERMISSIONS.CONTENT_READ],
      scopes: [{ scopeType: "DEPARTMENT", scopeId: "DEPT-A" }],
    };

    expect(() =>
      assertCanAccessFeedbackTicket("user-emp-b", employeeA.userId, employeeA),
    ).toThrow(ForbiddenError);
  });

  it("Case 2: Employee cannot access Admin operations (USER_MANAGE, AUDIT_READ, CONTENT_CREATE)", () => {
    const employee: ActorContext = {
      userId: "user-emp-1",
      status: "ACTIVE",
      roles: ["EMPLOYEE"],
      permissions: [PERMISSIONS.CONTENT_READ],
      scopes: [{ scopeType: "FACTORY", scopeId: "FAC-01" }],
    };

    expect(evaluateAccess(employee, PERMISSIONS.USER_MANAGE).allowed).toBe(false);
    expect(evaluateAccess(employee, PERMISSIONS.AUDIT_READ).allowed).toBe(false);
    expect(evaluateAccess(employee, PERMISSIONS.CONTENT_CREATE).allowed).toBe(false);
  });

  it("Case 3: Contributor in DEPT-A cannot edit DEPT-B content", () => {
    const contributorDeptA: ActorContext = {
      userId: "user-contrib-a",
      status: "ACTIVE",
      roles: ["CONTENT_CONTRIBUTOR"],
      permissions: [PERMISSIONS.CONTENT_CREATE, PERMISSIONS.CONTENT_EDIT_DRAFT],
      scopes: [{ scopeType: "DEPARTMENT", scopeId: "DEPT-A" }],
    };

    const decision = evaluateAccess(
      contributorDeptA,
      PERMISSIONS.CONTENT_EDIT_DRAFT,
      { departmentId: "DEPT-B" },
    );

    expect(decision.allowed).toBe(false);
  });

  it("Case 4: Approver in FAC-01 cannot approve FAC-02 content", () => {
    const approverFac01: ActorContext = {
      userId: "user-approver-fac01",
      status: "ACTIVE",
      roles: ["CONTENT_APPROVER"],
      permissions: [PERMISSIONS.CONTENT_APPROVE],
      scopes: [{ scopeType: "FACTORY", scopeId: "FAC-01" }],
    };

    const decision = evaluateAccess(approverFac01, PERMISSIONS.CONTENT_APPROVE, {
      factoryId: "FAC-02",
    });

    expect(decision.allowed).toBe(false);
  });

  it("Case 5: Publisher cannot publish unapproved DRAFT content", () => {
    expect(() => assertValidContentTransition("DRAFT", "PUBLISHED")).toThrow(
      InvalidStateTransitionError,
    );
  });

  it("Case 6: User outside target audience cannot access private announcement", () => {
    const userProfile = {
      userId: "user-emp-outside",
      factoryId: "FAC-02",
      divisionId: "DIV-02",
      departmentId: "DEPT-B",
      sectionId: "SEC-02",
      lineId: "LINE-02",
    };

    const allowed = matchesAnyTargetRule(userProfile, [
      { scopeType: "FACTORY", scopeId: "FAC-01" },
      { scopeType: "DEPARTMENT", scopeId: "DEPT-A" },
    ]);

    expect(allowed).toBe(false);
  });

  it("Case 7: SYSTEM_ADMIN without document:download_sensitive is denied sensitive document download", () => {
    const systemAdminWithoutSensitiveDownload: ActorContext = {
      userId: "user-sysadmin-1",
      status: "ACTIVE",
      roles: ["SYSTEM_ADMIN"],
      permissions: [
        PERMISSIONS.USER_MANAGE,
        PERMISSIONS.ORG_MANAGE,
        PERMISSIONS.AUDIT_READ,
        PERMISSIONS.INTEGRATION_MANAGE,
      ],
      scopes: [{ scopeType: "COMPANY", scopeId: null }],
    };

    const decision = evaluateAccess(
      systemAdminWithoutSensitiveDownload,
      PERMISSIONS.DOCUMENT_DOWNLOAD_SENSITIVE,
    );

    expect(decision.allowed).toBe(false);
  });

  it("Case 8: User cannot spoof userId to acknowledge on behalf of another user", () => {
    expect(() => assertSelfActionOnly("user-emp-a", "user-emp-b")).toThrow(
      ForbiddenError,
    );
  });

  it("Case 9: Creator cannot self-approve their own POLICY", () => {
    expect(() => assertNotSelfApproval("user-author-1", "user-author-1")).toThrow(
      ForbiddenError,
    );
  });
});
