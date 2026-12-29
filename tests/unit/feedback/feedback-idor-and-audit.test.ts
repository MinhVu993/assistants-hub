import { describe, it, expect, vi, beforeEach } from "vitest";
import { ForbiddenError, type ActorContext } from "@/server/authorization/policy-engine";
import { PERMISSIONS } from "@/server/authorization/permissions";
import {
  assertCanAccessFeedbackTicket,
  updateFeedbackStatus,
} from "@/modules/feedback/feedback.service";
import { listAuditLogs } from "@/modules/audit/audit.service";

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    feedbackTicket: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    auditLog: {
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
    },
  },
}));

const employeeA: ActorContext = {
  userId: "emp-a",
  status: "ACTIVE",
  roles: ["EMPLOYEE"],
  permissions: [PERMISSIONS.CONTENT_READ],
  scopes: [],
};

const feedbackManager: ActorContext = {
  userId: "mgr-1",
  status: "ACTIVE",
  roles: ["HR_ADMIN"],
  permissions: [PERMISSIONS.CONTENT_READ, PERMISSIONS.FEEDBACK_MANAGE],
  scopes: [{ scopeType: "COMPANY", scopeId: null }],
};

describe("assertCanAccessFeedbackTicket (IDOR protection)", () => {
  it("allows the ticket owner to access their own ticket", () => {
    expect(() =>
      assertCanAccessFeedbackTicket("emp-a", "emp-a", employeeA),
    ).not.toThrow();
  });

  it("allows an actor with FEEDBACK_MANAGE to access another employee's ticket", () => {
    expect(() =>
      assertCanAccessFeedbackTicket("emp-a", "mgr-1", feedbackManager),
    ).not.toThrow();
  });

  it("throws ForbiddenError when Employee A attempts to access Employee B's ticket", () => {
    expect(() =>
      assertCanAccessFeedbackTicket("emp-b", "emp-a", employeeA),
    ).toThrow(ForbiddenError);
  });
});

describe("updateFeedbackStatus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws ForbiddenError when called by an EMPLOYEE without FEEDBACK_MANAGE", async () => {
    await expect(
      updateFeedbackStatus(
        "ticket-1",
        { status: "RESOLVED" },
        employeeA,
      ),
    ).rejects.toThrow(ForbiddenError);
  });
});

describe("listAuditLogs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws ForbiddenError when called by an EMPLOYEE without PERMISSIONS.AUDIT_READ", async () => {
    await expect(
      listAuditLogs({ page: 1, pageSize: 20 }, employeeA),
    ).rejects.toThrow(ForbiddenError);
  });
});
