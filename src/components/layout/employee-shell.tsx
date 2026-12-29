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
  children: React.ReactNode;
}

export function EmployeeShell({
  appName,
  displayName,
  orgLabel,
  unreadCount = 0,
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
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/home"
              className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[var(--brand-primary)] text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
              aria-label={appName}
            >
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold uppercase tracking-wide text-[var(--brand-primary)]">
                {appName}
              </p>
              <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {displayName}
              </p>
              {orgLabel ? (
                <p className="truncate text-xs text-[var(--text-muted)]">
                  {orgLabel}
                </p>
              ) : null}
            </div>
          </div>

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
                  className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)] ${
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

          <div className="flex shrink-0 items-center gap-1">
            <Link
              href="/announcements"
              aria-label={
                unreadCount > 0
                  ? `Thông báo (${unreadCount} chưa đọc)`
                  : "Thông báo"
              }
              className="relative inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute right-1.5 top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--status-urgent-fg)] px-1 text-[11px] font-semibold leading-[18px] text-white">
                  {badgeText}
                </span>
              ) : null}
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              aria-label="Đăng xuất"
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
              <span className="hidden lg:inline">
                {isLoggingOut ? "Đang thoát..." : "Đăng xuất"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <OfflineBanner />

      <main
        id="employee-main-content"
        className="mx-auto w-full max-w-5xl px-4 py-5 pb-20 md:pb-8"
      >
        {children}
      </main>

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
