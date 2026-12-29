import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  FileText,
  Pin,
  ShieldAlert,
} from "lucide-react";
import { getCurrentSession } from "@/server/auth/session";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import {
  AnnouncementNotFoundError,
  getEmployeeAnnouncementBySlug,
} from "@/modules/announcements/announcement.service";
import { recordAnnouncementView } from "@/modules/acknowledgements/acknowledgement.service";
import {
  DocumentLedgerStrip,
  SafeStructuredContentRenderer,
} from "@/components/ledger/document-ledger";
import { StickyAckBar } from "@/components/ledger/sticky-ack-bar";
import { InlineDocumentPreview } from "@/components/ledger/inline-document-preview";
import { AccessDeniedState, EmptyState } from "@/components/ui/state-views";

export const metadata = {
  title: "Chi tiết thông báo | Cổng thông tin nhân viên",
};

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

export default async function EmployeeAnnouncementDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const { slug } = await params;

  let detail;
  try {
    detail = await getEmployeeAnnouncementBySlug(session.userId, slug);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <AccessDeniedState
          message={err.message}
          backHref="/announcements"
        />
      );
    }
    if (err instanceof AnnouncementNotFoundError) {
      return (
        <EmptyState
          title="Không tìm thấy thông báo"
          description={err.message}
          actionLabel="Quay lại trung tâm thông báo"
          actionHref="/announcements"
        />
      );
    }
    throw err;
  }

  let interaction = null;
  try {
    interaction = await recordAnnouncementView(detail.slug, session.userId);
  } catch {
    // Non-blocking if user is not in recipient snapshot
  }

  const pStyle = getPriorityPresentation(detail.priority);
  const isUrgent = detail.priority === "URGENT";
  const isImportant = detail.priority === "IMPORTANT";

  return (
    <article className={`space-y-5 ${detail.requiresAck ? "pb-24" : ""}`}>
      <div>
        <Link
          href="/announcements"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại danh sách thông báo</span>
        </Link>
      </div>

      <header className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold"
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

          {detail.isPinned ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 font-medium text-[var(--brand-primary)]">
              <Pin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thông báo ghim</span>
            </span>
          ) : null}

          {detail.requiresAck ? (
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold"
              style={{
                color: "var(--status-warning-fg)",
                backgroundColor: "var(--status-warning-bg)",
                borderColor: "var(--status-warning-border)",
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Yêu cầu xác nhận đã đọc</span>
            </span>
          ) : null}
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          {detail.version?.title ?? detail.announcementCode}
        </h1>

        {detail.version?.summary ? (
          <p className="text-sm leading-6 text-[var(--text-secondary)] sm:text-base">
            {detail.version.summary}
          </p>
        ) : null}
      </header>

      <DocumentLedgerStrip
        contentCode={detail.announcementCode}
        status={detail.status}
        versionLabel={String(detail.currentVersionNumber)}
        effectiveFrom={detail.displayFrom}
        effectiveUntil={detail.displayUntil}
        ownerDepartmentName={detail.ownerDepartment?.name ?? null}
        updatedAt={detail.publishedAt ?? detail.version?.createdAt ?? null}
      />

      <section
        aria-label="Nội dung thông báo"
        className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs sm:p-7 ${
          isUrgent ? "border-l-4 border-l-[var(--status-urgent-fg)]" : ""
        }`}
      >
        <div className="max-w-[68ch]">
          <SafeStructuredContentRenderer bodyJson={detail.version?.bodyJson} />
        </div>
      </section>

      {detail.linkedDocument?.version ? (
        <section aria-label="Công văn / Tệp đính kèm" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[var(--text-primary)]">
              Công văn &amp; Tệp đính kèm ({detail.linkedDocument.documentCode})
            </h2>
            <Link
              href={`/forms/${detail.linkedDocument.id}`}
              className="text-xs font-semibold text-[var(--brand-action)] hover:underline"
            >
              Xem chi tiết &amp; Tải xuống
            </Link>
          </div>
          <InlineDocumentPreview
            documentId={detail.linkedDocument.id}
            versionId={detail.linkedDocument.version.id}
            fileName={detail.linkedDocument.version.originalFileName}
            mimeType={detail.linkedDocument.version.mimeType}
          />
        </section>
      ) : null}

      <section
        aria-label="Tài liệu và biểu mẫu liên quan"
        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs"
      >
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Chính sách &amp; Biểu mẫu liên quan
        </h2>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Tra cứu thêm các quy định hiện hành và biểu mẫu tải xuống áp dụng tại nhà máy.
        </p>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            href="/knowledge"
            className="flex min-h-[44px] items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/50 px-4 py-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-subtle)]"
          >
            <span className="inline-flex items-center gap-2.5">
              <BookOpen
                className="h-4 w-4 shrink-0 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <span>Thư viện chính sách ISO</span>
            </span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </Link>

          <Link
            href="/forms"
            className="flex min-h-[44px] items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/50 px-4 py-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-subtle)]"
          >
            <span className="inline-flex items-center gap-2.5">
              <FileText
                className="h-4 w-4 shrink-0 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <span>Kho biểu mẫu &amp; tài liệu</span>
            </span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </Link>
        </div>
      </section>

      {detail.requiresAck ? (
        <StickyAckBar
          slug={detail.slug}
          initialViewedAt={interaction?.viewedAt ? interaction.viewedAt.toISOString() : null}
          initialAcknowledgedAt={
            interaction?.acknowledgedAt
              ? interaction.acknowledgedAt.toISOString()
              : null
          }
        />
      ) : null}
    </article>
  );
}
