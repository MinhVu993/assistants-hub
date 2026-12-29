import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileCode2,
  FolderOpen,
  Lock,
  Search,
  X,
} from "lucide-react";
import type { ContentVersionStatus } from "@prisma/client";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { evaluateAccess } from "@/server/authorization/policy-engine";
import { prisma } from "@/server/db/prisma";
import {
  listAdminDocuments,
  listPublishedDocuments,
} from "@/modules/documents/document.service";
import {
  formatLedgerDate,
  getContentStatusPresentation,
} from "@/components/ledger/document-ledger";
import { AccessDeniedState, EmptyState } from "@/components/ui/state-views";
import {
  DocumentAdminClient,
  PublishDocumentVersionButton,
} from "./_components/document-admin-client";
import { EditDocumentButton } from "./_components/edit-document-button";

export const metadata = {
  title: "Quản trị biểu mẫu & tài liệu | Cổng thông tin nhân viên",
};

const STATUS_FILTERS: Array<{ value: ContentVersionStatus | ""; label: string }> =
  [
    { value: "", label: "Tất cả trạng thái" },
    { value: "DRAFT", label: "Bản nháp" },
    { value: "PUBLISHED", label: "Hiện hành" },
    { value: "EXPIRED", label: "Hết hiệu lực" },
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

function buildAdminDocumentsHref(params: {
  q?: string;
  status?: string;
  category?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.status) sp.set("status", params.status);
  if (params.category) sp.set("category", params.category);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/documents?${qs}` : "/admin/documents";
}

export default async function AdminDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    category?: string;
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

  const canUpload = evaluateAccess(actor, PERMISSIONS.DOCUMENT_UPLOAD).allowed;
  const canPublish = evaluateAccess(actor, PERMISSIONS.CONTENT_PUBLISH).allowed;

  if (!canUpload && !canPublish) {
    return (
      <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12">
        <div className="mx-auto max-w-xl">
          <AccessDeniedState
            message="Tài khoản của bạn không được cấp quyền quản trị biểu mẫu và tài liệu."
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
  const categoryId = sp.category?.trim() || undefined;
  const parsedPage = Number.parseInt(sp.page ?? "1", 10);
  const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;

  const [categories, result] = await Promise.all([
    prisma.contentCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    canUpload
      ? listAdminDocuments(
          {
            page,
            pageSize: 20,
            search: search || undefined,
            categoryId,
            status,
          },
          actor,
        )
      : listPublishedDocuments(
          {
            page,
            pageSize: 20,
            search: search || undefined,
            categoryId,
          },
          actor,
        ),
  ]);

  const { items, pagination } = result;
  const hasFilters = Boolean(search || status || categoryId);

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
                Quản trị biểu mẫu &amp; tài liệu
              </span>
            </div>
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              <FolderOpen
                className="h-6 w-6 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <span>Quản lý biểu mẫu &amp; tệp đính kèm</span>
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Tạo hồ sơ biểu mẫu, tải lên phiên bản mới qua presigned upload và xuất bản tới nhân viên.
            </p>
          </div>
        </header>

        <DocumentAdminClient
          categories={categories}
          documents={items.map((doc) => ({
            id: doc.id,
            documentCode: doc.documentCode,
            title: doc.title,
            latestVersionId: doc.latestVersion?.id ?? null,
            latestVersionLabel: doc.latestVersion?.versionLabel ?? null,
            latestVersionStatus: doc.latestVersion?.status ?? null,
          }))}
          canUpload={canUpload}
        />

        <section
          aria-label="Tìm kiếm và lọc biểu mẫu quản trị"
          className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs"
        >
          <form
            method="GET"
            action="/admin/documents"
            className="flex flex-col gap-2.5 sm:flex-row"
          >
            {status ? <input type="hidden" name="status" value={status} /> : null}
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
                placeholder="Tìm theo mã biểu mẫu (BM-HR-001) hoặc tên tài liệu..."
                aria-label="Tìm kiếm biểu mẫu quản trị"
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
                href="/admin/documents"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Xóa lọc</span>
              </Link>
            ) : null}
          </form>

          {canUpload ? (
            <div className="flex flex-wrap items-center gap-2">
              {STATUS_FILTERS.map((opt) => {
                const active = (status ?? "") === opt.value;
                return (
                  <Link
                    key={opt.value || "all"}
                    href={buildAdminDocumentsHref({
                      q: search || undefined,
                      status: opt.value || undefined,
                      category: categoryId,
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
          ) : null}
        </section>

        {items.length === 0 ? (
          <EmptyState
            title="Chưa có biểu mẫu nào"
            description={
              hasFilters
                ? "Không có biểu mẫu nào khớp với bộ lọc hiện tại."
                : "Bắt đầu bằng cách tạo hồ sơ biểu mẫu đầu tiên ở phía trên."
            }
            actionLabel={hasFilters ? "Xóa bộ lọc" : undefined}
            actionHref={hasFilters ? "/admin/documents" : undefined}
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="px-4 py-3">Mã &amp; Tên biểu mẫu</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Phiên bản mới nhất</th>
                    <th className="px-4 py-3">Danh mục</th>
                    <th className="px-4 py-3">Hiệu lực</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {items.map((doc) => {
                    const latest = doc.latestVersion;
                    const isExpired =
                      doc.status === "EXPIRED" || Boolean(latest?.isExpired);
                    const effectiveStatus = isExpired
                      ? "EXPIRED"
                      : latest?.status ?? doc.status;
                    const statusStyle =
                      getContentStatusPresentation(effectiveStatus);
                    const versionLabel = latest?.versionLabel
                      ? latest.versionLabel.startsWith("v")
                        ? latest.versionLabel
                        : `v${latest.versionLabel}`
                      : "Chưa có tệp";

                    const canPublishLatest =
                      canPublish &&
                      latest !== null &&
                      latest.status !== "PUBLISHED";

                    return (
                      <tr
                        key={doc.id}
                        className="transition-colors hover:bg-[var(--bg-surface-subtle)]/50"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                              <FileCode2
                                className="h-3 w-3 text-[var(--brand-primary)]"
                                aria-hidden="true"
                              />
                              {doc.documentCode}
                            </span>
                            {doc.isSensitive ? (
                              <span
                                className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold"
                                style={{
                                  color: "var(--status-warning-fg)",
                                  backgroundColor: "var(--status-warning-bg)",
                                  borderColor: "var(--status-warning-border)",
                                }}
                              >
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                <span>Nhạy cảm</span>
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 font-semibold text-[var(--text-primary)]">
                            {doc.title}
                          </p>
                          {latest ? (
                            <p className="truncate text-xs text-[var(--text-muted)]">
                              {latest.originalFileName}
                            </p>
                          ) : null}
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                            style={{
                              color: statusStyle.fg,
                              backgroundColor: statusStyle.bg,
                              borderColor: statusStyle.border,
                            }}
                          >
                            {isExpired ? (
                              <AlertTriangle
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            ) : null}
                            <span>{statusStyle.label}</span>
                          </span>
                        </td>

                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                          {versionLabel}
                        </td>

                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-medium text-[var(--text-primary)]">
                            {doc.categoryName ?? "—"}
                          </p>
                          <p className="text-[var(--text-muted)]">
                            {doc.ownerDepartmentName ?? "Toàn công ty"}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 font-mono text-xs text-[var(--text-muted)]">
                          {formatLedgerDate(latest?.effectiveFrom ?? doc.updatedAt)}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            {canPublishLatest && latest ? (
                              <PublishDocumentVersionButton
                                documentId={doc.id}
                                versionId={latest.id}
                                versionLabel={versionLabel}
                              />
                            ) : null}

                            <EditDocumentButton
                              documentId={doc.id}
                              documentCode={doc.documentCode}
                              title={doc.title}
                              description={doc.description}
                              isSensitive={doc.isSensitive}
                              status={doc.status}
                            />

                            <Link
                              href={`/forms/${doc.id}`}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--brand-action)] hover:bg-[var(--status-info-bg)]"
                              title="Xem chi tiết biểu mẫu"
                            >
                              <ExternalLink
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Xem</span>
                            </Link>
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
            aria-label="Phân trang danh sách biểu mẫu quản trị"
            className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
          >
            {pagination.page > 1 ? (
              <Link
                href={buildAdminDocumentsHref({
                  q: search || undefined,
                  status,
                  category: categoryId,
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
              Trang {pagination.page} / {pagination.totalPages} (
              {pagination.total} biểu mẫu)
            </span>

            {pagination.page < pagination.totalPages ? (
              <Link
                href={buildAdminDocumentsHref({
                  q: search || undefined,
                  status,
                  category: categoryId,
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
