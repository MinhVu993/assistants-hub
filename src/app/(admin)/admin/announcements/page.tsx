import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Megaphone,
  Plus,
  Search,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import type { AnnouncementPriority, AnnouncementStatus } from "@prisma/client";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { evaluateAccess } from "@/server/authorization/policy-engine";
import { listAdminAnnouncements } from "@/modules/announcements/announcement.service";
import { prisma } from "@/server/db/prisma";
import {
  formatLedgerDate,
  getContentStatusPresentation,
} from "@/components/ledger/document-ledger";
import { AccessDeniedState, EmptyState } from "@/components/ui/state-views";
import { AnnouncementActions } from "./_components/announcement-actions";
import { EditAnnouncementButton } from "./_components/edit-announcement-button";

export const metadata = {
  title: "Quản trị thông báo nội bộ | Cổng thông tin nhân viên",
};

const VALID_STATUSES = new Set<string>([
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
  "ARCHIVED",
  "CANCELLED",
]);

const VALID_PRIORITIES = new Set<string>(["NORMAL", "IMPORTANT", "URGENT"]);

const STATUS_OPTIONS: Array<{ value: AnnouncementStatus | ""; label: string }> = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "DRAFT", label: "Bản nháp" },
  { value: "IN_REVIEW", label: "Chờ duyệt" },
  { value: "APPROVED", label: "Đã duyệt" },
  { value: "PUBLISHED", label: "Đã xuất bản" },
];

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

function buildAdminAnnouncementsHref(params: {
  q?: string;
  status?: string;
  priority?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.status) sp.set("status", params.status);
  if (params.priority) sp.set("priority", params.priority);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/announcements?${qs}` : "/admin/announcements";
}

export default async function AdminAnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    priority?: string;
    page?: string;
  }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  const canCreate = evaluateAccess(actor, PERMISSIONS.ANNOUNCEMENT_CREATE).allowed;
  const canPublish = evaluateAccess(actor, PERMISSIONS.ANNOUNCEMENT_PUBLISH).allowed;
  const canViewReport = evaluateAccess(actor, PERMISSIONS.REPORT_VIEW).allowed;

  if (!canCreate && !canPublish) {
    return (
      <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12">
        <div className="mx-auto max-w-xl">
          <AccessDeniedState
            message="Tài khoản của bạn không được cấp quyền quản trị thông báo nội bộ."
            backHref="/home"
          />
        </div>
      </main>
    );
  }

  const sp = await searchParams;
  const search = (sp.q ?? "").trim();
  const status =
    sp.status && VALID_STATUSES.has(sp.status)
      ? (sp.status as AnnouncementStatus)
      : undefined;
  const priority =
    sp.priority && VALID_PRIORITIES.has(sp.priority)
      ? (sp.priority as AnnouncementPriority)
      : undefined;
  const parsedPage = Number.parseInt(sp.page ?? "1", 10);
  const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;

  const [result, publishedDocs] = await Promise.all([
    listAdminAnnouncements(
      {
        page,
        pageSize: 20,
        search: search || undefined,
        status,
        priority,
      },
      actor,
    ),
    prisma.document.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: { id: true, documentCode: true, title: true },
    }),
  ]);
  const availableDocuments = publishedDocs.map((d) => ({
    id: d.id,
    code: d.documentCode,
    title: d.title,
  }));

  const { items, pagination } = result;
  const hasFilters = Boolean(search || status || priority);

  return (
    <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
              <Link
                href="/home"
                className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cổng nhân viên</span>
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[var(--brand-primary)]">
                Quản trị thông báo
              </span>
            </div>
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              <Megaphone
                className="h-6 w-6 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <span>Quản lý thông báo nội bộ</span>
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Soạn thảo, cấu hình đối tượng nhận, phê duyệt và xuất bản thông báo theo phạm vi tổ chức.
            </p>
          </div>

          {canCreate ? (
            <Link
              href="/admin/announcements/new"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tạo thông báo mới</span>
            </Link>
          ) : null}
        </header>

        <section
          aria-label="Tìm kiếm và lọc thông báo quản trị"
          className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs"
        >
          <form
            method="GET"
            action="/admin/announcements"
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            {status ? <input type="hidden" name="status" value={status} /> : null}
            {priority ? (
              <input type="hidden" name="priority" value={priority} />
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
                placeholder="Tìm theo mã thông báo, tiêu đề..."
                aria-label="Tìm kiếm thông báo quản trị"
                className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2 pl-10 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--brand-primary-hover)]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Tìm kiếm</span>
            </button>

            {hasFilters ? (
              <Link
                href="/admin/announcements"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Xóa lọc</span>
              </Link>
            ) : null}
          </form>

          <div className="flex flex-wrap gap-2">
            {STATUS_OPTIONS.map((opt) => {
              const isActive = (status ?? "") === opt.value;
              return (
                <Link
                  key={opt.value || "all"}
                  href={buildAdminAnnouncementsHref({
                    q: search || undefined,
                    status: opt.value || undefined,
                    priority,
                  })}
                  className={`inline-flex min-h-[36px] items-center rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  {opt.label}
                </Link>
              );
            })}
          </div>
        </section>

        {items.length === 0 ? (
          <EmptyState
            title="Chưa có thông báo nào"
            description={
              hasFilters
                ? "Không có thông báo nào khớp với bộ lọc hiện tại."
                : "Bắt đầu tạo bản nháp thông báo đầu tiên bằng quy trình 4 bước."
            }
            actionLabel={canCreate ? "Tạo thông báo mới" : undefined}
            actionHref={canCreate ? "/admin/announcements/new" : undefined}
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="px-4 py-3">Thông báo</th>
                    <th className="px-4 py-3">Độ ưu tiên</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Người nhận</th>
                    <th className="px-4 py-3">Cập nhật</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {items.map((item) => {
                    const pStyle = getPriorityPresentation(item.priority);
                    const sStyle = getContentStatusPresentation(item.status);
                    const isUrgent = item.priority === "URGENT";
                    const isImportant = item.priority === "IMPORTANT";

                    return (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-[var(--bg-surface-subtle)]/40"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-[var(--brand-primary)]">
                              {item.announcementCode}
                            </span>
                            {item.status === "PUBLISHED" ? (
                              <Link
                                href={`/announcements/${item.slug}`}
                                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-action)] hover:underline"
                              >
                                <span>Xem</span>
                                <ExternalLink
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </Link>
                            ) : null}
                          </div>
                          <p className="mt-1 font-semibold text-[var(--text-primary)]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            Tạo bởi: {item.createdBy.displayName} (
                            <span className="font-mono">
                              {item.createdBy.employeeCode}
                            </span>
                            )
                          </p>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                            style={{
                              color: pStyle.fg,
                              backgroundColor: pStyle.bg,
                              borderColor: pStyle.border,
                            }}
                          >
                            {isUrgent ? (
                              <ShieldAlert
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            ) : isImportant ? (
                              <AlertCircle
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <Bell
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            )}
                            <span>{pStyle.label}</span>
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                            style={{
                              color: sStyle.fg,
                              backgroundColor: sStyle.bg,
                              borderColor: sStyle.border,
                            }}
                          >
                            {sStyle.label}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                            <Users
                              className="h-3.5 w-3.5 text-[var(--text-muted)]"
                              aria-hidden="true"
                            />
                            {item.status === "PUBLISHED" ? (
                              <span>{item.recipientCount}</span>
                            ) : (
                              <span>{item.targetsCount} quy tắc</span>
                            )}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                          {formatLedgerDate(item.updatedAt)}
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <EditAnnouncementButton
                              announcementId={item.id}
                              announcementCode={item.announcementCode}
                              title={item.title}
                              summary={item.summary}
                              status={item.status}
                              priority={item.priority}
                              isPinned={item.isPinned}
                              requiresAck={item.requiresAck}
                              availableDocuments={availableDocuments}
                            />
                            {item.status === "PUBLISHED" && canViewReport ? (
                              <Link
                                href={`/admin/announcements/${item.id}/report`}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
                              >
                                <BarChart3
                                  className="h-3.5 w-3.5 text-[var(--brand-primary)]"
                                  aria-hidden="true"
                                />
                                <span>Báo cáo</span>
                              </Link>
                            ) : null}
                            <AnnouncementActions
                              announcementId={item.id}
                              announcementCode={item.announcementCode}
                              title={item.title}
                              status={item.status}
                              priority={item.priority}
                              canPublish={canPublish}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {pagination.totalPages > 1 ? (
          <nav
            aria-label="Phân trang quản trị thông báo"
            className="flex items-center justify-between pt-2"
          >
            {pagination.page > 1 ? (
              <Link
                href={buildAdminAnnouncementsHref({
                  q: search || undefined,
                  status,
                  priority,
                  page: pagination.page - 1,
                })}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Trang trước</span>
              </Link>
            ) : (
              <span />
            )}

            <span className="font-mono text-xs text-[var(--text-secondary)]">
              Trang {pagination.page} / {pagination.totalPages}
            </span>

            {pagination.page < pagination.totalPages ? (
              <Link
                href={buildAdminAnnouncementsHref({
                  q: search || undefined,
                  status,
                  priority,
                  page: pagination.page + 1,
                })}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
              >
                <span>Trang sau</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </div>
    </main>
  );
}
