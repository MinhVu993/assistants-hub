import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, History } from "lucide-react";
import { getCurrentSession } from "@/server/auth/session";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import {
  ContentNotFoundError,
  getKnowledgeDetailBySlug,
} from "@/modules/content/content.service";
import {
  DocumentLedgerStrip,
  SafeStructuredContentRenderer,
  VersionStatusBanner,
  formatLedgerDate,
  getContentStatusPresentation,
} from "@/components/ledger/document-ledger";
import { AccessDeniedState, EmptyState } from "@/components/ui/state-views";

export const metadata = {
  title: "Chi tiết tài liệu | Cổng thông tin nhân viên",
};

function getContentTypeLabel(type: string): string {
  switch (type) {
    case "POLICY":
      return "Chính sách";
    case "GUIDE":
      return "Hướng dẫn";
    case "PROCEDURE":
      return "Quy trình";
    case "FAQ":
      return "Câu hỏi thường gặp";
    default:
      return "Tài liệu";
  }
}

export default async function EmployeeKnowledgeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const { slug } = await params;
  const sp = await searchParams;
  const parsedVersion = sp.v ? Number.parseInt(sp.v, 10) : undefined;
  const requestedVersionNumber =
    parsedVersion !== undefined && !Number.isNaN(parsedVersion) && parsedVersion > 0
      ? parsedVersion
      : undefined;

  let detail;
  try {
    detail = await getKnowledgeDetailBySlug(
      session.userId,
      slug,
      requestedVersionNumber,
    );
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <AccessDeniedState
          message={err.message}
          backHref="/knowledge"
        />
      );
    }
    if (err instanceof ContentNotFoundError) {
      return (
        <EmptyState
          title="Không tìm thấy tài liệu"
          description={err.message}
          actionLabel="Quay lại thư viện"
          actionHref="/knowledge"
        />
      );
    }
    throw err;
  }

  const { activeVersion, currentVersion } = detail;

  return (
    <article className="space-y-5">
      <div>
        <Link
          href="/knowledge"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại thư viện tài liệu</span>
        </Link>
      </div>

      <VersionStatusBanner
        status={activeVersion.status}
        versionLabel={activeVersion.versionLabel}
        activeVersionLabel={currentVersion.versionLabel}
        activeHref={detail.isOutdated ? `/knowledge/${detail.slug}` : undefined}
      />

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded bg-[var(--bg-surface-subtle)] px-2.5 py-1 font-semibold text-[var(--brand-primary)]">
            {getContentTypeLabel(detail.contentType)}
          </span>
          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 font-medium text-[var(--text-secondary)]">
            {detail.category.name}
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          {activeVersion.title}
        </h1>
        <p className="text-sm leading-6 text-[var(--text-secondary)] sm:text-base">
          {activeVersion.summary}
        </p>
      </header>

      <DocumentLedgerStrip
        contentCode={detail.contentCode}
        status={activeVersion.status}
        versionLabel={activeVersion.versionLabel}
        effectiveFrom={activeVersion.effectiveFrom}
        effectiveUntil={activeVersion.effectiveUntil}
        ownerDepartmentName={detail.ownerDepartment?.name ?? null}
        updatedAt={activeVersion.publishedAt ?? activeVersion.createdAt}
        versionCount={detail.versions.length}
        versionHistoryHref="#version-history"
      />

      <section
        aria-label="Nội dung tài liệu"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs sm:p-7"
      >
        <SafeStructuredContentRenderer bodyJson={activeVersion.bodyJson} />
      </section>

      <section
        id="version-history"
        aria-label="Lịch sử phiên bản"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Lịch sử phiên bản ({detail.versions.length})
            </h2>
          </div>
        </div>

        <ul className="divide-y divide-[var(--border-subtle)]">
          {detail.versions.map((ver) => {
            const isViewing = ver.id === activeVersion.id;
            const isCurrent = ver.id === currentVersion.id;
            const statusStyle = getContentStatusPresentation(ver.status);
            const versionDisplay = ver.versionLabel.startsWith("v")
              ? ver.versionLabel
              : `v${ver.versionLabel}`;
            const href = isCurrent
              ? `/knowledge/${detail.slug}`
              : `/knowledge/${detail.slug}?v=${ver.versionNumber}`;

            return (
              <li
                key={ver.id}
                className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
                  isViewing ? "bg-[var(--status-info-bg)]/40" : ""
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                      {versionDisplay}
                    </span>
                    <span
                      className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                      style={{
                        color: statusStyle.fg,
                        backgroundColor: statusStyle.bg,
                        borderColor: statusStyle.border,
                      }}
                    >
                      {statusStyle.label}
                    </span>
                    {isViewing ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-action)]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Đang xem
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {ver.changeSummary || ver.title}
                  </p>
                  <p className="font-mono text-xs text-[var(--text-muted)]">
                    Hiệu lực từ {formatLedgerDate(ver.effectiveFrom)}
                    {ver.publishedAt
                      ? ` · Xuất bản ${formatLedgerDate(ver.publishedAt)}`
                      : ""}
                  </p>
                </div>

                {!isViewing ? (
                  <Link
                    href={href}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
                  >
                    Xem phiên bản này
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
    </article>
  );
}
