"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Building2,
  FileText,
  Home,
  LayoutGrid,
  LogOut,
  Megaphone,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
import { OfflineBanner } from "@/components/ui/state-views";
import {
  EMPLOYEE_NAV_ITEMS,
  isNavItemActive,
  type EmployeeNavIconKey,
} from "./employee-nav-items";

const NAV_ICONS: Record<EmployeeNavIconKey, typeof Home> = {
  home: Home,
  announcements: Megaphone,
  knowledge: BookOpen,
  forms: FileText,
  applications: LayoutGrid,
};

export interface EmployeeShellProps {
  appName: string;
  displayName: string;
  orgLabel?: string | null;
  unreadCount?: number;
  canAccessAdmin?: boolean;
  children: React.ReactNode;
}

export function EmployeeShell({
  appName,
  displayName,
  orgLabel,
  unreadCount = 0,
  canAccessAdmin = false,
  children,
}: EmployeeShellProps) {
  const pathname = usePathname() ?? "/home";
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      const response = await fetch("/api/v1/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
      if (!response.ok) {
        throw new Error("Không thể đăng xuất.");
      }
      if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: "CLEAR_CACHES" });
      }
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Đăng xuất không thành công. Vui lòng thử lại.");
      setIsLoggingOut(false);
    }
  }

  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#employee-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--brand-primary)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white focus:shadow-md"
      >
        Chuyển đến nội dung chính
      </a>

      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Brand */}
          <Link
            href="/home"
            className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
            aria-label={appName}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-white">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="hidden sm:block">
              <p className="whitespace-nowrap text-sm font-bold leading-tight tracking-tight text-[var(--brand-primary)]">
                Cổng Thông Tin Nội Bộ
              </p>
              <p className="whitespace-nowrap text-[11px] font-medium text-[var(--text-muted)]">
                Employee Information Hub
              </p>
            </div>
          </Link>

          {/* Desktop single-line navigation */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden items-center gap-1 md:flex"
          >
            {EMPLOYEE_NAV_ITEMS.map((item) => {
              const Icon = NAV_ICONS[item.icon];
              const active = isNavItemActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)] ${
                    active
                      ? "bg-[var(--brand-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right actions & Identity */}
          <div className="flex shrink-0 items-center gap-2">
            {canAccessAdmin ? (
              <Link
                href="/admin/dashboard"
                className="hidden h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-xs font-semibold text-[var(--brand-primary)] transition-colors hover:border-[var(--brand-primary)] lg:inline-flex"
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Quản trị</span>
              </Link>
            ) : null}

            <Link
              href="/notifications"
              aria-label={
                unreadCount > 0
                  ? `Thông báo (${unreadCount} chưa đọc)`
                  : "Hộp thư thông báo"
              }
              className="relative inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute right-1 top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--status-urgent-fg)] px-1 text-[10px] font-bold leading-[18px] text-white">
                  {badgeText}
                </span>
              ) : null}
            </Link>

            <div className="hidden h-7 w-px bg-[var(--border-subtle)] sm:block" aria-hidden="true" />

            <div className="hidden max-w-[180px] text-right xl:block">
              <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                {displayName}
              </p>
              {orgLabel ? (
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {orgLabel}
                </p>
              ) : null}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              aria-label="Đăng xuất"
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isLoggingOut ? "Đang thoát..." : "Đăng xuất"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <OfflineBanner />

      <main
        id="employee-main-content"
        className="mx-auto w-full max-w-7xl px-4 py-6 pb-24 sm:px-6 md:pb-10"
      >
        {children}
      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] md:hidden"
      >
        <ul className="grid grid-cols-5">
          {EMPLOYEE_NAV_ITEMS.map((item) => {
            const Icon = NAV_ICONS[item.icon];
            const active = isNavItemActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[56px] min-w-[44px] cursor-pointer flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--brand-action)] ${
                    active
                      ? "text-[var(--brand-primary)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span
                    className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                      active
                        ? "bg-[var(--brand-primary)] text-white"
                        : "bg-transparent"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
