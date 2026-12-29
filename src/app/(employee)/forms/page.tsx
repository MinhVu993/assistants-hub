import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  FileText,
  FolderOpen,
  Lock,
  Search,
  X,
} from "lucide-react";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { prisma } from "@/server/db/prisma";
import { listPublishedDocuments } from "@/modules/documents/document.service";
import { EmptyState } from "@/components/ui/state-views";
import { formatLedgerDate } from "@/components/ledger/document-ledger";

export const metadata = {
  title: "Trung tâm biểu mẫu & tài liệu | Cổng thông tin nhân viên",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function buildFormsHref(params: {
  q?: string;
  category?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.category) sp.set("category", params.category);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/forms?${qs}` : "/forms";
}

export default async function EmployeeFormsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    search?: string;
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

  const sp = await searchParams;
  const search = (sp.q ?? sp.search ?? "").trim();
  const categoryId = sp.category?.trim() || undefined;
  const parsedPage = Number.parseInt(sp.page ?? "1", 10);
  const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;

  const [categories, documentsResult] = await Promise.all([
    prisma.contentCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, code: true, name: true, slug: true },
    }),
    listPublishedDocuments(
      {
        page,
        pageSize: 12,
        search: search || undefined,
        categoryId,
      },
      actor,
    ),
  ]);

  const hasFilters = Boolean(search || categoryId);
  const { items, pagination } = documentsResult;

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--brand-primary)]">
          <FolderOpen className="h-4 w-4" aria-hidden="true" />
          <span>Trung tâm biểu mẫu ISO</span>
        </div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          Biểu mẫu &amp; tài liệu tải xuống
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Tải về các biểu mẫu chuẩn hiện hành của nhà máy. Luôn kiểm tra trạng thái hiệu lực trước khi sử dụng.
        </p>
      </header>

      <section
        aria-label="Tìm kiếm và lọc biểu mẫu"
        className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs"
      >
        <form
          method="GET"
          action="/forms"
          className="flex flex-col gap-2.5 sm:flex-row"
        >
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
              placeholder="Tìm theo mã biểu mẫu, tên tài liệu (VD: BM-HR-001, đơn nghỉ phép)..."
              aria-label="Tìm kiếm biểu mẫu"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-offset-0 focus:outline-[var(--brand-action)]"
            />
          </div>

          <button
            type="submit"
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-5 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Tìm kiếm</span>
          </button>

          {hasFilters ? (
            <Link
              href="/forms"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Xóa lọc</span>
            </Link>
          ) : null}
        </form>

        {categories.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Danh mục:
            </span>
            <Link
              href={buildFormsHref({
                q: search || undefined,
              })}
              className={`inline-flex min-h-[44px] items-center rounded-full border px-3.5 text-xs font-medium transition-colors ${
                !categoryId
                  ? "border-[var(--brand-action)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
              }`}
            >
              Tất cả danh mục
            </Link>
            {categories.map((cat) => {
              const active = categoryId === cat.id;
              return (
                <Link
                  key={cat.id}
                  href={buildFormsHref({
                    q: search || undefined,
                    category: cat.id,
                  })}
                  className={`inline-flex min-h-[44px] items-center rounded-full border px-3.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-[var(--brand-action)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
                  }`}
                >
                  {cat.name}
                </Link>
              );
            })}
          </div>
        ) : null}
      </section>

      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <p>
          Hiển thị{" "}
          <span className="font-semibold text-[var(--text-primary)]">
            {items.length}
          </span>{" "}
          / {pagination.total} biểu mẫu &amp; tài liệu
        </p>
        {pagination.totalPages > 1 ? (
          <p className="font-mono">
            Trang {pagination.page} / {pagination.totalPages}
          </p>
        ) : null}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Không tìm thấy biểu mẫu phù hợp"
          description={
            hasFilters
              ? "Thử thay đổi từ khóa tìm kiếm hoặc chọn danh mục khác để xem toàn bộ biểu mẫu."
              : "Hiện chưa có biểu mẫu nào được xuất bản trong hệ thống."
          }
          actionLabel={hasFilters ? "Xem tất cả biểu mẫu" : undefined}
          actionHref={hasFilters ? "/forms" : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {items.map((doc) => {
            const latest = doc.latestVersion;
            const isExpired =
              doc.status === "EXPIRED" || Boolean(latest?.isExpired);
            const versionDisplay = latest?.versionLabel
              ? latest.versionLabel.startsWith("v")
                ? latest.versionLabel
                : `v${latest.versionLabel}`
              : "v1.0";

            return (
              <Link
                key={doc.id}
                href={`/forms/${doc.id}`}
                className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs transition-colors hover:border-[var(--brand-action)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                      <FileCode2
                        className="h-3.5 w-3.5 text-[var(--brand-primary)]"
                        aria-hidden="true"
                      />
                      {doc.documentCode}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {doc.isSensitive ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            color: "var(--status-warning-fg)",
                            backgroundColor: "var(--status-warning-bg)",
                            borderColor: "var(--status-warning-border)",
                          }}
                        >
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <span>Giới hạn</span>
                        </span>
                      ) : null}

                      {isExpired ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                          style={{
                            color: "var(--status-urgent-fg)",
                            backgroundColor: "var(--status-urgent-bg)",
                            borderColor: "var(--status-urgent-border)",
                          }}
                        >
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          <span>Hết hiệu lực</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{versionDisplay}</span>
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                          style={{
                            color: "var(--status-effective-fg)",
                            backgroundColor: "var(--status-effective-bg)",
                            borderColor: "var(--status-effective-border)",
                          }}
                        >
                          <span>HIỆN HÀNH</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{versionDisplay}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-action)]">
                      {doc.title}
                    </h2>
                    {doc.description ? (
                      <p className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">
                        {doc.description}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[var(--bg-surface-subtle)] px-2 py-0.5 font-medium text-[var(--text-secondary)]">
                      {doc.categoryName ?? "Biểu mẫu"}
                    </span>
                    {latest ? (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatFileSize(latest.fileSize)}
                      </span>
                    ) : null}
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatLedgerDate(latest?.effectiveFrom ?? doc.updatedAt)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {pagination.totalPages > 1 ? (
        <nav
          aria-label="Phân trang trung tâm biểu mẫu"
          className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
        >
          {pagination.page > 1 ? (
            <Link
              href={buildFormsHref({
                q: search || undefined,
                category: categoryId,
                page: pagination.page - 1,
              })}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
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
            {pagination.page} / {pagination.totalPages}
          </span>

          {pagination.page < pagination.totalPages ? (
            <Link
              href={buildFormsHref({
                q: search || undefined,
                category: categoryId,
                page: pagination.page + 1,
              })}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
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
  );
}
