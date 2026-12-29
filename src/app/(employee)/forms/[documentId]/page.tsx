import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  FileText,
  History,
  Lock,
} from "lucide-react";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { prisma } from "@/server/db/prisma";
import {
  DocumentNotFoundError,
  getDocumentDetail,
} from "@/modules/documents/document.service";
import {
  DocumentLedgerStrip,
  VersionStatusBanner,
  formatLedgerDate,
  getContentStatusPresentation,
} from "@/components/ledger/document-ledger";
import { InlineDocumentPreview } from "@/components/ledger/inline-document-preview";
import { AccessDeniedState, EmptyState } from "@/components/ui/state-views";
import { DownloadDocumentButton } from "./_components/download-document-button";

export const metadata = {
  title: "Chi tiết biểu mẫu | Cổng thông tin nhân viên",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function EmployeeFormDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ documentId: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  const { documentId } = await params;
  const sp = await searchParams;
  const parsedVersion = sp.v ? Number.parseInt(sp.v, 10) : undefined;
  const requestedVersionNumber =
    parsedVersion !== undefined && !Number.isNaN(parsedVersion) && parsedVersion > 0
      ? parsedVersion
      : undefined;

  let detail;
  try {
    detail = await getDocumentDetail(documentId, actor);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return <AccessDeniedState message={err.message} backHref="/forms" />;
    }
    if (err instanceof DocumentNotFoundError) {
      return (
        <EmptyState
          title="Không tìm thấy biểu mẫu"
          description={err.message}
          actionLabel="Quay lại trung tâm biểu mẫu"
          actionHref="/forms"
        />
      );
    }
    throw err;
  }

  const currentVersion =
    detail.versions.find((v) => v.id === detail.currentPublishedVersionId) ??
    detail.latestVersion;

  const activeVersion = requestedVersionNumber
    ? detail.versions.find((v) => v.versionNumber === requestedVersionNumber) ??
      currentVersion
    : currentVersion;

  const linkedContent = detail.linkedContentId
    ? await prisma.content.findUnique({
        where: { id: detail.linkedContentId },
        select: {
          slug: true,
          contentCode: true,
          versions: {
            orderBy: { versionNumber: "desc" },
            take: 1,
            select: { title: true },
          },
        },
      })
    : null;

  const isViewingOldVersion = Boolean(
    activeVersion && currentVersion && activeVersion.id !== currentVersion.id,
  );
  const isExpired =
    detail.status === "EXPIRED" || Boolean(activeVersion?.isExpired);
  const bannerStatus = isExpired
    ? "EXPIRED"
    : isViewingOldVersion
      ? "SUPERSEDED"
      : activeVersion?.status ?? detail.status;

  return (
    <article className="space-y-5">
      <div>
        <Link
          href="/forms"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại trung tâm biểu mẫu</span>
        </Link>
      </div>

      {activeVersion ? (
        <VersionStatusBanner
          status={bannerStatus}
          versionLabel={activeVersion.versionLabel}
          activeVersionLabel={currentVersion?.versionLabel}
          activeHref={isViewingOldVersion ? `/forms/${detail.id}` : undefined}
        />
      ) : null}

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded bg-[var(--bg-surface-subtle)] px-2.5 py-1 font-semibold text-[var(--brand-primary)]">
            {detail.categoryName ?? "Biểu mẫu ISO"}
          </span>
          {detail.isSensitive ? (
            <span
              className="inline-flex items-center gap-1 rounded border px-2.5 py-1 font-semibold"
              style={{
                color: "var(--status-warning-fg)",
                backgroundColor: "var(--status-warning-bg)",
                borderColor: "var(--status-warning-border)",
              }}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tài liệu giới hạn quyền tải</span>
            </span>
          ) : null}
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          {detail.title}
        </h1>

        {detail.description ? (
          <p className="text-sm leading-6 text-[var(--text-secondary)]">
            {detail.description}
          </p>
        ) : null}
      </header>

      <DocumentLedgerStrip
        contentCode={detail.documentCode}
        status={bannerStatus}
        versionLabel={activeVersion?.versionLabel ?? "1.0"}
        effectiveFrom={activeVersion?.effectiveFrom ?? detail.createdAt}
        effectiveUntil={activeVersion?.effectiveUntil ?? null}
        ownerDepartmentName={detail.ownerDepartmentName}
        updatedAt={activeVersion?.uploadedAt ?? detail.updatedAt}
        versionCount={detail.versions.length}
        versionHistoryHref={
          detail.versions.length > 0 ? "#version-history" : undefined
        }
      />

      {activeVersion ? (
        <section
          aria-label="Thông tin tệp và tải xuống"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface-subtle)] text-[var(--brand-primary)]">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="break-all text-sm font-semibold text-[var(--text-primary)]">
                  {activeVersion.originalFileName}
                </h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-[var(--text-muted)]">
                  <span>{formatFileSize(activeVersion.fileSize)}</span>
                  <span>·</span>
                  <span>{activeVersion.mimeType}</span>
                </p>
                {activeVersion.changeSummary ? (
                  <p className="mt-2 text-xs text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Ghi chú phiên bản:
                    </span>{" "}
                    {activeVersion.changeSummary}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="shrink-0">
              <DownloadDocumentButton
                documentId={detail.id}
                versionId={activeVersion.id}
                fileName={activeVersion.originalFileName}
                isExpired={isExpired}
              />
            </div>
          </div>
        </section>
      ) : (
        <EmptyState
          title="Chưa có tệp đính kèm"
          description="Biểu mẫu này chưa có phiên bản tệp nào sẵn sàng để tải xuống."
        />
      )}

      {activeVersion ? (
        <InlineDocumentPreview
          documentId={detail.id}
          versionId={activeVersion.id}
          fileName={activeVersion.originalFileName}
          mimeType={activeVersion.mimeType}
        />
      ) : null}

      {linkedContent ? (
        <section
          aria-label="Chính sách hoặc hướng dẫn liên quan"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--status-info-bg)] text-[var(--status-info-fg)]">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Chính sách &amp; hướng dẫn áp dụng
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                  <span className="mr-1.5 font-mono text-xs text-[var(--brand-primary)]">
                    {linkedContent.contentCode}
                  </span>
                  {linkedContent.versions[0]?.title ?? linkedContent.slug}
                </p>
              </div>
            </div>

            <Link
              href={`/knowledge/${linkedContent.slug}`}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--brand-action)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
            >
              <span>Xem văn bản liên quan</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      ) : null}

      {detail.versions.length > 0 ? (
        <section
          id="version-history"
          aria-label="Lịch sử phiên bản biểu mẫu"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs"
        >
          <div className="mb-3 flex items-center gap-2">
            <History
              className="h-4 w-4 text-[var(--brand-primary)]"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Lịch sử phiên bản ({detail.versions.length})
            </h2>
          </div>

          <ul className="divide-y divide-[var(--border-subtle)]">
            {detail.versions.map((ver) => {
              const isSelected = activeVersion?.id === ver.id;
              const isCurrent = currentVersion?.id === ver.id;
              const verStatus = ver.isExpired ? "EXPIRED" : ver.status;
              const statusStyle = getContentStatusPresentation(verStatus);
              const formattedLabel = ver.versionLabel.startsWith("v")
                ? ver.versionLabel
                : `v${ver.versionLabel}`;

              return (
                <li
                  key={ver.id}
                  className="flex flex-col gap-2 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                        {formattedLabel}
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
                      {isSelected ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-action)]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Đang xem</span>
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {ver.changeSummary}
                    </p>
                    <p className="font-mono text-xs text-[var(--text-muted)]">
                      Hiệu lực từ {formatLedgerDate(ver.effectiveFrom)}
                      {ver.effectiveUntil
                        ? ` đến ${formatLedgerDate(ver.effectiveUntil)}`
                        : ""}
                      {" · "}
                      {formatFileSize(ver.fileSize)}
                    </p>
                  </div>

                  {!isSelected ? (
                    <Link
                      href={
                        isCurrent
                          ? `/forms/${detail.id}`
                          : `/forms/${detail.id}?v=${ver.versionNumber}`
                      }
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
                    >
                      {isCurrent ? "Xem bản hiện hành" : "Xem phiên bản này"}
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
