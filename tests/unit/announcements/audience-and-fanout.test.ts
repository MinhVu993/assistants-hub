import { describe, expect, it } from "vitest";
import {
  assertTargetsWithinActorScope,
  buildFanoutIdempotencyKey,
  chunkArray,
  matchesAnyTargetRule,
  type AudienceProfileInput,
  type TargetRuleInput,
} from "@/modules/audiences/audience-resolver";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { ForbiddenError, type ActorContext } from "@/server/authorization/policy-engine";

describe("audience-resolver", () => {
  const sampleProfile: AudienceProfileInput = {
    userId: "user-101",
    factoryId: "fac-1",
    divisionId: "div-1",
    departmentId: "dept-1",
    sectionId: "sec-1",
    lineId: "line-1",
  };

  describe("matchesAnyTargetRule", () => {
    it("matches when COMPANY scope is targeted", () => {
      const targets: TargetRuleInput[] = [{ scopeType: "COMPANY" }];
      expect(matchesAnyTargetRule(sampleProfile, targets)).toBe(true);
    });

    it("matches using OR-logic across FACTORY, DEPARTMENT, and specificUserId", () => {
      expect(
        matchesAnyTargetRule(sampleProfile, [
          { scopeType: "FACTORY", scopeId: "fac-999" },
          { scopeType: "DEPARTMENT", scopeId: "dept-1" },
        ]),
      ).toBe(true);

      expect(
        matchesAnyTargetRule(sampleProfile, [
          { scopeType: "FACTORY", scopeId: "fac-1" },
          { scopeType: "DEPARTMENT", scopeId: "dept-999" },
        ]),
      ).toBe(true);

      expect(
        matchesAnyTargetRule(sampleProfile, [
          { scopeType: "DEPARTMENT", scopeId: "dept-999" },
          { scopeType: "DEPARTMENT", scopeId: null, specificUserId: "user-101" },
        ]),
      ).toBe(true);
    });

    it("returns false when no target rule matches", () => {
      expect(
        matchesAnyTargetRule(sampleProfile, [
          { scopeType: "FACTORY", scopeId: "fac-2" },
          { scopeType: "DEPARTMENT", scopeId: "dept-2" },
          { scopeType: "DEPARTMENT", scopeId: null, specificUserId: "user-999" },
        ]),
      ).toBe(false);

      expect(matchesAnyTargetRule(sampleProfile, [])).toBe(false);
    });
  });

  describe("assertTargetsWithinActorScope", () => {
    const deptActor: ActorContext = {
      userId: "actor-dept",
      status: "ACTIVE",
      roles: ["DEPT_EDITOR"],
      permissions: [PERMISSIONS.ANNOUNCEMENT_CREATE, PERMISSIONS.ANNOUNCEMENT_PUBLISH],
      scopes: [{ scopeType: "DEPARTMENT", scopeId: "dept-1" }],
    };

    const companyActor: ActorContext = {
      userId: "actor-company",
      status: "ACTIVE",
      roles: ["COMPANY_ADMIN"],
      permissions: [
        PERMISSIONS.ANNOUNCEMENT_CREATE,
        PERMISSIONS.ANNOUNCEMENT_PUBLISH,
        PERMISSIONS.ANNOUNCEMENT_PUBLISH_COMPANY_WIDE,
      ],
      scopes: [{ scopeType: "COMPANY", scopeId: null }],
    };

    it("blocks department-scoped user from targeting COMPANY", () => {
      expect(() =>
        assertTargetsWithinActorScope([{ scopeType: "COMPANY" }], deptActor),
      ).toThrow(ForbiddenError);
    });

    it("blocks department-scoped user from targeting another department", () => {
      expect(() =>
        assertTargetsWithinActorScope(
          [{ scopeType: "DEPARTMENT", scopeId: "dept-2" }],
          deptActor,
        ),
      ).toThrow(ForbiddenError);
    });

    it("allows department-scoped user to target their own department", () => {
      expect(() =>
        assertTargetsWithinActorScope(
          [{ scopeType: "DEPARTMENT", scopeId: "dept-1" }],
          deptActor,
        ),
      ).not.toThrow();
    });

    it("blocks COMPANY-scoped actor without ANNOUNCEMENT_PUBLISH_COMPANY_WIDE permission", () => {
      const restrictedCompanyActor: ActorContext = {
        ...companyActor,
        permissions: [PERMISSIONS.ANNOUNCEMENT_PUBLISH],
      };

      expect(() =>
        assertTargetsWithinActorScope([{ scopeType: "COMPANY" }], restrictedCompanyActor),
      ).toThrow(ForbiddenError);
    });

    it("allows COMPANY-scoped actor with ANNOUNCEMENT_PUBLISH_COMPANY_WIDE permission", () => {
      expect(() =>
        assertTargetsWithinActorScope([{ scopeType: "COMPANY" }], companyActor),
      ).not.toThrow();
    });
  });

  describe("chunkArray", () => {
    it("splits 1250 items into chunks of [500, 500, 250]", () => {
      const items = Array.from({ length: 1250 }, (_, idx) => idx);
      const chunks = chunkArray(items, 500);
      expect(chunks.map((c) => c.length)).toEqual([500, 500, 250]);
    });
  });

  describe("buildFanoutIdempotencyKey", () => {
    it('produces deterministic key "publish:announcement:ann-1:v1"', () => {
      expect(buildFanoutIdempotencyKey("ann-1", 1)).toBe("publish:announcement:ann-1:v1");
    });
  });
});
