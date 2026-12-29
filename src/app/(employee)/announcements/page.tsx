import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  Megaphone,
  Pin,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import type { AnnouncementPriority } from "@prisma/client";
import { getCurrentSession } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import { listEmployeeAnnouncements } from "@/modules/announcements/announcement.service";
import { EmptyState } from "@/components/ui/state-views";
import { formatLedgerDate } from "@/components/ledger/document-ledger";

export const metadata = {
  title: "Trung tâm thông báo | Cổng thông tin nhân viên",
};

const PRIORITY_OPTIONS: Array<{
  value: AnnouncementPriority | "";
  label: string;
}> = [
  { value: "", label: "Tất cả mức độ" },
  { value: "URGENT", label: "Khẩn cấp" },
  { value: "IMPORTANT", label: "Quan trọng" },
  { value: "NORMAL", label: "Thông thường" },
];

const VALID_PRIORITIES = new Set<string>(["NORMAL", "IMPORTANT", "URGENT"]);

function getPriorityPresentation(priority: string) {
  switch (priority) {
    case "URGENT":
      return {
        label: "Khẩn cấp",
        fg: "var(--status-urgent-fg)",
        bg: "var(--status-urgent-bg)",
        border: "var(--status-urgent-border)",
      };
    case "IMPORTANT":
      return {
        label: "Quan trọng",
        fg: "var(--status-warning-fg)",
        bg: "var(--status-warning-bg)",
        border: "var(--status-warning-border)",
      };
    default:
      return {
        label: "Thông thường",
        fg: "var(--status-info-fg)",
        bg: "var(--status-info-bg)",
        border: "var(--status-info-border)",
      };
  }
}

function buildAnnouncementsHref(params: {
  q?: string;
  priority?: string;
  category?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.priority) sp.set("priority", params.priority);
  if (params.category) sp.set("category", params.category);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/announcements?${qs}` : "/announcements";
}

export default async function EmployeeAnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    search?: string;
    priority?: string;
    category?: string;
    page?: string;
  }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const sp = await searchParams;
  const search = (sp.q ?? sp.search ?? "").trim();
  const priority =
    sp.priority && VALID_PRIORITIES.has(sp.priority)
      ? (sp.priority as AnnouncementPriority)
      : undefined;
  const categoryId = sp.category?.trim() || undefined;
  const parsedPage = Number.parseInt(sp.page ?? "1", 10);
  const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;
  const pageSize = 12;

  const [departments, result] = await Promise.all([
    prisma.department.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true },
    }),
    listEmployeeAnnouncements(session.userId, {
      page: categoryId ? 1 : page,
      pageSize: categoryId ? 100 : pageSize,
      search: search || undefined,
      priority,
    }),
  ]);

  let items = result.items;
  let pagination = result.pagination;

  if (categoryId) {
    const filteredByDept = result.items.filter(
      (item) => item.ownerDepartment?.id === categoryId,
    );
    const total = filteredByDept.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    items = filteredByDept.slice(start, start + pageSize);
    pagination = {
      page: safePage,
      pageSize,
      total,
      totalPages,
    };
  }

  const hasFilters = Boolean(search || priority || categoryId);

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--brand-primary)]">
          <Megaphone className="h-4 w-4" aria-hidden="true" />
          <span>Trung tâm thông báo nội bộ</span>
        </div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          Thông báo dành cho bạn
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Cập nhật các thông báo vận hành, lịch làm việc và quy định mới nhất theo đơn vị công tác.
        </p>
      </header>

      <section
        aria-label="Tìm kiếm và lọc thông báo"
        className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs"
      >
        <form
          method="GET"
          action="/announcements"
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          {priority ? (
            <input type="hidden" name="priority" value={priority} />
          ) : null}
          {categoryId ? (
            <input type="hidden" name="category" value={categoryId} />
          ) : null}

          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              defaultValue={search}
              placeholder="Tìm theo tiêu đề, mã thông báo hoặc nội dung..."
              aria-label="Tìm kiếm thông báo"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2 pl-10 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Tìm kiếm</span>
          </button>

          {hasFilters ? (
            <Link
              href="/announcements"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Xóa lọc</span>
            </Link>
          ) : null}
        </form>

        <div className="space-y-2.5 pt-1">
          <div
            role="group"
            aria-label="Lọc theo mức độ ưu tiên"
            className="flex flex-wrap gap-2"
          >
            {PRIORITY_OPTIONS.map((opt) => {
              const isActive = (priority ?? "") === opt.value;
              return (
                <Link
                  key={opt.value || "all-priority"}
                  href={buildAnnouncementsHref({
                    q: search || undefined,
                    priority: opt.value || undefined,
                    category: categoryId,
                  })}
                  className={`inline-flex min-h-[44px] items-center rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    isActive
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {opt.label}
                </Link>
              );
            })}
          </div>

          {departments.length > 0 ? (
            <div
              role="group"
              aria-label="Lọc theo bộ phận ban hành"
              className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-2.5"
            >
              <Link
                href={buildAnnouncementsHref({
                  q: search || undefined,
                  priority,
                })}
                className={`inline-flex min-h-[44px] items-center rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  !categoryId
                    ? "border-[var(--brand-action)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
                }`}
              >
                Tất cả bộ phận
              </Link>
              {departments.map((dept) => {
                const isActive = categoryId === dept.id;
                return (
                  <Link
                    key={dept.id}
                    href={buildAnnouncementsHref({
                      q: search || undefined,
                      priority,
                      category: dept.id,
                    })}
                    className={`inline-flex min-h-[44px] items-center rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? "border-[var(--brand-action)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
                    }`}
                  >
                    {dept.name}
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <p>
          Hiển thị{" "}
          <span className="font-mono font-semibold text-[var(--text-primary)]">
            {items.length}
          </span>{" "}
          /{" "}
          <span className="font-mono font-semibold text-[var(--text-primary)]">
            {pagination.total}
          </span>{" "}
          thông báo
        </p>
        <p className="font-mono">
          Trang {pagination.page}/{pagination.totalPages}
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Chưa có thông báo phù hợp"
          description={
            hasFilters
              ? "Không tìm thấy thông báo nào khớp với bộ lọc hiện tại. Hãy thử từ khóa hoặc mức độ khác."
              : "Hiện chưa có thông báo nào được gửi tới đơn vị công tác của bạn."
          }
          actionLabel={hasFilters ? "Xem tất cả thông báo" : "Về trang chủ"}
          actionHref={hasFilters ? "/announcements" : "/home"}
        />
      ) : (
        <ul className="space-y-3" aria-label="Danh sách thông báo">
          {items.map((item) => {
            const pStyle = getPriorityPresentation(item.priority);
            const isUrgent = item.priority === "URGENT";
            const isImportant = item.priority === "IMPORTANT";

            return (
              <li key={item.id}>
                <Link
                  href={`/announcements/${item.slug}`}
                  className={`block min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-subtle)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)] ${
                    isUrgent
                      ? "border-l-4 border-l-[var(--status-urgent-fg)]"
                      : isImportant
                        ? "border-l-4 border-l-[var(--status-warning-fg)]"
                        : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                      style={{
                        color: pStyle.fg,
                        backgroundColor: pStyle.bg,
                        borderColor: pStyle.border,
                      }}
                    >
                      {isUrgent ? (
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : isImportant ? (
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{pStyle.label}</span>
                    </span>

                    {item.isPinned ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--brand-primary)]">
                        <Pin className="h-3 w-3" aria-hidden="true" />
                        <span>Đã ghim</span>
                      </span>
                    ) : null}

                    {item.requiresAck ? (
                      <span
                        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                        style={{
                          color: "var(--status-warning-fg)",
                          backgroundColor: "var(--status-warning-bg)",
                          borderColor: "var(--status-warning-border)",
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cần xác nhận</span>
                      </span>
                    ) : null}

                    <span className="ml-auto inline-flex items-center gap-1 font-mono text-xs text-[var(--text-muted)]">
                      <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{item.announcementCode}</span>
                    </span>
                  </div>

                  <h2 className="mt-2.5 text-base font-semibold leading-snug text-[var(--text-primary)]">
                    {item.title}
                  </h2>

                  {item.summary ? (
                    <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-[var(--text-secondary)]">
                      {item.summary}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--border-subtle)] pt-2.5 text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{item.ownerDepartment?.name ?? "Toàn công ty"}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {formatLedgerDate(item.publishedAt ?? item.displayFrom)}
                      </span>
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {pagination.totalPages > 1 ? (
        <nav
          aria-label="Phân trang thông báo"
          className="flex items-center justify-between gap-2 pt-2"
        >
          {pagination.page > 1 ? (
            <Link
              href={buildAnnouncementsHref({
                q: search || undefined,
                priority,
                category: categoryId,
                page: pagination.page - 1,
              })}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Trang trước</span>
            </Link>
          ) : (
            <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-muted)] opacity-60">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Trang trước</span>
            </span>
          )}

          <span className="font-mono text-xs text-[var(--text-secondary)]">
            {pagination.page} / {pagination.totalPages}
          </span>

          {pagination.page < pagination.totalPages ? (
            <Link
              href={buildAnnouncementsHref({
                q: search || undefined,
                priority,
                category: categoryId,
                page: pagination.page + 1,
              })}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
            >
              <span>Trang sau</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-muted)] opacity-60">
              <span>Trang sau</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
        </nav>
      ) : null}
    </div>
  );
}
