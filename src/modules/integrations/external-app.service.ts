import "server-only";
import type { ScopeType } from "@prisma/client";
import { prisma } from "@/server/db/prisma";

export interface ExternalApplicationDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  url: string;
  iconName: string;
  openInNewTab: boolean;
  sortOrder: number;
}

export interface ExternalAppTargetScope {
  targetScopeType: ScopeType | null;
  targetScopeId: string | null;
}

export interface EmployeeOrgScopeProfile {
  factoryId: string | null;
  divisionId: string | null;
  departmentId: string | null;
  sectionId: string | null;
  lineId: string | null;
}

export function isExternalAppVisibleToProfile(
  app: ExternalAppTargetScope,
  profile: EmployeeOrgScopeProfile | null,
): boolean {
  if (!app.targetScopeType || app.targetScopeType === "COMPANY") {
    return true;
  }

  if (!profile || !app.targetScopeId) {
    return false;
  }

  switch (app.targetScopeType) {
    case "FACTORY":
      return profile.factoryId === app.targetScopeId;
    case "DIVISION":
      return profile.divisionId === app.targetScopeId;
    case "DEPARTMENT":
      return profile.departmentId === app.targetScopeId;
    case "SECTION":
      return profile.sectionId === app.targetScopeId;
    case "LINE":
      return profile.lineId === app.targetScopeId;
    default:
      return false;
  }
}

export async function listActiveExternalApplications(
  userId: string,
): Promise<ExternalApplicationDto[]> {
  const [apps, profile] = await Promise.all([
    prisma.externalApplication.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        url: true,
        iconName: true,
        openInNewTab: true,
        sortOrder: true,
        targetScopeType: true,
        targetScopeId: true,
      },
    }),
    prisma.employeeProfile.findUnique({
      where: { userId },
      select: {
        factoryId: true,
        divisionId: true,
        departmentId: true,
        sectionId: true,
        lineId: true,
      },
    }),
  ]);

  return apps
    .filter((app) => isExternalAppVisibleToProfile(app, profile))
    .map((app) => ({
      id: app.id,
      code: app.code,
      name: app.name,
      description: app.description,
      url: app.url,
      iconName: app.iconName,
      openInNewTab: app.openInNewTab,
      sortOrder: app.sortOrder,
    }));
}
