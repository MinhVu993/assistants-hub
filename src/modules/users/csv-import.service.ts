import "server-only";
import { prisma } from "@/server/db/prisma";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { requireAccess, type ActorContext } from "@/server/authorization/policy-engine";
import { recordAuditLog } from "@/modules/audit/audit.service";
import type { CsvImportValidRow } from "./user.schema";

export const EXPECTED_CSV_COLUMNS = [
  "employeeCode",
  "fullName",
  "email",
  "factoryCode",
  "divisionCode",
  "departmentCode",
  "sectionCode",
  "lineCode",
  "positionName",
  "employmentStatus",
] as const;

export interface ValidOrgCodes {
  factories: Set<string>;
  divisions?: Set<string>;
  departments: Set<string>;
  sections?: Set<string>;
  lines?: Set<string>;
}

export interface CsvImportErrorRow {
  rowNumber: number;
  employeeCode: string;
  fullName: string;
  errors: string[];
}

export interface CsvPreviewResult {
  totalRows: number;
  validRows: CsvImportValidRow[];
  errorRows: CsvImportErrorRow[];
  summary: {
    createCount: number;
    updateCount: number;
    errorCount: number;
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }

  fields.push(current.trim());
  return fields;
}

export function previewEmployeeCsv(
  csvText: string,
  existingEmployeeCodes: Set<string>,
  validOrgCodes: ValidOrgCodes,
): CsvPreviewResult {
  const normalized = csvText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rawLines = normalized.split("\n");

  const nonEmptyLines: Array<{ lineNumber: number; text: string }> = [];
  for (let i = 0; i < rawLines.length; i += 1) {
    const trimmed = rawLines[i].trim();
    if (trimmed.length > 0) {
      nonEmptyLines.push({ lineNumber: i + 1, text: rawLines[i] });
    }
  }

  if (nonEmptyLines.length <= 1) {
    return {
      totalRows: 0,
      validRows: [],
      errorRows: [],
      summary: { createCount: 0, updateCount: 0, errorCount: 0 },
    };
  }

  const headerCells = parseCsvLine(nonEmptyLines[0].text);
  const headerIndex = new Map<string, number>();
  headerCells.forEach((col, idx) => {
    headerIndex.set(col.trim().toLowerCase(), idx);
  });

  const getCell = (cells: string[], colName: string): string => {
    const idx = headerIndex.get(colName.toLowerCase());
    if (idx === undefined || idx >= cells.length) {
      return "";
    }
    return cells[idx].trim();
  };

  const validRows: CsvImportValidRow[] = [];
  const errorRows: CsvImportErrorRow[] = [];
  const seenEmployeeCodes = new Set<string>();
  let createCount = 0;
  let updateCount = 0;

  for (let i = 1; i < nonEmptyLines.length; i += 1) {
    const { lineNumber, text } = nonEmptyLines[i];
    const cells = parseCsvLine(text);

    const employeeCode = getCell(cells, "employeeCode");
    const fullName = getCell(cells, "fullName");
    const email = getCell(cells, "email");
    const factoryCode = getCell(cells, "factoryCode");
    const divisionCode = getCell(cells, "divisionCode");
    const departmentCode = getCell(cells, "departmentCode");
    const sectionCode = getCell(cells, "sectionCode");
    const lineCode = getCell(cells, "lineCode");
    const positionName = getCell(cells, "positionName");
    const employmentStatus = getCell(cells, "employmentStatus") || "ACTIVE";

    const rowErrors: string[] = [];

    if (!employeeCode) {
      rowErrors.push("Thiếu mã nhân viên (employeeCode).");
    } else if (seenEmployeeCodes.has(employeeCode)) {
      rowErrors.push(`Trùng mã nhân viên (employeeCode: ${employeeCode}) trong tệp CSV.`);
    } else {
      seenEmployeeCodes.add(employeeCode);
    }

    if (!fullName) {
      rowErrors.push("Thiếu họ tên (fullName).");
    }

    if (email && !EMAIL_REGEX.test(email)) {
      rowErrors.push(`Định dạng email không hợp lệ (email: ${email}).`);
    }

    if (factoryCode && !validOrgCodes.factories.has(factoryCode)) {
      rowErrors.push(`Mã nhà máy không tồn tại trong hệ thống (factoryCode: ${factoryCode}).`);
    }

    if (divisionCode && validOrgCodes.divisions && !validOrgCodes.divisions.has(divisionCode)) {
      rowErrors.push(`Mã khối/ban không tồn tại trong hệ thống (divisionCode: ${divisionCode}).`);
    }

    if (departmentCode && !validOrgCodes.departments.has(departmentCode)) {
      rowErrors.push(`Mã phòng ban không tồn tại trong hệ thống (departmentCode: ${departmentCode}).`);
    }

    if (sectionCode && validOrgCodes.sections && !validOrgCodes.sections.has(sectionCode)) {
      rowErrors.push(`Mã tổ/bộ phận không tồn tại trong hệ thống (sectionCode: ${sectionCode}).`);
    }

    if (lineCode && validOrgCodes.lines && !validOrgCodes.lines.has(lineCode)) {
      rowErrors.push(`Mã chuyền không tồn tại trong hệ thống (lineCode: ${lineCode}).`);
    }

    if (rowErrors.length > 0) {
      errorRows.push({
        rowNumber: lineNumber,
        employeeCode,
        fullName,
        errors: rowErrors,
      });
      continue;
    }

    const action: "CREATE" | "UPDATE" = existingEmployeeCodes.has(employeeCode)
      ? "UPDATE"
      : "CREATE";
    if (action === "CREATE") {
      createCount += 1;
    } else {
      updateCount += 1;
    }

    validRows.push({
      rowNumber: lineNumber,
      action,
      employeeCode,
      fullName,
      email: email || null,
      factoryCode: factoryCode || null,
      divisionCode: divisionCode || null,
      departmentCode: departmentCode || null,
      sectionCode: sectionCode || null,
      lineCode: lineCode || null,
      positionName: positionName || null,
      employmentStatus,
    });
  }

  return {
    totalRows: nonEmptyLines.length - 1,
    validRows,
    errorRows,
    summary: {
      createCount,
      updateCount,
      errorCount: errorRows.length,
    },
  };
}

export async function loadCsvValidationContext(): Promise<{
  existingEmployeeCodes: Set<string>;
  validOrgCodes: ValidOrgCodes;
}> {
  const [users, factories, divisions, departments, sections, lines] = await Promise.all([
    prisma.user.findMany({
      where: { employeeCode: { not: null } },
      select: { employeeCode: true },
    }),
    prisma.factory.findMany({ where: { isActive: true }, select: { code: true } }),
    prisma.division.findMany({ where: { isActive: true }, select: { code: true } }),
    prisma.department.findMany({ where: { isActive: true }, select: { code: true } }),
    prisma.section.findMany({ where: { isActive: true }, select: { code: true } }),
    prisma.productionLine.findMany({ where: { isActive: true }, select: { code: true } }),
  ]);

  const existingEmployeeCodes = new Set<string>();
  for (const u of users) {
    if (u.employeeCode) {
      existingEmployeeCodes.add(u.employeeCode);
    }
  }

  return {
    existingEmployeeCodes,
    validOrgCodes: {
      factories: new Set(factories.map((f) => f.code)),
      divisions: new Set(divisions.map((d) => d.code)),
      departments: new Set(departments.map((d) => d.code)),
      sections: new Set(sections.map((s) => s.code)),
      lines: new Set(lines.map((l) => l.code)),
    },
  };
}

export interface CommitCsvImportResult {
  syncLogId: string;
  totalRows: number;
  createdCount: number;
  updatedCount: number;
}

export async function commitEmployeeCsvImport(
  validRows: CsvImportValidRow[],
  actor: ActorContext,
  requestId: string,
): Promise<CommitCsvImportResult> {
  requireAccess(actor, PERMISSIONS.USER_IMPORT);

  const startedAt = new Date();

  return prisma.$transaction(async (tx) => {
    const [factories, divisions, departments, sections, lines, employeeRole] =
      await Promise.all([
        tx.factory.findMany({ select: { id: true, code: true } }),
        tx.division.findMany({ select: { id: true, code: true } }),
        tx.department.findMany({ select: { id: true, code: true } }),
        tx.section.findMany({ select: { id: true, code: true } }),
        tx.productionLine.findMany({ select: { id: true, code: true } }),
        tx.role.findUnique({ where: { code: "EMPLOYEE" }, select: { id: true } }),
      ]);

    const factoryMap = new Map(factories.map((f) => [f.code, f.id]));
    const divisionMap = new Map(divisions.map((d) => [d.code, d.id]));
    const departmentMap = new Map(departments.map((d) => [d.code, d.id]));
    const sectionMap = new Map(sections.map((s) => [s.code, s.id]));
    const lineMap = new Map(lines.map((l) => [l.code, l.id]));

    const now = new Date();
    let createdCount = 0;
    let updatedCount = 0;

    for (const row of validRows) {
      const existingUser = await tx.user.findUnique({
        where: { employeeCode: row.employeeCode },
        select: { id: true },
      });

      const factoryId = row.factoryCode ? (factoryMap.get(row.factoryCode) ?? null) : null;
      const divisionId = row.divisionCode ? (divisionMap.get(row.divisionCode) ?? null) : null;
      const departmentId = row.departmentCode
        ? (departmentMap.get(row.departmentCode) ?? null)
        : null;
      const sectionId = row.sectionCode ? (sectionMap.get(row.sectionCode) ?? null) : null;
      const lineId = row.lineCode ? (lineMap.get(row.lineCode) ?? null) : null;

      if (existingUser) {
        await tx.user.update({
          where: { id: existingUser.id },
          data: {
            displayName: row.fullName,
            email: row.email,
          },
        });

        await tx.employeeProfile.upsert({
          where: { userId: existingUser.id },
          update: {
            employeeCode: row.employeeCode,
            fullName: row.fullName,
            factoryId,
            divisionId,
            departmentId,
            sectionId,
            lineId,
            positionName: row.positionName,
            employmentStatus: row.employmentStatus,
            sourceSystem: "CSV_IMPORT",
            syncedAt: now,
          },
          create: {
            userId: existingUser.id,
            employeeCode: row.employeeCode,
            fullName: row.fullName,
            factoryId,
            divisionId,
            departmentId,
            sectionId,
            lineId,
            positionName: row.positionName,
            employmentStatus: row.employmentStatus,
            sourceSystem: "CSV_IMPORT",
            syncedAt: now,
          },
        });

        updatedCount += 1;
      } else {
        const createdUser = await tx.user.create({
          data: {
            employeeCode: row.employeeCode,
            displayName: row.fullName,
            email: row.email,
            authProvider: "csv_import",
            authSubject: row.employeeCode,
            status: "ACTIVE",
            employeeProfile: {
              create: {
                employeeCode: row.employeeCode,
                fullName: row.fullName,
                factoryId,
                divisionId,
                departmentId,
                sectionId,
                lineId,
                positionName: row.positionName,
                employmentStatus: row.employmentStatus,
                sourceSystem: "CSV_IMPORT",
                syncedAt: now,
              },
            },
            ...(employeeRole
              ? {
                  roles: {
                    create: { roleId: employeeRole.id },
                  },
                }
              : {}),
          },
          select: { id: true },
        });

        void createdUser;
        createdCount += 1;
      }
    }

    const syncLog = await tx.integrationSyncLog.create({
      data: {
        sourceSystem: "CSV_IMPORT",
        syncType: "EMPLOYEE_CSV",
        status: "SUCCESS",
        totalRows: validRows.length,
        successRows: createdCount + updatedCount,
        failedRows: 0,
        startedAt,
        completedAt: new Date(),
        triggeredById: actor.userId,
      },
      select: { id: true },
    });

    await recordAuditLog(
      {
        actorId: actor.userId,
        action: "USER_CSV_IMPORT_COMMIT",
        entityType: "IntegrationSyncLog",
        entityId: syncLog.id,
        afterJson: {
          totalRows: validRows.length,
          createdCount,
          updatedCount,
        },
        requestId,
      },
      tx,
    );

    return {
      syncLogId: syncLog.id,
      totalRows: validRows.length,
      createdCount,
      updatedCount,
    };
  });
}
