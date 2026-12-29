import { describe, it, expect, vi, beforeEach } from "vitest";
import { ForbiddenError, type ActorContext } from "@/server/authorization/policy-engine";
import { PERMISSIONS } from "@/server/authorization/permissions";
import {
  aggregateReadAckReport,
  formatReadAckCsv,
  recordAnnouncementAcknowledgement,
  exportAnnouncementReportCsv,
  type RecipientReportRow,
  type InteractionReportRow,
} from "@/modules/acknowledgements/acknowledgement.service";

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    announcement: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    announcementRecipient: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    announcementInteraction: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/modules/audit/audit.service", () => ({
  recordAuditLog: vi.fn(),
}));

describe("aggregateReadAckReport", () => {
  it("computes exact viewed vs acknowledged counts, rates, and org-snapshot breakdown", () => {
    const recipients: RecipientReportRow[] = [
      {
        userId: "u1",
        employeeCodeSnapshot: "EMP001",
        factoryCodeSnapshot: "FAC-A",
        departmentCodeSnapshot: "DEPT-1",
      },
      {
        userId: "u2",
        employeeCodeSnapshot: "EMP002",
        factoryCodeSnapshot: "FAC-A",
        departmentCodeSnapshot: "DEPT-1",
      },
      {
        userId: "u3",
        employeeCodeSnapshot: "EMP003",
        factoryCodeSnapshot: "FAC-A",
        departmentCodeSnapshot: "DEPT-2",
      },
      {
        userId: "u4",
        employeeCodeSnapshot: "EMP004",
        factoryCodeSnapshot: "FAC-B",
        departmentCodeSnapshot: "DEPT-3",
      },
    ];

    const interactions: InteractionReportRow[] = [
      // u1 viewed AND acknowledged
      {
        userId: "u1",
        viewedAt: new Date("2026-12-29T01:00:00Z"),
        acknowledgedAt: new Date("2026-12-29T01:05:00Z"),
        acknowledgementVersion: 1,
      },
      // u2 viewed ONLY (NOT acknowledged -> proves VIEWED != ACKNOWLEDGED)
      {
        userId: "u2",
        viewedAt: new Date("2026-12-29T02:00:00Z"),
        acknowledgedAt: null,
        acknowledgementVersion: null,
      },
      // u3 viewed ONLY
      {
        userId: "u3",
        viewedAt: new Date("2026-12-29T03:00:00Z"),
        acknowledgedAt: null,
        acknowledgementVersion: null,
      },
      // u4 has no interaction (unviewed & unacknowledged)
    ];

    const report = aggregateReadAckReport(recipients, interactions);

    expect(report.totalRecipients).toBe(4);
    expect(report.viewedCount).toBe(3);
    expect(report.unviewedCount).toBe(1);
    expect(report.acknowledgedCount).toBe(1);
    expect(report.unacknowledgedCount).toBe(3);
    expect(report.viewedRate).toBe(0.75);
    expect(report.acknowledgedRate).toBe(0.25);

    expect(report.breakdownByOrg).toEqual([
      {
        factoryCode: "FAC-A",
        departmentCode: "DEPT-1",
        total: 2,
        viewed: 2,
        acknowledged: 1,
      },
      {
        factoryCode: "FAC-A",
        departmentCode: "DEPT-2",
        total: 1,
        viewed: 1,
        acknowledged: 0,
      },
      {
        factoryCode: "FAC-B",
        departmentCode: "DEPT-3",
        total: 1,
        viewed: 0,
        acknowledged: 0,
      },
    ]);
  });

  it("handles zero recipients without NaN rates", () => {
    const report = aggregateReadAckReport([], []);
    expect(report.totalRecipients).toBe(0);
    expect(report.viewedCount).toBe(0);
    expect(report.unviewedCount).toBe(0);
    expect(report.acknowledgedCount).toBe(0);
    expect(report.unacknowledgedCount).toBe(0);
    expect(report.viewedRate).toBe(0);
    expect(report.acknowledgedRate).toBe(0);
    expect(report.breakdownByOrg).toEqual([]);
  });
});

describe("formatReadAckCsv", () => {
  it("escapes CSV cells and neutralizes formula injection characters", () => {
    const recipients: RecipientReportRow[] = [
      {
        userId: "u1",
        employeeCodeSnapshot: "=CMD()",
        factoryCodeSnapshot: "FAC,A",
        departmentCodeSnapshot: "+DEPT",
      },
    ];
    const interactionMap = new Map<string, InteractionReportRow>([
      [
        "u1",
        {
          userId: "u1",
          viewedAt: new Date("2026-12-29T01:00:00.000Z"),
          acknowledgedAt: null,
          acknowledgementVersion: null,
        },
      ],
    ]);

    const csv = formatReadAckCsv(recipients, interactionMap);
    const lines = csv.split("\n");
    expect(lines[0]).toBe(
      "employeeCode,factoryCode,departmentCode,viewedAt,acknowledgedAt,acknowledgementVersion",
    );
    expect(lines[1]).toContain("'=CMD()");
    expect(lines[1]).toContain('"FAC,A"');
    expect(lines[1]).toContain("'+DEPT");
  });
});

describe("recordAnnouncementAcknowledgement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws ForbiddenError when bodyUserId !== sessionUserId", async () => {
    await expect(
      recordAnnouncementAcknowledgement(
        "ann-1",
        "user-session",
        "req-1",
        "user-other",
      ),
    ).rejects.toThrow(ForbiddenError);
  });
});

describe("exportAnnouncementReportCsv", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws ForbiddenError when actor lacks PERMISSIONS.REPORT_EXPORT", async () => {
    const actorWithoutExport: ActorContext = {
      userId: "viewer-1",
      status: "ACTIVE",
      roles: ["REPORT_VIEWER"],
      permissions: [PERMISSIONS.REPORT_VIEW],
      scopes: [{ scopeType: "COMPANY", scopeId: null }],
    };

    await expect(
      exportAnnouncementReportCsv("ann-1", actorWithoutExport, "req-2"),
    ).rejects.toThrow(ForbiddenError);
  });
});
