import { PrismaClient, ScopeType, UserStatus } from "@prisma/client";
import { pathToFileURL } from "node:url";

export interface SeedFactory {
  code: string;
  name: string;
}

export interface SeedDivision {
  code: string;
  name: string;
  factoryCode: string;
}

export interface SeedDepartment {
  code: string;
  name: string;
  divisionCode: string;
}

export interface SeedSection {
  code: string;
  name: string;
  departmentCode: string;
}

export interface SeedProductionLine {
  code: string;
  name: string;
  sectionCode: string;
}

export interface SeedRole {
  code: string;
  name: string;
  description: string;
  permissionCodes: string[];
}

export interface SeedPermission {
  code: string;
  name: string;
  description: string;
}

export interface SeedEmployee {
  employeeCode: string;
  displayName: string;
  fullName: string;
  email: string;
  authProvider: string;
  authSubject: string;
  status: UserStatus;
  preferredLocale: string;
  positionName: string;
  factoryCode: string | null;
  divisionCode: string | null;
  departmentCode: string | null;
  sectionCode: string | null;
  lineCode: string | null;
  roleCodes: string[];
  scopes: Array<{
    scopeType: ScopeType;
    scopeCode: string | null;
  }>;
}

export interface SeedExternalApp {
  code: string;
  name: string;
  description: string;
  url: string;
  iconName: string;
  openInNewTab: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface SyntheticSeedDataset {
  factories: SeedFactory[];
  divisions: SeedDivision[];
  departments: SeedDepartment[];
  sections: SeedSection[];
  lines: SeedProductionLine[];
  permissions: SeedPermission[];
  roles: SeedRole[];
  employees: SeedEmployee[];
  externalApps: SeedExternalApp[];
}

const DEFAULT_ATTENDANCE_URL = "https://attendance.demo.local";
const DEFAULT_MEAL_URL = "https://meal.demo.local";

export function buildSyntheticSeedDataset(
  env: Record<string, string | undefined> = process.env,
): SyntheticSeedDataset {
  const factories: SeedFactory[] = [
    { code: "FAC-01", name: "Nhà máy Số 1 (Demo)" },
    { code: "FAC-02", name: "Nhà máy Số 2 (Demo)" },
  ];

  const divisions: SeedDivision[] = [
    { code: "DIV-01", name: "Khối Sản xuất Cơ khí", factoryCode: "FAC-01" },
    { code: "DIV-02", name: "Khối Lắp ráp Điện tử", factoryCode: "FAC-01" },
    { code: "DIV-03", name: "Khối Đóng gói & Kho vận", factoryCode: "FAC-02" },
  ];

  const departments: SeedDepartment[] = [
    { code: "DEPT-01", name: "Phòng Gia công CNC", divisionCode: "DIV-01" },
    { code: "DEPT-02", name: "Phòng Bảo trì Thiết bị", divisionCode: "DIV-01" },
    { code: "DEPT-03", name: "Phòng Lắp ráp Bo mạch", divisionCode: "DIV-02" },
    { code: "DEPT-04", name: "Phòng Kiểm soát Chất lượng", divisionCode: "DIV-02" },
    { code: "DEPT-05", name: "Phòng Đóng gói Thành phẩm", divisionCode: "DIV-03" },
    { code: "DEPT-06", name: "Phòng Kho vận & Xuất nhập", divisionCode: "DIV-03" },
  ];

  const sections: SeedSection[] = [
    { code: "SEC-01", name: "Tổ CNC Ca A", departmentCode: "DEPT-01" },
    { code: "SEC-02", name: "Tổ Bảo trì Điện", departmentCode: "DEPT-02" },
    { code: "SEC-03", name: "Tổ SMT 01", departmentCode: "DEPT-03" },
    { code: "SEC-04", name: "Tổ QC Đầu ra", departmentCode: "DEPT-04" },
    { code: "SEC-05", name: "Tổ Đóng gói Tự động", departmentCode: "DEPT-05" },
    { code: "SEC-06", name: "Tổ Kho Thành phẩm", departmentCode: "DEPT-06" },
  ];

  const lines: SeedProductionLine[] = [
    { code: "LINE-01", name: "Chuyền CNC-01", sectionCode: "SEC-01" },
    { code: "LINE-02", name: "Chuyền CNC-02", sectionCode: "SEC-01" },
    { code: "LINE-03", name: "Chuyền SMT-01", sectionCode: "SEC-03" },
    { code: "LINE-04", name: "Chuyền QC-01", sectionCode: "SEC-04" },
    { code: "LINE-05", name: "Chuyền PKG-01", sectionCode: "SEC-05" },
    { code: "LINE-06", name: "Chuyền WH-01", sectionCode: "SEC-06" },
  ];

  const permissions: SeedPermission[] = [
    { code: "content:read", name: "Đọc nội dung & biểu mẫu", description: "Xem thông báo, chính sách, hướng dẫn và biểu mẫu được phân phối" },
    { code: "content:create", name: "Tạo bản nháp nội dung", description: "Tạo bản nháp chính sách và hướng dẫn" },
    { code: "content:edit_draft", name: "Chỉnh sửa bản nháp", description: "Chỉnh sửa bản nháp nội dung trong phạm vi" },
    { code: "content:submit_review", name: "Gửi duyệt nội dung", description: "Chuyển bản nháp sang trạng thái chờ duyệt" },
    { code: "content:approve", name: "Phê duyệt nội dung", description: "Phê duyệt hoặc yêu cầu chỉnh sửa nội dung" },
    { code: "content:publish", name: "Phát hành nội dung", description: "Phát hành hoặc lên lịch phiên bản đã duyệt" },
    { code: "announcement:create", name: "Tạo thông báo", description: "Soạn thảo thông báo nội bộ" },
    { code: "announcement:publish", name: "Phát hành thông báo", description: "Phát hành thông báo trong phạm vi được cấp" },
    { code: "announcement:publish_company_wide", name: "Phát hành thông báo toàn công ty", description: "Phát hành thông báo tới toàn thể nhân sự" },
    { code: "audience:manage", name: "Quản lý nhóm đối tượng", description: "Tạo và chỉnh sửa nhóm đối tượng nhận" },
    { code: "document:upload", name: "Tải lên tài liệu & biểu mẫu", description: "Tải lên và quản lý phiên bản biểu mẫu" },
    { code: "document:download_sensitive", name: "Tải tài liệu nhạy cảm", description: "Quyền tải xuống các tài liệu thuộc nhóm nhạy cảm" },
    { code: "report:view", name: "Xem báo cáo đọc/xác nhận", description: "Xem tỷ lệ đọc và xác nhận thông báo theo phạm vi" },
    { code: "report:export", name: "Xuất báo cáo CSV/XLSX", description: "Xuất danh sách chi tiết người đọc/xác nhận" },
    { code: "feedback:manage", name: "Quản lý phản hồi nhân viên", description: "Xem, phản hồi và cập nhật trạng thái phiếu góp ý" },
    { code: "user:manage", name: "Quản lý tài khoản người dùng", description: "Xem và quản lý người dùng, vai trò và phạm vi" },
    { code: "user:import", name: "Import nhân viên CSV/XLSX", description: "Nhập danh sách nhân sự từ tệp CSV/XLSX" },
    { code: "org:manage", name: "Quản trị cơ cấu tổ chức", description: "Quản lý và đồng bộ cơ cấu tổ chức" },
    { code: "integration:manage", name: "Quản lý ứng dụng liên kết", description: "Cấu hình liên kết ứng dụng Chấm công / Báo cơm" },
    { code: "audit:read", name: "Xem nhật ký kiểm toán", description: "Tra cứu nhật ký thao tác hệ thống (chỉ đọc)" },
  ];

  const roles: SeedRole[] = [
    {
      code: "EMPLOYEE",
      name: "Nhân viên",
      description: "Vai trò cơ bản cho toàn bộ nhân viên nhà máy",
      permissionCodes: ["content:read"],
    },
    {
      code: "LINE_LEADER",
      name: "Tổ trưởng chuyền",
      description: "Quản lý trực tiếp theo chuyền sản xuất",
      permissionCodes: ["content:read", "report:view"],
    },
    {
      code: "SECTION_SUPERVISOR",
      name: "Giám sát tổ",
      description: "Giám sát hoạt động cấp tổ sản xuất",
      permissionCodes: ["content:read", "report:view"],
    },
    {
      code: "DEPT_MANAGER",
      name: "Trưởng phòng",
      description: "Quản lý cấp phòng ban",
      permissionCodes: [
        "content:read",
        "content:create",
        "content:edit_draft",
        "content:submit_review",
        "content:approve",
        "announcement:create",
        "announcement:publish",
        "document:upload",
        "report:view",
        "feedback:manage",
      ],
    },
    {
      code: "FACTORY_DIRECTOR",
      name: "Giám đốc nhà máy",
      description: "Lãnh đạo điều hành cấp nhà máy",
      permissionCodes: [
        "content:read",
        "content:approve",
        "content:publish",
        "announcement:create",
        "announcement:publish",
        "report:view",
        "report:export",
        "audit:read",
      ],
    },
    {
      code: "HR_ADMIN",
      name: "Quản trị Nhân sự",
      description: "Quản trị danh mục nhân sự, nội dung HR và thông báo toàn công ty",
      permissionCodes: [
        "content:read",
        "content:create",
        "content:edit_draft",
        "content:submit_review",
        "content:approve",
        "content:publish",
        "announcement:create",
        "announcement:publish",
        "announcement:publish_company_wide",
        "audience:manage",
        "document:upload",
        "document:download_sensitive",
        "report:view",
        "report:export",
        "feedback:manage",
        "user:manage",
        "user:import",
        "org:manage",
        "audit:read",
      ],
    },
    {
      code: "IT_ADMIN",
      name: "Quản trị Hệ thống IT",
      description: "Quản trị kỹ thuật, tài khoản và ứng dụng liên kết (không mặc nhiên đọc tài liệu nhạy cảm)",
      permissionCodes: [
        "content:read",
        "user:manage",
        "user:import",
        "org:manage",
        "integration:manage",
        "audit:read",
      ],
    },
    {
      code: "EHS_OFFICER",
      name: "Chuyên viên An toàn EHS",
      description: "Phụ trách thông báo và tài liệu an toàn lao động",
      permissionCodes: [
        "content:read",
        "content:create",
        "content:edit_draft",
        "content:submit_review",
        "announcement:create",
        "document:upload",
        "report:view",
      ],
    },
    {
      code: "CONTENT_EDITOR",
      name: "Biên tập viên Nội dung",
      description: "Biên tập tin tức, thông báo và tài liệu nội bộ",
      permissionCodes: [
        "content:read",
        "content:create",
        "content:edit_draft",
        "content:submit_review",
        "announcement:create",
        "document:upload",
      ],
    },
    {
      code: "AUDITOR",
      name: "Kiểm toán viên",
      description: "Chỉ đọc nhật ký kiểm toán và báo cáo",
      permissionCodes: ["content:read", "report:view", "audit:read"],
    },
  ];

  // Build 40 100% synthetic employees (DEMO-0001..DEMO-0040)
  const employees: SeedEmployee[] = [];
  const lineAssignments: Array<{
    factoryCode: string;
    divisionCode: string;
    departmentCode: string;
    sectionCode: string | null;
    lineCode: string | null;
  }> = [
    {
      factoryCode: "FAC-01",
      divisionCode: "DIV-01",
      departmentCode: "DEPT-01",
      sectionCode: "SEC-01",
      lineCode: "LINE-01",
    },
    {
      factoryCode: "FAC-01",
      divisionCode: "DIV-01",
      departmentCode: "DEPT-01",
      sectionCode: "SEC-01",
      lineCode: "LINE-02",
    },
    {
      factoryCode: "FAC-01",
      divisionCode: "DIV-01",
      departmentCode: "DEPT-02",
      sectionCode: "SEC-02",
      lineCode: null, // Irregular hierarchy: maintenance section without production line
    },
    {
      factoryCode: "FAC-01",
      divisionCode: "DIV-02",
      departmentCode: "DEPT-03",
      sectionCode: "SEC-03",
      lineCode: "LINE-03",
    },
    {
      factoryCode: "FAC-01",
      divisionCode: "DIV-02",
      departmentCode: "DEPT-04",
      sectionCode: "SEC-04",
      lineCode: "LINE-04",
    },
    {
      factoryCode: "FAC-02",
      divisionCode: "DIV-03",
      departmentCode: "DEPT-05",
      sectionCode: "SEC-05",
      lineCode: "LINE-05",
    },
    {
      factoryCode: "FAC-02",
      divisionCode: "DIV-03",
      departmentCode: "DEPT-06",
      sectionCode: "SEC-06",
      lineCode: "LINE-06",
    },
  ];

  for (let i = 1; i <= 40; i += 1) {
    const padded = String(i).padStart(4, "0");
    const employeeCode = `DEMO-${padded}`;
    const email = `demo.${padded}@demo.local`;

    let roleCodes: string[] = ["EMPLOYEE"];
    let positionName = "Công nhân sản xuất";
    let scopes: Array<{ scopeType: ScopeType; scopeCode: string | null }> = [];
    const slot = lineAssignments[(i - 1) % lineAssignments.length];
    let factoryCode: string | null = slot.factoryCode;
    let divisionCode: string | null = slot.divisionCode;
    let departmentCode: string | null = slot.departmentCode;
    let sectionCode: string | null = slot.sectionCode;
    let lineCode: string | null = slot.lineCode;

    if (i === 1) {
      roleCodes = ["IT_ADMIN", "EMPLOYEE"];
      positionName = "Quản trị Hệ thống IT";
      factoryCode = "FAC-01";
      divisionCode = null;
      departmentCode = null;
      sectionCode = null;
      lineCode = null;
      scopes = [{ scopeType: ScopeType.COMPANY, scopeCode: null }];
    } else if (i === 2) {
      roleCodes = ["HR_ADMIN", "EMPLOYEE"];
      positionName = "Chuyên viên Nhân sự";
      factoryCode = "FAC-01";
      divisionCode = null;
      departmentCode = null;
      sectionCode = null;
      lineCode = null;
      scopes = [{ scopeType: ScopeType.COMPANY, scopeCode: null }];
    } else if (i === 3) {
      roleCodes = ["FACTORY_DIRECTOR", "EMPLOYEE"];
      positionName = "Giám đốc Nhà máy 1";
      factoryCode = "FAC-01";
      divisionCode = null;
      departmentCode = null;
      sectionCode = null;
      lineCode = null;
      scopes = [{ scopeType: ScopeType.FACTORY, scopeCode: "FAC-01" }];
    } else if (i === 4) {
      roleCodes = ["FACTORY_DIRECTOR", "EMPLOYEE"];
      positionName = "Giám đốc Nhà máy 2";
      factoryCode = "FAC-02";
      divisionCode = null;
      departmentCode = null;
      sectionCode = null;
      lineCode = null;
      scopes = [{ scopeType: ScopeType.FACTORY, scopeCode: "FAC-02" }];
    } else if (i === 5) {
      roleCodes = ["DEPT_MANAGER", "EMPLOYEE"];
      positionName = "Trưởng phòng Gia công CNC";
      factoryCode = "FAC-01";
      divisionCode = "DIV-01";
      departmentCode = "DEPT-01";
      sectionCode = null;
      lineCode = null;
      scopes = [{ scopeType: ScopeType.DEPARTMENT, scopeCode: "DEPT-01" }];
    } else if (i === 6) {
      roleCodes = ["SECTION_SUPERVISOR", "EMPLOYEE"];
      positionName = "Giám sát Tổ CNC Ca A";
      factoryCode = "FAC-01";
      divisionCode = "DIV-01";
      departmentCode = "DEPT-01";
      sectionCode = "SEC-01";
      lineCode = null;
      scopes = [{ scopeType: ScopeType.SECTION, scopeCode: "SEC-01" }];
    } else if (i === 7) {
      roleCodes = ["LINE_LEADER", "EMPLOYEE"];
      positionName = "Tổ trưởng Chuyền CNC-01";
      factoryCode = "FAC-01";
      divisionCode = "DIV-01";
      departmentCode = "DEPT-01";
      sectionCode = "SEC-01";
      lineCode = "LINE-01";
      scopes = [{ scopeType: ScopeType.LINE, scopeCode: "LINE-01" }];
    } else if (i === 8) {
      roleCodes = ["EHS_OFFICER", "EMPLOYEE"];
      positionName = "Chuyên viên An toàn EHS";
      factoryCode = "FAC-01";
      divisionCode = null;
      departmentCode = null;
      sectionCode = null;
      lineCode = null;
      scopes = [{ scopeType: ScopeType.COMPANY, scopeCode: null }];
    } else if (i === 9) {
      roleCodes = ["CONTENT_EDITOR", "EMPLOYEE"];
      positionName = "Biên tập viên Truyền thông Nội bộ";
      factoryCode = "FAC-01";
      divisionCode = null;
      departmentCode = null;
      sectionCode = null;
      lineCode = null;
      scopes = [{ scopeType: ScopeType.COMPANY, scopeCode: null }];
    } else if (i === 10) {
      roleCodes = ["AUDITOR", "EMPLOYEE"];
      positionName = "Kiểm toán Nội bộ";
      factoryCode = "FAC-01";
      divisionCode = null;
      departmentCode = null;
      sectionCode = null;
      lineCode = null;
      scopes = [{ scopeType: ScopeType.COMPANY, scopeCode: null }];
    }

    employees.push({
      employeeCode,
      displayName: `Nhân viên Demo ${padded}`,
      fullName: `Nhân viên Demo ${padded}`,
      email,
      authProvider: "mock",
      authSubject: employeeCode,
      status: UserStatus.ACTIVE,
      preferredLocale: "vi-VN",
      positionName,
      factoryCode,
      divisionCode,
      departmentCode,
      sectionCode,
      lineCode,
      roleCodes,
      scopes,
    });
  }

  const attendanceUrl =
    env.ATTENDANCE_APP_URL?.trim() || DEFAULT_ATTENDANCE_URL;
  const mealUrl = env.MEAL_APP_URL?.trim() || DEFAULT_MEAL_URL;

  const externalApps: SeedExternalApp[] = [
    {
      code: "EXT-ATTENDANCE",
      name: "Hệ thống Chấm công",
      description: "Liên kết ngoài tới hệ thống chấm công hiện hữu của nhà máy",
      url: attendanceUrl,
      iconName: "clock",
      openInNewTab: true,
      sortOrder: 1,
      isActive: true,
    },
    {
      code: "EXT-MEAL",
      name: "Hệ thống Đăng ký Suất ăn",
      description: "Liên kết ngoài tới hệ thống đăng ký suất ăn công nghiệp",
      url: mealUrl,
      iconName: "utensils",
      openInNewTab: true,
      sortOrder: 2,
      isActive: true,
    },
  ];

  return {
    factories,
    divisions,
    departments,
    sections,
    lines,
    permissions,
    roles,
    employees,
    externalApps,
  };
}

export async function seedDatabase(
  prisma: PrismaClient,
  env: Record<string, string | undefined> = process.env,
): Promise<void> {
  if ((env.NODE_ENV ?? process.env.NODE_ENV) === "production") {
    throw new Error(
      "Refusing to run synthetic seedDatabase with mock users when NODE_ENV is production.",
    );
  }

  const dataset = buildSyntheticSeedDataset(env);

  // 1. Factories
  const factoryMap = new Map<string, string>();
  for (const factory of dataset.factories) {
    const record = await prisma.factory.upsert({
      where: { code: factory.code },
      update: { name: factory.name, isActive: true },
      create: { code: factory.code, name: factory.name, isActive: true },
    });
    factoryMap.set(factory.code, record.id);
  }

  // 2. Divisions
  const divisionMap = new Map<string, string>();
  for (const division of dataset.divisions) {
    const factoryId = factoryMap.get(division.factoryCode);
    if (!factoryId) {
      throw new Error(`Missing factory ${division.factoryCode} for division ${division.code}`);
    }
    const record = await prisma.division.upsert({
      where: { code: division.code },
      update: { name: division.name, factoryId, isActive: true },
      create: { code: division.code, name: division.name, factoryId, isActive: true },
    });
    divisionMap.set(division.code, record.id);
  }

  // 3. Departments
  const departmentMap = new Map<string, string>();
  for (const dept of dataset.departments) {
    const divisionId = divisionMap.get(dept.divisionCode);
    if (!divisionId) {
      throw new Error(`Missing division ${dept.divisionCode} for department ${dept.code}`);
    }
    const record = await prisma.department.upsert({
      where: { code: dept.code },
      update: { name: dept.name, divisionId, isActive: true },
      create: { code: dept.code, name: dept.name, divisionId, isActive: true },
    });
    departmentMap.set(dept.code, record.id);
  }

  // 4. Sections
  const sectionMap = new Map<string, string>();
  for (const section of dataset.sections) {
    const departmentId = departmentMap.get(section.departmentCode);
    if (!departmentId) {
      throw new Error(`Missing department ${section.departmentCode} for section ${section.code}`);
    }
    const record = await prisma.section.upsert({
      where: { code: section.code },
      update: { name: section.name, departmentId, isActive: true },
      create: { code: section.code, name: section.name, departmentId, isActive: true },
    });
    sectionMap.set(section.code, record.id);
  }

  // 5. ProductionLines
  const lineMap = new Map<string, string>();
  for (const line of dataset.lines) {
    const sectionId = sectionMap.get(line.sectionCode);
    if (!sectionId) {
      throw new Error(`Missing section ${line.sectionCode} for line ${line.code}`);
    }
    const record = await prisma.productionLine.upsert({
      where: { code: line.code },
      update: { name: line.name, sectionId, isActive: true },
      create: { code: line.code, name: line.name, sectionId, isActive: true },
    });
    lineMap.set(line.code, record.id);
  }

  // 6. Permissions
  const permissionMap = new Map<string, string>();
  for (const perm of dataset.permissions) {
    const record = await prisma.permission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, description: perm.description },
      create: { code: perm.code, name: perm.name, description: perm.description },
    });
    permissionMap.set(perm.code, record.id);
  }

  // 7. Roles & RolePermissions
  const roleMap = new Map<string, string>();
  for (const role of dataset.roles) {
    const record = await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, description: role.description },
      create: { code: role.code, name: role.name, description: role.description },
    });
    roleMap.set(role.code, record.id);

    for (const permCode of role.permissionCodes) {
      const permissionId = permissionMap.get(permCode);
      if (!permissionId) {
        throw new Error(`Missing permission ${permCode} for role ${role.code}`);
      }
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: record.id,
            permissionId,
          },
        },
        update: {},
        create: {
          roleId: record.id,
          permissionId,
        },
      });
    }
  }

  // Helper to resolve scopeCode -> entity id
  const resolveScopeId = (scopeType: ScopeType, scopeCode: string | null): string | null => {
    if (!scopeCode || scopeType === ScopeType.COMPANY) return null;
    switch (scopeType) {
      case ScopeType.FACTORY:
        return factoryMap.get(scopeCode) ?? null;
      case ScopeType.DIVISION:
        return divisionMap.get(scopeCode) ?? null;
      case ScopeType.DEPARTMENT:
        return departmentMap.get(scopeCode) ?? null;
      case ScopeType.SECTION:
        return sectionMap.get(scopeCode) ?? null;
      case ScopeType.LINE:
        return lineMap.get(scopeCode) ?? null;
      default:
        return null;
    }
  };

  // 8. Users, EmployeeProfiles, UserRoles, UserScopes
  for (const emp of dataset.employees) {
    const user = await prisma.user.upsert({
      where: {
        authProvider_authSubject: {
          authProvider: emp.authProvider,
          authSubject: emp.authSubject,
        },
      },
      update: {
        employeeCode: emp.employeeCode,
        displayName: emp.displayName,
        email: emp.email,
        status: emp.status,
        preferredLocale: emp.preferredLocale,
      },
      create: {
        employeeCode: emp.employeeCode,
        displayName: emp.displayName,
        email: emp.email,
        authProvider: emp.authProvider,
        authSubject: emp.authSubject,
        status: emp.status,
        preferredLocale: emp.preferredLocale,
      },
    });

    await prisma.employeeProfile.upsert({
      where: { userId: user.id },
      update: {
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        factoryId: emp.factoryCode ? (factoryMap.get(emp.factoryCode) ?? null) : null,
        divisionId: emp.divisionCode ? (divisionMap.get(emp.divisionCode) ?? null) : null,
        departmentId: emp.departmentCode ? (departmentMap.get(emp.departmentCode) ?? null) : null,
        sectionId: emp.sectionCode ? (sectionMap.get(emp.sectionCode) ?? null) : null,
        lineId: emp.lineCode ? (lineMap.get(emp.lineCode) ?? null) : null,
        positionName: emp.positionName,
        employmentStatus: "ACTIVE",
        sourceSystem: "SYNTHETIC_SEED",
      },
      create: {
        userId: user.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        factoryId: emp.factoryCode ? (factoryMap.get(emp.factoryCode) ?? null) : null,
        divisionId: emp.divisionCode ? (divisionMap.get(emp.divisionCode) ?? null) : null,
        departmentId: emp.departmentCode ? (departmentMap.get(emp.departmentCode) ?? null) : null,
        sectionId: emp.sectionCode ? (sectionMap.get(emp.sectionCode) ?? null) : null,
        lineId: emp.lineCode ? (lineMap.get(emp.lineCode) ?? null) : null,
        positionName: emp.positionName,
        employmentStatus: "ACTIVE",
        sourceSystem: "SYNTHETIC_SEED",
      },
    });

    for (const roleCode of emp.roleCodes) {
      const roleId = roleMap.get(roleCode);
      if (!roleId) {
        throw new Error(`Missing role ${roleCode} for employee ${emp.employeeCode}`);
      }
      await prisma.userRole.upsert({
        where: {
          userId_roleId: {
            userId: user.id,
            roleId,
          },
        },
        update: {},
        create: {
          userId: user.id,
          roleId,
        },
      });
    }

    for (const scope of emp.scopes) {
      const scopeId = resolveScopeId(scope.scopeType, scope.scopeCode);
      const existingScope = await prisma.userScope.findFirst({
        where: {
          userId: user.id,
          scopeType: scope.scopeType,
          scopeId,
        },
      });
      if (!existingScope) {
        await prisma.userScope.create({
          data: {
            userId: user.id,
            scopeType: scope.scopeType,
            scopeId,
          },
        });
      }
    }
  }

  // 9. ExternalApplications
  for (const app of dataset.externalApps) {
    await prisma.externalApplication.upsert({
      where: { code: app.code },
      update: {
        name: app.name,
        description: app.description,
        url: app.url,
        iconName: app.iconName,
        openInNewTab: app.openInNewTab,
        sortOrder: app.sortOrder,
        isActive: app.isActive,
      },
      create: {
        code: app.code,
        name: app.name,
        description: app.description,
        url: app.url,
        iconName: app.iconName,
        openInNewTab: app.openInNewTab,
        sortOrder: app.sortOrder,
        isActive: app.isActive,
      },
    });
  }
}

const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const prisma = new PrismaClient();
  seedDatabase(prisma)
    .then(async () => {
      await prisma.$disconnect();
      console.log("Seed completed successfully.");
    })
    .catch(async (error) => {
      console.error("Seed failed:", error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
