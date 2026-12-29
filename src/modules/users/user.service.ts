import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { requireAccess, type ActorContext } from "@/server/authorization/policy-engine";
import type { ListUsersQuery } from "./user.schema";

export interface AdminUserListItem {
  id: string;
  employeeCode: string | null;
  displayName: string;
  email: string | null;
  status: "ACTIVE" | "INACTIVE" | "LOCKED";
  roles: string[];
  createdAt: string;
  profile: {
    fullName: string;
    positionName: string | null;
    employmentStatus: string;
    factory: { id: string; code: string; name: string } | null;
    division: { id: string; code: string; name: string } | null;
    department: { id: string; code: string; name: string } | null;
    section: { id: string; code: string; name: string } | null;
    line: { id: string; code: string; name: string } | null;
  } | null;
}

export interface ListUsersResult {
  items: AdminUserListItem[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  orgOptions: {
    factories: Array<{ code: string; name: string }>;
    departments: Array<{ code: string; name: string }>;
  };
}

function buildScopeWhere(actor: ActorContext): Prisma.UserWhereInput | null {
  if (actor.scopes.some((scope) => scope.scopeType === "COMPANY")) {
    return {};
  }

  const profileScopeOr: Prisma.EmployeeProfileWhereInput[] = [];
  for (const scope of actor.scopes) {
    if (!scope.scopeId) continue;
    switch (scope.scopeType) {
      case "FACTORY":
        profileScopeOr.push({ factoryId: scope.scopeId });
        break;
      case "DIVISION":
        profileScopeOr.push({ divisionId: scope.scopeId });
        break;
      case "DEPARTMENT":
        profileScopeOr.push({ departmentId: scope.scopeId });
        break;
      case "SECTION":
        profileScopeOr.push({ sectionId: scope.scopeId });
        break;
      case "LINE":
        profileScopeOr.push({ lineId: scope.scopeId });
        break;
      default:
        break;
    }
  }

  if (profileScopeOr.length === 0) {
    return null;
  }

  return {
    employeeProfile: {
      is: {
        OR: profileScopeOr,
      },
    },
  };
}

export async function listUsers(
  query: ListUsersQuery,
  actor: ActorContext,
): Promise<ListUsersResult> {
  requireAccess(actor, PERMISSIONS.USER_MANAGE);

  const scopeWhere = buildScopeWhere(actor);
  if (scopeWhere === null) {
    return {
      items: [],
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems: 0,
        totalPages: 0,
      },
      orgOptions: { factories: [], departments: [] },
    };
  }

  const andClauses: Prisma.UserWhereInput[] = [scopeWhere];

  if (query.status) {
    andClauses.push({ status: query.status });
  }

  if (query.search) {
    andClauses.push({
      OR: [
        { employeeCode: { contains: query.search, mode: "insensitive" } },
        { displayName: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
        {
          employeeProfile: {
            is: { fullName: { contains: query.search, mode: "insensitive" } },
          },
        },
      ],
    });
  }

  if (query.factoryCode) {
    andClauses.push({
      employeeProfile: {
        is: { factory: { code: query.factoryCode } },
      },
    });
  }

  if (query.departmentCode) {
    andClauses.push({
      employeeProfile: {
        is: { department: { code: query.departmentCode } },
      },
    });
  }

  const where: Prisma.UserWhereInput = { AND: andClauses };

  const orderBy: Prisma.UserOrderByWithRelationInput = {
    [query.sortBy]: query.sortOrder,
  };

  const skip = (query.page - 1) * query.pageSize;

  const [totalItems, rows, factories, departments] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy,
      skip,
      take: query.pageSize,
      select: {
        id: true,
        employeeCode: true,
        displayName: true,
        email: true,
        status: true,
        createdAt: true,
        roles: {
          select: {
            role: { select: { code: true } },
          },
        },
        employeeProfile: {
          select: {
            fullName: true,
            positionName: true,
            employmentStatus: true,
            factory: { select: { id: true, code: true, name: true } },
            division: { select: { id: true, code: true, name: true } },
            department: { select: { id: true, code: true, name: true } },
            section: { select: { id: true, code: true, name: true } },
            line: { select: { id: true, code: true, name: true } },
          },
        },
      },
    }),
    prisma.factory.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
      select: { code: true, name: true },
    }),
    prisma.department.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
      select: { code: true, name: true },
    }),
  ]);

  const items: AdminUserListItem[] = rows.map((row) => ({
    id: row.id,
    employeeCode: row.employeeCode,
    displayName: row.displayName,
    email: row.email,
    status: row.status,
    roles: row.roles.map((r) => r.role.code),
    createdAt: row.createdAt.toISOString(),
    profile: row.employeeProfile
      ? {
          fullName: row.employeeProfile.fullName,
          positionName: row.employeeProfile.positionName,
          employmentStatus: row.employeeProfile.employmentStatus,
          factory: row.employeeProfile.factory,
          division: row.employeeProfile.division,
          department: row.employeeProfile.department,
          section: row.employeeProfile.section,
          line: row.employeeProfile.line,
        }
      : null,
  }));

  return {
    items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: totalItems === 0 ? 0 : Math.ceil(totalItems / query.pageSize),
    },
    orgOptions: {
      factories,
      departments,
    },
  };
}
