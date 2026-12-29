import Link from "next/link";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  HelpCircle,
  Search,
} from "lucide-react";
import { EmptyState } from "@/components/ui/state-views";
import { listFaqs } from "@/modules/faq/faq.service";

interface FaqPageProps {
  searchParams: Promise<{
    category?: string;
    search?: string;
    page?: string;
  }>;
}

function buildFaqHref(params: {
  category?: string;
  search?: string;
  page?: number;
}): string {
  const qs = new URLSearchParams();
  if (params.category) qs.set("category", params.category);
  if (params.search) qs.set("search", params.search);
  if (params.page && params.page > 1) qs.set("page", String(params.page));
  const query = qs.toString();
  return query ? `/faq?${query}` : "/faq";
}

export default async function FaqPage({ searchParams }: FaqPageProps) {
  const resolved = await searchParams;
  const categorySlug = resolved.category?.trim() || undefined;
  const search = resolved.search?.trim() || undefined;
  const page = Math.max(1, Number.parseInt(resolved.page ?? "1", 10) || 1);

  const { categories, items, total, totalPages } = await listFaqs({
    categorySlug,
    search,
    page,
    pageSize: 20,
  });

  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
              Câu hỏi thường gặp (FAQ)
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Tra cứu nhanh các thắc mắc phổ biến và liên kết trực tiếp tới chính
              sách, biểu mẫu chính thức.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/knowledge"
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
            >
              <BookOpen className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <span>Chính sách</span>
            </Link>
            <Link
              href="/forms"
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
            >
              <FileText className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              <span>Biểu mẫu</span>
            </Link>
          </div>
        </div>

        <form
          action="/faq"
          method="get"
          className="flex flex-col gap-2 sm:flex-row"
        >
          {categorySlug ? (
            <input type="hidden" name="category" value={categorySlug} />
          ) : null}
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              name="search"
              defaultValue={search ?? ""}
              placeholder="Tìm câu hỏi về lương, phép năm, bảo hộ, ca làm việc..."
              aria-label="Tìm kiếm câu hỏi thường gặp"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Tìm kiếm</span>
          </button>
        </form>

        {categories.length > 0 ? (
          <nav
            aria-label="Danh mục câu hỏi thường gặp"
            className="flex flex-wrap gap-2"
          >
            <Link
              href={buildFaqHref({ search })}
              className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)] ${
                !categorySlug
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              Tất cả
            </Link>
            {categories.map((cat) => {
              const active = categorySlug === cat.slug;
              return (
                <Link
                  key={cat.id}
                  href={buildFaqHref({ category: cat.slug, search })}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)] ${
                    active
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {cat.name}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </header>

      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span>Hiển thị {items.length} / {total} câu hỏi</span>
        {search || categorySlug ? (
          <Link
            href="/faq"
            className="font-medium text-[var(--brand-action)] hover:underline"
          >
            Xóa bộ lọc
          </Link>
        ) : null}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Chưa tìm thấy câu hỏi phù hợp"
          description="Không có câu hỏi thường gặp nào khớp với tiêu chí hiện tại. Bạn có thể gửi phản ánh hoặc câu hỏi trực tiếp tới bộ phận phụ trách."
          actionLabel="Gửi phản ánh / thắc mắc"
          actionHref="/feedback"
        />
      ) : (
        <section aria-label="Danh sách câu hỏi thường gặp" className="space-y-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--status-info-bg)] text-[var(--status-info-fg)]">
                  <HelpCircle className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                      {item.category.name}
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    {item.question}
                  </h2>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
                    {item.answerText}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-2 text-xs font-medium">
                    <Link
                      href="/knowledge"
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-[var(--brand-action)] hover:underline"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Xem chính sách chính thức</span>
                    </Link>
                    <Link
                      href="/forms"
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-[var(--brand-action)] hover:underline"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tải biểu mẫu liên quan</span>
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {totalPages > 1 ? (
        <nav
          aria-label="Phân trang FAQ"
          className="flex items-center justify-between gap-2 pt-2"
        >
          <Link
            href={buildFaqHref({
              category: categorySlug,
              search,
              page: Math.max(1, page - 1),
            })}
            aria-disabled={page <= 1}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium ${
              page <= 1
                ? "pointer-events-none opacity-50"
                : "text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
            }`}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Trang trước</span>
          </Link>
          <span className="text-sm text-[var(--text-secondary)]">
            Trang {page} / {totalPages}
          </span>
          <Link
            href={buildFaqHref({
              category: categorySlug,
              search,
              page: Math.min(totalPages, page + 1),
            })}
            aria-disabled={page >= totalPages}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium ${
              page >= totalPages
                ? "pointer-events-none opacity-50"
                : "text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
            }`}
          >
            <span>Trang sau</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
