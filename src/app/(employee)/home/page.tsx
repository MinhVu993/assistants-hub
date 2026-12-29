import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  HelpCircle,
  History,
  Megaphone,
  MessageSquarePlus,
  ShieldCheck,
  Utensils,
} from "lucide-react";
import { getCurrentSession } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import { getEmployeeHomeData } from "@/modules/home/home.service";
import { HomeSearchBar } from "./_components/home-search-bar";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ q?: string | string[] }>;
}

function formatDateVi(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

function renderExternalAppIcon(iconName: string) {
  const normalized = iconName.toLowerCase();
  if (normalized.includes("clock") || normalized.includes("attendance")) {
    return <Clock className="h-5 w-5" aria-hidden="true" />;
  }
  if (normalized.includes("utensil") || normalized.includes("meal")) {
    return <Utensils className="h-5 w-5" aria-hidden="true" />;
  }
  return <ExternalLink className="h-5 w-5" aria-hidden="true" />;
}

export default async function EmployeeHomePage({ searchParams }: HomePageProps) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const resolvedParams = await searchParams;
  const rawQ = Array.isArray(resolvedParams.q)
    ? resolvedParams.q[0]
    : resolvedParams.q;

  const [homeData, profile] = await Promise.all([
    getEmployeeHomeData(session.userId, rawQ),
    prisma.employeeProfile.findUnique({
      where: { userId: session.userId },
      select: {
        employeeCode: true,
        factory: { select: { name: true } },
        department: { select: { name: true } },
      },
    }),
  ]);

  const todayLabel = new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="space-y-6">
      {/* Official Bulletin Masthead */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center rounded bg-[var(--bg-surface-subtle)] px-2 py-0.5 font-mono font-medium text-[var(--brand-primary)]">
                {profile?.employeeCode ?? "EMPLOYEE"}
              </span>
              {profile?.factory?.name ? (
                <span className="text-[var(--text-muted)]">
                  {profile.factory.name}
                  {profile.department?.name ? ` · ${profile.department.name}` : ""}
                </span>
              ) : null}
              <span className="text-[var(--border-strong)]">•</span>
              <span className="capitalize text-[var(--text-muted)]">{todayLabel}</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
              Xin chào, {session.user.displayName}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              Tra cứu thông báo chính thức, chính sách hiện hành, biểu mẫu và liên kết ứng dụng nội bộ.
            </p>
          </div>
          <div className="w-full lg:max-w-md">
            <HomeSearchBar key={homeData.query} initialQuery={homeData.query} />
          </div>
        </div>
      </section>

      {/* Main 12-column asymmetric workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 8 cols: Official Bulletin & Policy Feed */}
        <div className="space-y-6 lg:col-span-8">
          {/* 1. Pending Acknowledgements */}
          <section aria-labelledby="section-pending-ack" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2
                id="section-pending-ack"
                className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]"
              >
                <ShieldCheck className="h-4 w-4 text-[var(--status-urgent-fg)]" aria-hidden="true" />
                <span>Cần xác nhận đã đọc ({homeData.pendingAcknowledgements.length})</span>
              </h2>
            </div>

            {homeData.pendingAcknowledgements.length > 0 ? (
              <div className="space-y-3">
                {homeData.pendingAcknowledgements.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-[var(--border-subtle)] border-l-4 border-l-[var(--status-urgent-fg)] bg-[var(--bg-surface)] p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--status-urgent-bg)] px-2 py-0.5 text-[11px] font-bold uppercase text-[var(--status-urgent-fg)]">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        {item.priority === "URGENT" ? "Khẩn cấp · Cần xác nhận" : "Cần xác nhận đã đọc"}
                      </span>
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {item.code}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">
                      {item.summary}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
                      <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                        Ban hành: {formatDateVi(item.publishedAt)}
                        {item.departmentName ? ` · ${item.departmentName}` : ""}
                      </span>
                      <Link
                        href={`/announcements/${item.slug}`}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--brand-action)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-action-hover)]"
                      >
                        <span>Xem &amp; Xác nhận</span>
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-[var(--status-effective-border)] bg-[var(--status-effective-bg)] px-4 py-3.5 text-sm text-[var(--status-effective-fg)]">
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <p className="font-medium">
                  Bạn đã hoàn tất tất cả thông báo yêu cầu xác nhận đã đọc trong phạm vi của mình.
                </p>
              </div>
            )}
          </section>

          {/* 2. Important & Latest Announcements */}
          <section aria-labelledby="section-announcements" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2
                id="section-announcements"
                className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]"
              >
                <Megaphone className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                <span>Thông báo mới nhất</span>
              </h2>
              <Link
                href="/announcements"
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--brand-action)] hover:underline"
              >
                <span>Xem tất cả</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {homeData.latestUpdates.length > 0 ? (
              <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {homeData.latestUpdates.map((item) => (
                  <Link
                    key={item.id}
                    href={`/announcements/${item.slug}`}
                    className="block cursor-pointer p-4 transition-colors hover:bg-[var(--bg-surface-subtle)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-medium text-[var(--text-muted)]">
                          {item.code}
                        </span>
                        {item.priority === "URGENT" ? (
                          <span className="rounded bg-[var(--status-urgent-bg)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--status-urgent-fg)]">
                            Khẩn cấp
                          </span>
                        ) : item.priority === "IMPORTANT" ? (
                          <span className="rounded bg-[var(--status-warning-bg)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--status-warning-fg)]">
                            Quan trọng
                          </span>
                        ) : null}
                      </div>
                      <span className="font-mono text-xs text-[var(--text-muted)]">
                        {formatDateVi(item.publishedAt)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">
                      {item.summary}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--text-muted)]">
                Chưa có thông báo mới phù hợp với bộ lọc hiện tại.
              </div>
            )}
          </section>

          {/* 3. Recently Updated Policies & Guides */}
          <section aria-labelledby="section-recent-changes" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2
                id="section-recent-changes"
                className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]"
              >
                <History className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                <span>Chính sách &amp; Quy định vừa cập nhật</span>
              </h2>
              <Link
                href="/knowledge"
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 text-xs font-semibold text-[var(--brand-action)] hover:underline"
              >
                <span>Thư viện quy định</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {homeData.recentlyChangedContent.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {homeData.recentlyChangedContent.map((policy) => (
                  <Link
                    key={policy.id}
                    href={`/knowledge/${policy.slug}`}
                    className="flex cursor-pointer flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--brand-primary)]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-medium text-[var(--text-muted)]">
                          {policy.contentCode} · v{policy.versionLabel}
                        </span>
                        <span className="rounded bg-[var(--status-effective-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--status-effective-fg)]">
                          HIỆN HÀNH
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-[var(--text-primary)]">
                        {policy.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                        {policy.changeSummary || policy.summary}
                      </p>
                    </div>
                    <p className="mt-3 border-t border-[var(--border-subtle)] pt-2.5 font-mono text-[11px] text-[var(--text-muted)]">
                      Hiệu lực: {formatDateVi(policy.effectiveFrom)} · {policy.categoryName}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--text-muted)]">
                Chưa có chính sách nào được phát hành.
              </div>
            )}
          </section>
        </div>

        {/* Right 4 cols: Quick Access & External Applications Rail */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Quick Shortcuts */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]">
              Truy cập nhanh
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <Link
                href="/knowledge"
                className="flex min-h-[84px] cursor-pointer flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-surface)]"
              >
                <BookOpen className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Quy định &amp; Chính sách
                </span>
              </Link>
              <Link
                href="/forms"
                className="flex min-h-[84px] cursor-pointer flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-surface)]"
              >
                <FileText className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Biểu mẫu &amp; Tài liệu
                </span>
              </Link>
              <Link
                href="/faq"
                className="flex min-h-[84px] cursor-pointer flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-surface)]"
              >
                <HelpCircle className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Câu hỏi thường gặp
                </span>
              </Link>
              <Link
                href="/feedback"
                className="flex min-h-[84px] cursor-pointer flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-surface)]"
              >
                <MessageSquarePlus className="h-5 w-5 text-[var(--brand-primary)]" aria-hidden="true" />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Gửi câu hỏi / Góp ý
                </span>
              </Link>
            </div>
          </section>

          {/* Existing External Applications (Attendance & Meal) */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]">
                Ứng dụng hiện có
              </h2>
              <Link
                href="/applications"
                className="inline-flex min-h-[36px] cursor-pointer items-center text-xs font-semibold text-[var(--brand-action)] hover:underline"
              >
                Tất cả
              </Link>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Liên kết trực tiếp đến hệ thống Chấm công và Báo cơm hiện hành của công ty.
            </p>
            <div className="mt-3 space-y-2.5">
              {homeData.externalApplications.length > 0 ? (
                homeData.externalApplications.map((app) => (
                  <a
                    key={app.id}
                    href={app.url}
                    target={app.openInNewTab ? "_blank" : undefined}
                    rel={app.openInNewTab ? "noopener noreferrer" : undefined}
                    className="flex min-h-[56px] cursor-pointer items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--bg-surface)]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-white">
                      {renderExternalAppIcon(app.iconName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {app.name}
                      </p>
                      {app.description ? (
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {app.description}
                        </p>
                      ) : null}
                    </div>
                    <ExternalLink className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                  </a>
                ))
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  Chưa có ứng dụng liên kết nào được cấu hình.
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
