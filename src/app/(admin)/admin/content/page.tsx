import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileCode2,
  FileText,
  GitCompare,
  Plus,
  Search,
  X,
} from "lucide-react";
import type { ContentVersionStatus } from "@prisma/client";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { evaluateAccess } from "@/server/authorization/policy-engine";
import { listAdminContent } from "@/modules/content/content.service";
import {
  formatLedgerDate,
  getContentStatusPresentation,
} from "@/components/ledger/document-ledger";
import { AccessDeniedState, EmptyState } from "@/components/ui/state-views";

export const metadata = {
  title: "Quản trị nội dung ISO | Cổng thông tin nhân viên",
};

const STATUS_FILTERS: Array<{ value: ContentVersionStatus | ""; label: string }> = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "DRAFT", label: "Bản nháp" },
  { value: "IN_REVIEW", label: "Chờ duyệt" },
  { value: "APPROVED", label: "Đã duyệt" },
  { value: "PUBLISHED", label: "Hiện hành" },
  { value: "SUPERSEDED", label: "Đã thay thế" },
];

const VALID_STATUSES = new Set<string>([
  "DRAFT",
  "IN_REVIEW",
  "CHANGES_REQUESTED",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
  "SUPERSEDED",
  "EXPIRED",
  "WITHDRAWN",
  "REJECTED",
]);

function buildAdminContentHref(params: {
  q?: string;
  status?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.status) sp.set("status", params.status);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/content?${qs}` : "/admin/content";
}

export default async function AdminContentPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  const canCreate = evaluateAccess(actor, PERMISSIONS.CONTENT_CREATE).allowed;
  const canEdit = evaluateAccess(actor, PERMISSIONS.CONTENT_EDIT_DRAFT).allowed;
  const canApprove = evaluateAccess(actor, PERMISSIONS.CONTENT_APPROVE).allowed;
  const canPublish = evaluateAccess(actor, PERMISSIONS.CONTENT_PUBLISH).allowed;

  if (!canCreate && !canEdit && !canApprove && !canPublish) {
    return (
      <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12">
        <div className="mx-auto max-w-xl">
          <AccessDeniedState
            message="Tài khoản của bạn không được cấp quyền quản trị nội dung ISO."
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
      ? (sp.status as ContentVersionStatus)
      : undefined;
  const parsedPage = Number.parseInt(sp.page ?? "1", 10);
  const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;

  const result = await listAdminContent(
    {
      page,
      pageSize: 20,
      search: search || undefined,
      status,
    },
    actor,
  );

  const { items, pagination } = result;
  const hasFilters = Boolean(search || status);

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
                Quản trị nội dung ISO
              </span>
            </div>
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              <FileText
                className="h-6 w-6 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <span>Quản lý tài liệu &amp; phiên bản</span>
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Soạn thảo, so sánh phiên bản, phê duyệt và xuất bản chính sách nhà máy.
            </p>
          </div>

          {canCreate ? (
            <Link
              href="/admin/content/new"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tạo tài liệu mới</span>
            </Link>
          ) : null}
        </header>

        <section
          aria-label="Tìm kiếm và lọc nội dung quản trị"
          className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs"
        >
          <form
            method="GET"
            action="/admin/content"
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            {status ? <input type="hidden" name="status" value={status} /> : null}
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                defaultValue={search}
                placeholder="Tìm theo mã tài liệu (CS-HR-012), slug hoặc tiêu đề..."
                aria-label="Tìm kiếm nội dung quản trị"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-offset-0 focus:outline-[var(--brand-action)]"
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-5 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-hover)]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Tìm kiếm</span>
            </button>

            {hasFilters ? (
              <Link
                href="/admin/content"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Xóa lọc</span>
              </Link>
            ) : null}
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map((opt) => {
              const active = (status ?? "") === opt.value;
              return (
                <Link
                  key={opt.value || "all"}
                  href={buildAdminContentHref({
                    q: search || undefined,
                    status: opt.value || undefined,
                  })}
                  className={`inline-flex min-h-[38px] items-center rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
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
            title="Chưa có tài liệu nào"
            description={
              hasFilters
                ? "Không có tài liệu nào khớp với bộ lọc hiện tại."
                : "Bắt đầu bằng cách tạo bản nháp tài liệu ISO đầu tiên."
            }
            actionLabel={
              hasFilters
                ? "Xóa bộ lọc"
                : canCreate
                  ? "Tạo tài liệu mới"
                  : undefined
            }
            actionHref={
              hasFilters
                ? "/admin/content"
                : canCreate
                  ? "/admin/content/new"
                  : undefined
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="px-4 py-3">Mã &amp; Tiêu đề</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Phiên bản</th>
                    <th className="px-4 py-3">Danh mục / Đơn vị</th>
                    <th className="px-4 py-3">Cập nhật</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {items.map((item) => {
                    const effectiveStatus =
                      item.latestVersion?.status ?? item.status;
                    const statusStyle =
                      getContentStatusPresentation(effectiveStatus);
                    const versionLabel = item.latestVersion?.versionLabel
                      ? item.latestVersion.versionLabel.startsWith("v")
                        ? item.latestVersion.versionLabel
                        : `v${item.latestVersion.versionLabel}`
                      : "v1.0";

                    return (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-[var(--bg-surface-subtle)]/50"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                              <FileCode2
                                className="h-3 w-3 text-[var(--brand-primary)]"
                                aria-hidden="true"
                              />
                              {item.contentCode}
                            </span>
                            <span className="rounded bg-[var(--bg-surface-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                              {item.contentType}
                            </span>
                          </div>
                          <p className="mt-1 font-semibold text-[var(--text-primary)]">
                            {item.latestVersion?.title ?? item.slug}
                          </p>
                          <p className="font-mono text-xs text-[var(--text-muted)]">
                            /{item.slug}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                            style={{
                              color: statusStyle.fg,
                              backgroundColor: statusStyle.bg,
                              borderColor: statusStyle.border,
                            }}
                          >
                            {statusStyle.label}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                          {versionLabel}
                        </td>

                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-medium text-[var(--text-primary)]">
                            {item.category.name}
                          </p>
                          <p className="text-[var(--text-muted)]">
                            {item.ownerDepartment?.name ?? "Toàn công ty"}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 font-mono text-xs text-[var(--text-muted)]">
                          {formatLedgerDate(item.updatedAt)}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/admin/content/${item.id}/compare`}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
                            >
                              <GitCompare
                                className="h-3.5 w-3.5 text-[var(--brand-action)]"
                                aria-hidden="true"
                              />
                              <span>So sánh &amp; Duyệt</span>
                            </Link>

                            {item.currentPublishedVersionId ? (
                              <Link
                                href={`/knowledge/${item.slug}`}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--brand-action)] hover:bg-[var(--status-info-bg)]"
                                title="Xem bản đang hiển thị cho nhân viên"
                              >
                                <ExternalLink
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Xem</span>
                              </Link>
                            ) : null}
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
            aria-label="Phân trang danh sách nội dung"
            className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
          >
            {pagination.page > 1 ? (
              <Link
                href={buildAdminContentHref({
                  q: search || undefined,
                  status,
                  page: pagination.page - 1,
                })}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Trang trước</span>
              </Link>
            ) : (
              <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3.5 text-sm font-medium text-[var(--text-muted)] opacity-50">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Trang trước</span>
              </span>
            )}

            <span className="font-mono text-xs font-medium text-[var(--text-secondary)]">
              Trang {pagination.page} / {pagination.totalPages} ({pagination.total}{" "}
              tài liệu)
            </span>

            {pagination.page < pagination.totalPages ? (
              <Link
                href={buildAdminContentHref({
                  q: search || undefined,
                  status,
                  page: pagination.page + 1,
                })}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
              >
                <span>Trang sau</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3.5 text-sm font-medium text-[var(--text-muted)] opacity-50">
                <span>Trang sau</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
          </nav>
        ) : null}
      </div>
    </main>
  );
}
