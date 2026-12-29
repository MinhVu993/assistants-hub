import { describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { buildSyntheticSeedDataset, seedDatabase } from "../../../prisma/seed";

describe("buildSyntheticSeedDataset", () => {
  const dataset = buildSyntheticSeedDataset({});

  it("creates 2 factories, 3 divisions, and 6 departments with valid parent links", () => {
    expect(dataset.factories).toHaveLength(2);
    expect(dataset.factories.map((f) => f.code)).toEqual(["FAC-01", "FAC-02"]);

    expect(dataset.divisions).toHaveLength(3);
    const factoryCodes = new Set(dataset.factories.map((f) => f.code));
    for (const div of dataset.divisions) {
      expect(factoryCodes.has(div.factoryCode)).toBe(true);
    }

    expect(dataset.departments).toHaveLength(6);
    const divisionCodes = new Set(dataset.divisions.map((d) => d.code));
    for (const dept of dataset.departments) {
      expect(divisionCodes.has(dept.divisionCode)).toBe(true);
    }

    const departmentCodes = new Set(dataset.departments.map((d) => d.code));
    for (const sec of dataset.sections) {
      expect(departmentCodes.has(sec.departmentCode)).toBe(true);
    }

    const sectionCodes = new Set(dataset.sections.map((s) => s.code));
    for (const line of dataset.lines) {
      expect(sectionCodes.has(line.sectionCode)).toBe(true);
    }
  });

  it("creates 40 100% synthetic employees (DEMO-0001..DEMO-0040) with @demo.local emails and unique codes", () => {
    expect(dataset.employees).toHaveLength(40);

    const codes = new Set<string>();
    const emails = new Set<string>();
    const roleCodes = new Set(dataset.roles.map((r) => r.code));

    for (let i = 0; i < dataset.employees.length; i += 1) {
      const emp = dataset.employees[i];
      const expectedCode = `DEMO-${String(i + 1).padStart(4, "0")}`;
      expect(emp.employeeCode).toBe(expectedCode);
      expect(emp.email).toMatch(/^demo\.\d{4}@demo\.local$/);
      expect(emp.fullName).toContain("Demo");
      expect(emp.roleCodes.length).toBeGreaterThan(0);
      for (const rc of emp.roleCodes) {
        expect(roleCodes.has(rc)).toBe(true);
      }
      codes.add(emp.employeeCode);
      emails.add(emp.email);
    }

    expect(codes.size).toBe(40);
    expect(emails.size).toBe(40);
  });

  it("supports irregular org hierarchies with nullable lower-level org fields", () => {
    const withNullLine = dataset.employees.filter((e) => e.lineCode === null);
    const withNullDivision = dataset.employees.filter((e) => e.divisionCode === null);
    expect(withNullLine.length).toBeGreaterThan(0);
    expect(withNullDivision.length).toBeGreaterThan(0);
  });

  it("defines 10 default RBAC roles and valid permission references", () => {
    expect(dataset.roles).toHaveLength(10);
    const roleCodes = new Set(dataset.roles.map((r) => r.code));
    expect(roleCodes.size).toBe(10);

    const permCodes = new Set(dataset.permissions.map((p) => p.code));
    expect(permCodes.size).toBe(dataset.permissions.length);

    for (const role of dataset.roles) {
      expect(role.permissionCodes.length).toBeGreaterThan(0);
      for (const pc of role.permissionCodes) {
        expect(permCodes.has(pc)).toBe(true);
      }
    }
  });

  it("defines 2 external applications (Attendance & Meal) with configurable env URLs", () => {
    expect(dataset.externalApps).toHaveLength(2);
    expect(dataset.externalApps.map((a) => a.code)).toEqual([
      "EXT-ATTENDANCE",
      "EXT-MEAL",
    ]);
    expect(dataset.externalApps[0].url).toBe("https://attendance.demo.local");
    expect(dataset.externalApps[1].url).toBe("https://meal.demo.local");

    const custom = buildSyntheticSeedDataset({
      ATTENDANCE_APP_URL: "https://chamcong.internal.example",
      MEAL_APP_URL: "https://suatan.internal.example",
    });
    expect(custom.externalApps[0].url).toBe("https://chamcong.internal.example");
    expect(custom.externalApps[1].url).toBe("https://suatan.internal.example");
  });
});

describe("seedDatabase", () => {
  it("rejects execution when NODE_ENV is production", async () => {
    const fakePrisma = {} as PrismaClient;
    await expect(
      seedDatabase(fakePrisma, { NODE_ENV: "production" }),
    ).rejects.toThrow(/production/i);
  });
});
