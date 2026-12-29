import { describe, it, expect } from "vitest";
import { sanitizeAuditPayload } from "@/modules/audit/audit.service";
import {
  previewEmployeeCsv,
  commitEmployeeCsvImport,
  validateCommitRows,
  CsvImportValidationError,
} from "@/modules/users/csv-import.service";
import { listUsers } from "@/modules/users/user.service";
import { ForbiddenError, type ActorContext } from "@/server/authorization/policy-engine";
import { PERMISSIONS } from "@/server/authorization/permissions";

const REGULAR_EMPLOYEE_ACTOR: ActorContext = {
  userId: "user-emp-001",
  status: "ACTIVE",
  roles: ["EMPLOYEE"],
  permissions: [PERMISSIONS.CONTENT_READ],
  scopes: [{ scopeType: "FACTORY", scopeId: "fac-1" }],
};

describe("sanitizeAuditPayload", () => {
  it("strips sensitive keys recursively across nested objects and arrays", () => {
    const input = {
      employeeCode: "NV001",
      password: "super-secret-password",
      token: "raw-session-token",
      nested: {
        tokenHash: "hashed-token-value",
        secret: "api-secret",
        safeField: "keep-me",
      },
      items: [
        { name: "item1", passwordHash: "should-strip", secretKey: "should-strip" },
        { name: "item2", accessToken: "should-strip" },
      ],
    };

    const result = sanitizeAuditPayload(input) as Record<string, unknown>;

    expect(result.employeeCode).toBe("NV001");
    expect(result).not.toHaveProperty("password");
    expect(result).not.toHaveProperty("token");

    const nested = result.nested as Record<string, unknown>;
    expect(nested.safeField).toBe("keep-me");
    expect(nested).not.toHaveProperty("tokenHash");
    expect(nested).not.toHaveProperty("secret");

    const items = result.items as Array<Record<string, unknown>>;
    expect(items[0]).toEqual({ name: "item1" });
    expect(items[1]).toEqual({ name: "item2" });
  });
});

describe("previewEmployeeCsv", () => {
  const validOrgCodes = {
    factories: new Set(["FAC-A", "FAC-B"]),
    divisions: new Set(["DIV-1"]),
    departments: new Set(["DEPT-PROD", "DEPT-QA"]),
    sections: new Set(["SEC-1"]),
    lines: new Set(["LINE-01"]),
  };

  const existingEmployeeCodes = new Set(["NV0001"]);

  it("detects duplicate employeeCode, missing fullName, invalid org codes, invalid email, and distinguishes CREATE vs UPDATE", () => {
    const csvText = [
      "employeeCode,fullName,email,factoryCode,divisionCode,departmentCode,sectionCode,lineCode,positionName,employmentStatus",
      "NV0001,Nguyen Van A,a@company.local,FAC-A,DIV-1,DEPT-PROD,SEC-1,LINE-01,Operator,ACTIVE",
      "NV0002,Tran Thi B,b@company.local,FAC-B,,DEPT-QA,,,QA Inspector,ACTIVE",
      "NV0002,Tran Thi B Dup,dup@company.local,FAC-A,,DEPT-PROD,,,Operator,ACTIVE",
      "NV0003,,c@company.local,FAC-A,,DEPT-PROD,,,Operator,ACTIVE",
      "NV0004,Le Van D,d@company.local,FAC-INVALID,,DEPT-UNKNOWN,,,Operator,ACTIVE",
      "NV0005,Pham Van E,not-an-email,FAC-A,,DEPT-PROD,,,Operator,ACTIVE",
    ].join("\n");

    const preview = previewEmployeeCsv(csvText, existingEmployeeCodes, validOrgCodes);

    expect(preview.totalRows).toBe(6);
    expect(preview.validRows).toHaveLength(2);
    expect(preview.errorRows).toHaveLength(4);
    expect(preview.summary).toEqual({
      createCount: 1,
      updateCount: 1,
      errorCount: 4,
    });

    const row1 = preview.validRows.find((r) => r.employeeCode === "NV0001");
    const row2 = preview.validRows.find((r) => r.employeeCode === "NV0002");
    expect(row1?.action).toBe("UPDATE");
    expect(row2?.action).toBe("CREATE");

    // Row 3 (line 4): duplicate employeeCode
    const dupError = preview.errorRows.find((e) => e.rowNumber === 4);
    expect(dupError?.errors.some((m) => m.toLowerCase().includes("trùng") || m.toLowerCase().includes("duplicate"))).toBe(true);

    // Row 4 (line 5): missing fullName
    const missingNameError = preview.errorRows.find((e) => e.rowNumber === 5);
    expect(missingNameError?.errors.some((m) => m.includes("fullName"))).toBe(true);

    // Row 5 (line 6): invalid factoryCode and departmentCode
    const invalidOrgError = preview.errorRows.find((e) => e.rowNumber === 6);
    expect(invalidOrgError?.errors.some((m) => m.includes("factoryCode"))).toBe(true);
    expect(invalidOrgError?.errors.some((m) => m.includes("departmentCode"))).toBe(true);

    // Row 6 (line 7): invalid email
    const invalidEmailError = preview.errorRows.find((e) => e.rowNumber === 7);
    expect(invalidEmailError?.errors.some((m) => m.includes("email"))).toBe(true);
  });
});

describe("validateCommitRows", () => {
  const activeOrgMaps = {
    factories: new Map([["FAC-A", "fac-id-a"]]),
    divisions: new Map([["DIV-1", "div-id-1"]]),
    departments: new Map([["DEPT-PROD", "dept-id-prod"]]),
    sections: new Map([["SEC-1", "sec-id-1"]]),
    lines: new Map([["LINE-01", "line-id-01"]]),
  };

  it("rejects duplicate employeeCode and unresolved org codes in commit payload", () => {
    expect(() =>
      validateCommitRows(
        [
          {
            rowNumber: 2,
            action: "CREATE",
            employeeCode: "NV0100",
            fullName: "Nguyen Van A",
            email: "a@company.local",
            factoryCode: "FAC-A",
            divisionCode: null,
            departmentCode: "DEPT-PROD",
            sectionCode: null,
            lineCode: null,
            positionName: "Operator",
            employmentStatus: "ACTIVE",
          },
          {
            rowNumber: 3,
            action: "CREATE",
            employeeCode: "NV0100",
            fullName: "Nguyen Van A Dup",
            email: null,
            factoryCode: "FAC-INACTIVE",
            divisionCode: null,
            departmentCode: "DEPT-UNKNOWN",
            sectionCode: null,
            lineCode: null,
            positionName: null,
            employmentStatus: "ACTIVE",
          },
        ],
        activeOrgMaps,
      ),
    ).toThrow(CsvImportValidationError);
  });

  it("passes when all employeeCodes are unique and all non-null org codes exist in active maps", () => {
    expect(() =>
      validateCommitRows(
        [
          {
            rowNumber: 2,
            action: "CREATE",
            employeeCode: "NV0200",
            fullName: "Tran Thi B",
            email: "b@company.local",
            factoryCode: "FAC-A",
            divisionCode: "DIV-1",
            departmentCode: "DEPT-PROD",
            sectionCode: "SEC-1",
            lineCode: "LINE-01",
            positionName: "Leader",
            employmentStatus: "ACTIVE",
          },
        ],
        activeOrgMaps,
      ),
    ).not.toThrow();
  });
});

describe("Admin user service authorization", () => {
  it("throws ForbiddenError when listUsers is called by a regular EMPLOYEE", async () => {
    await expect(
      listUsers({ page: 1, pageSize: 20, sortBy: "createdAt", sortOrder: "desc" }, REGULAR_EMPLOYEE_ACTOR),
    ).rejects.toThrow(ForbiddenError);
  });

  it("throws ForbiddenError when commitEmployeeCsvImport is called by a regular EMPLOYEE", async () => {
    await expect(
      commitEmployeeCsvImport(
        [
          {
            rowNumber: 2,
            action: "CREATE",
            employeeCode: "NV9999",
            fullName: "Test User",
            email: "test@company.local",
            factoryCode: "FAC-A",
            divisionCode: null,
            departmentCode: "DEPT-PROD",
            sectionCode: null,
            lineCode: null,
            positionName: "Operator",
            employmentStatus: "ACTIVE",
          },
        ],
        REGULAR_EMPLOYEE_ACTOR,
        "req-test-001",
      ),
    ).rejects.toThrow(ForbiddenError);
  });
});
