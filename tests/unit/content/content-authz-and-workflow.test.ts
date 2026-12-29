import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import type { ActorContext } from "@/server/authorization/policy-engine";
import { PERMISSIONS } from "@/server/authorization/permissions";

const mockPrisma = vi.hoisted(() => ({
  content: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  contentVersion: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  workflowAction: {
    create: vi.fn(),
  },
  employeeProfile: {
    findUnique: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/server/db/prisma", () => ({
  prisma: mockPrisma,
}));

vi.mock("@/modules/audit/audit.service", () => ({
  recordAuditLog: vi.fn().mockResolvedValue({ id: "audit-1" }),
}));

import {
  approveContentVersion,
  createContentDraft,
  isContentVisibleToProfile,
  publishContentVersion,
} from "@/modules/content/content.service";

const employeeActor: ActorContext = {
  userId: "user-employee-1",
  status: "ACTIVE",
  roles: ["EMPLOYEE"],
  permissions: [PERMISSIONS.CONTENT_READ],
  scopes: [{ scopeType: "DEPARTMENT", scopeId: "dept-1" }],
};

const policyApproverActor: ActorContext = {
  userId: "user-approver-1",
  status: "ACTIVE",
  roles: ["CONTENT_APPROVER"],
  permissions: [
    PERMISSIONS.CONTENT_READ,
    PERMISSIONS.CONTENT_APPROVE,
  ],
  scopes: [{ scopeType: "COMPANY", scopeId: null }],
};

describe("isContentVisibleToProfile", () => {
  const profile = {
    factoryId: "fac-1",
    divisionId: "div-1",
    departmentId: "dept-1",
    sectionId: "sec-1",
    lineId: "line-1",
  };

  it("returns true when targets array is empty", () => {
    expect(isContentVisibleToProfile([], profile)).toBe(true);
    expect(isContentVisibleToProfile([], null)).toBe(true);
  });

  it("returns true when any target has scopeType COMPANY", () => {
    expect(
      isContentVisibleToProfile(
        [{ scopeType: "COMPANY", scopeId: null }],
        profile,
      ),
    ).toBe(true);
    expect(
      isContentVisibleToProfile(
        [
          { scopeType: "DEPARTMENT", scopeId: "dept-other" },
          { scopeType: "COMPANY", scopeId: null },
        ],
        profile,
      ),
    ).toBe(true);
  });

  it("allows users in matching DEPARTMENT and blocks users from another department", () => {
    expect(
      isContentVisibleToProfile(
        [{ scopeType: "DEPARTMENT", scopeId: "dept-1" }],
        profile,
      ),
    ).toBe(true);

    expect(
      isContentVisibleToProfile(
        [{ scopeType: "DEPARTMENT", scopeId: "dept-2" }],
        profile,
      ),
    ).toBe(false);
  });

  it("returns false when profile is null and targets are scoped", () => {
    expect(
      isContentVisibleToProfile(
        [{ scopeType: "DEPARTMENT", scopeId: "dept-1" }],
        null,
      ),
    ).toBe(false);
  });
});

describe("content service authorization & workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws ForbiddenError when regular EMPLOYEE calls createContentDraft", async () => {
    await expect(
      createContentDraft(
        {
          contentCode: "POL-001",
          slug: "noi-quy-nha-may",
          contentType: "POLICY",
          categoryId: "cat-1",
          title: "Nội quy nhà máy",
          summary: "Tóm tắt nội quy",
          bodyJson: {
            type: "doc",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Nội dung chi tiết" }],
              },
            ],
          },
          changeSummary: "Khởi tạo",
          effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        },
        employeeActor,
        "req-1",
      ),
    ).rejects.toThrow(ForbiddenError);
  });

  it("throws ForbiddenError when regular EMPLOYEE calls approveContentVersion", async () => {
    await expect(
      approveContentVersion(
        "content-1",
        "ver-1",
        "Approved",
        employeeActor,
        "req-2",
      ),
    ).rejects.toThrow(ForbiddenError);
  });

  it("throws ForbiddenError when regular EMPLOYEE calls publishContentVersion", async () => {
    await expect(
      publishContentVersion("content-1", "ver-1", employeeActor, "req-3"),
    ).rejects.toThrow(ForbiddenError);
  });

  it("enforces assertNotSelfApproval when creator tries to approve their own POLICY", async () => {
    mockPrisma.content.findUnique.mockResolvedValue({
      id: "content-policy-1",
      contentType: "POLICY",
      status: "IN_REVIEW",
      ownerDepartmentId: "dept-1",
    });

    mockPrisma.contentVersion.findFirst.mockResolvedValue({
      id: "ver-1",
      contentId: "content-policy-1",
      versionNumber: 1,
      versionLabel: "1.0",
      status: "IN_REVIEW",
      createdById: policyApproverActor.userId,
    });

    await expect(
      approveContentVersion(
        "content-policy-1",
        "ver-1",
        "Tự duyệt",
        policyApproverActor,
        "req-4",
      ),
    ).rejects.toThrow(ForbiddenError);
  });
});
