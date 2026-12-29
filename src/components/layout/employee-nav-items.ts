export type EmployeeNavIconKey =
  | "home"
  | "announcements"
  | "knowledge"
  | "forms"
  | "applications";

export interface EmployeeNavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: EmployeeNavIconKey;
}

export const EMPLOYEE_NAV_ITEMS: readonly EmployeeNavItem[] = [
  { href: "/home", label: "Trang chủ", icon: "home" },
  { href: "/announcements", label: "Thông báo", icon: "announcements" },
  { href: "/knowledge", label: "Quy định", icon: "knowledge" },
  { href: "/forms", label: "Biểu mẫu", icon: "forms" },
  { href: "/applications", label: "Ứng dụng", icon: "applications" },
] as const;

function normalizePathname(path: string): string {
  if (path.length > 1 && path.endsWith("/")) {
    return path.slice(0, -1);
  }
  return path;
}

export function isNavItemActive(pathname: string, href: string): boolean {
  const normalizedPath = normalizePathname(pathname);
  const normalizedHref = normalizePathname(href);

  if (normalizedPath === normalizedHref) {
    return true;
  }

  return normalizedPath.startsWith(`${normalizedHref}/`);
}
