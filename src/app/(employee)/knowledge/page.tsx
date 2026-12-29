import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  Search,
  X,
} from "lucide-react";
import type { ContentType } from "@prisma/client";
import { getCurrentSession } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import { listPublishedKnowledge } from "@/modules/content/content.service";
import { EmptyState } from "@/components/ui/state-views";
import { formatLedgerDate } from "@/components/ledger/document-ledger";

export const metadata = {
  title: "Thư viện chính sách & hướng dẫn | Cổng thông tin nhân viên",
};

const CONTENT_TYPE_OPTIONS: Array<{ value: ContentType | ""; label: string }> = [
  { value: "", label: "Tất cả" },
  { value: "POLICY", label: "Chính sách" },
  { value: "GUIDE", label: "Hướng dẫn" },
  { value: "PROCEDURE", label: "Quy trình" },
  { value: "FAQ", label: "Câu hỏi thường gặp" },
];

const VALID_CONTENT_TYPES = new Set<string>([
  "POLICY",
  "GUIDE",
  "PROCEDURE",
  "FAQ",
  "PAGE",
  "OTHER",
]);

function getContentTypeLabel(type: string): string {
  switch (type) {
    case "POLICY":
      return "Chính sách";
    case "GUIDE":
      return "Hướng dẫn";
    case "PROCEDURE":
      return "Quy trình";
    case "FAQ":
      return "FAQ";
    case "PAGE":
      return "Trang thông tin";
    default:
      return "Tài liệu";
  }
}

function buildKnowledgeHref(params: {
  q?: string;
  type?: string;
  category?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.type) sp.set("type", params.type);
  if (params.category) sp.set("category", params.category);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/knowledge?${qs}` : "/knowledge";
}

export default async function EmployeeKnowledgePage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    search?: string;
    type?: string;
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
  const contentType =
    sp.type && VALID_CONTENT_TYPES.has(sp.type)
      ? (sp.type as ContentType)
      : undefined;
  const categoryId = sp.category?.trim() || undefined;
  const parsedPage = Number.parseInt(sp.page ?? "1", 10);
  const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;

  const [categories, knowledgeResult] = await Promise.all([
    prisma.contentCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, code: true, name: true, slug: true },
    }),
    listPublishedKnowledge(session.userId, {
      page,
      pageSize: 12,
      search: search || undefined,
      contentType,
      categoryId,
    }),
  ]);

  const hasFilters = Boolean(search || contentType || categoryId);
  const { items, pagination } = knowledgeResult;

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--brand-primary)]">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>Thư viện tài liệu ISO</span>
        </div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
          Chính sách, quy trình &amp; hướng dẫn
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Tra cứu các văn bản đang có hiệu lực áp dụng cho đơn vị của bạn.
        </p>
      </header>

      <section
        aria-label="Tìm kiếm và lọc tài liệu"
        className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs"
      >
        <form
          method="GET"
          action="/knowledge"
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          {contentType ? (
            <input type="hidden" name="type" value={contentType} />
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
              placeholder="Tìm theo mã tài liệu, tiêu đề, từ khóa (VD: CS-HR-012, nghỉ phép)..."
              aria-label="Tìm kiếm tài liệu"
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
              href="/knowledge"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Xóa lọc</span>
            </Link>
          ) : null}
        </form>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {CONTENT_TYPE_OPTIONS.map((opt) => {
            const active = (contentType ?? "") === opt.value;
            return (
              <Link
                key={opt.value || "all"}
                href={buildKnowledgeHref({
                  q: search || undefined,
                  type: opt.value || undefined,
                  category: categoryId,
                })}
                className={`inline-flex min-h-[44px] items-center rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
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

        {categories.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Danh mục:
            </span>
            <Link
              href={buildKnowledgeHref({
                q: search || undefined,
                type: contentType,
              })}
              className={`inline-flex min-h-[36px] items-center rounded-full border px-3 text-xs font-medium transition-colors ${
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
                  href={buildKnowledgeHref({
                    q: search || undefined,
                    type: contentType,
                    category: cat.id,
                  })}
                  className={`inline-flex min-h-[36px] items-center rounded-full border px-3 text-xs font-medium transition-colors ${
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
          / {pagination.total} tài liệu hiện hành
        </p>
        {pagination.totalPages > 1 ? (
          <p className="font-mono">
            Trang {pagination.page} / {pagination.totalPages}
          </p>
        ) : null}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Không tìm thấy tài liệu phù hợp"
          description={
            hasFilters
              ? "Thử thay đổi từ khóa tìm kiếm hoặc bỏ bớt bộ lọc để xem toàn bộ tài liệu đang áp dụng."
              : "Hiện chưa có tài liệu nào được xuất bản cho đơn vị của bạn."
          }
          actionLabel={hasFilters ? "Xem tất cả tài liệu" : undefined}
          actionHref={hasFilters ? "/knowledge" : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {items.map((doc) => {
            const versionDisplay = doc.currentVersion.versionLabel.startsWith("v")
              ? doc.currentVersion.versionLabel
              : `v${doc.currentVersion.versionLabel}`;

            return (
              <Link
                key={doc.id}
                href={`/knowledge/${doc.slug}`}
                className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs transition-colors hover:border-[var(--brand-action)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--text-primary)]">
                      <FileCode2
                        className="h-3.5 w-3.5 text-[var(--brand-primary)]"
                        aria-hidden="true"
                      />
                      {doc.contentCode}
                    </span>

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
                  </div>

                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-action)]">
                      {doc.currentVersion.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">
                      {doc.currentVersion.summary}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[var(--bg-surface-subtle)] px-2 py-0.5 font-medium text-[var(--text-secondary)]">
                      {getContentTypeLabel(doc.contentType)}
                    </span>
                    <span className="truncate">{doc.category.name}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatLedgerDate(doc.currentVersion.effectiveFrom)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {pagination.totalPages > 1 ? (
        <nav
          aria-label="Phân trang thư viện tài liệu"
          className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
        >
          {pagination.page > 1 ? (
            <Link
              href={buildKnowledgeHref({
                q: search || undefined,
                type: contentType,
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
              href={buildKnowledgeHref({
                q: search || undefined,
                type: contentType,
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
