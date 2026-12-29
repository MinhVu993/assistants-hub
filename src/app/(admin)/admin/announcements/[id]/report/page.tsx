import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  ExternalLink,
  Users,
} from "lucide-react";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import {
  evaluateAccess,
  ForbiddenError,
} from "@/server/authorization/policy-engine";
import {
  AcknowledgementNotFoundError,
  getAnnouncementReadAckReport,
} from "@/modules/acknowledgements/acknowledgement.service";
import { formatLedgerDate } from "@/components/ledger/document-ledger";
import { AccessDeniedState, EmptyState } from "@/components/ui/state-views";

export const metadata = {
  title: "Báo cáo đọc & xác nhận thông báo | Quản trị",
};

function formatPercent(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

export default async function AdminAnnouncementReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  const canViewReport = evaluateAccess(actor, PERMISSIONS.REPORT_VIEW).allowed;
  if (!canViewReport) {
    return (
      <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12">
        <div className="mx-auto max-w-xl">
          <AccessDeniedState
            message="Tài khoản của bạn không được cấp quyền xem báo cáo đọc và xác nhận thông báo."
            backHref="/admin/announcements"
          />
        </div>
      </main>
    );
  }

  const canExport = evaluateAccess(actor, PERMISSIONS.REPORT_EXPORT).allowed;
  const { id } = await params;

  let report;
  try {
    report = await getAnnouncementReadAckReport(id, actor);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12">
          <div className="mx-auto max-w-xl">
            <AccessDeniedState
              message={err.message}
              backHref="/admin/announcements"
            />
          </div>
        </main>
      );
    }
    if (err instanceof AcknowledgementNotFoundError) {
      return (
        <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12">
          <div className="mx-auto max-w-xl">
            <EmptyState
              title="Không tìm thấy thông báo"
              description={err.message}
              actionLabel="Quay lại quản lý thông báo"
              actionHref="/admin/announcements"
            />
          </div>
        </main>
      );
    }
    throw err;
  }

  const { announcement, summary } = report;

  return (
    <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
              <Link
                href="/admin/announcements"
                className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Quản lý thông báo</span>
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-mono font-semibold text-[var(--brand-primary)]">
                {announcement.announcementCode}
              </span>
            </div>

            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              <BarChart3
                className="h-6 w-6 text-[var(--brand-primary)]"
                aria-hidden="true"
              />
              <span>Báo cáo đọc &amp; xác nhận</span>
            </h1>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
              <span>
                Phiên bản:{" "}
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  v{announcement.currentVersionNumber}
                </span>
              </span>
              {announcement.publishedAt ? (
                <span>
                  Xuất bản:{" "}
                  <span className="font-mono font-semibold text-[var(--text-primary)]">
                    {formatLedgerDate(announcement.publishedAt)}
                  </span>
                </span>
              ) : null}
              <Link
                href={`/announcements/${announcement.slug}`}
                className="inline-flex items-center gap-1 font-medium text-[var(--brand-action)] hover:underline"
              >
                <span>Xem thông báo</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {canExport ? (
            <a
              href={`/api/v1/admin/announcements/${encodeURIComponent(announcement.id)}/report?format=csv`}
              download
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Xuất CSV</span>
            </a>
          ) : null}
        </header>

        <section
          aria-label="Chỉ số tổng quan đọc và xác nhận"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
              <span>Tổng người nhận</span>
              <Users className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--text-primary)]">
              {summary.totalRecipients}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Theo danh sách chốt khi xuất bản
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
              <span>Đã xem</span>
              <Eye className="h-4 w-4 text-[var(--status-info-fg)]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--text-primary)]">
              {summary.viewedCount}
            </p>
            <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-[var(--status-info-fg)]">
              {formatPercent(summary.viewedRate)} tổng người nhận
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
              <span>Đã xác nhận</span>
              <CheckCircle2
                className="h-4 w-4 text-[var(--status-effective-fg)]"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--status-effective-fg)]">
              {summary.acknowledgedCount}
            </p>
            <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-[var(--status-effective-fg)]">
              {formatPercent(summary.acknowledgedRate)} tổng người nhận
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
              <span>Chưa xác nhận</span>
              <Clock
                className="h-4 w-4 text-[var(--status-warning-fg)]"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[var(--status-warning-fg)]">
              {summary.unacknowledgedCount}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Chưa xem: {summary.unviewedCount}
            </p>
          </div>
        </section>

        <section
          aria-label="Phân bổ theo đơn vị tổ chức"
          className="space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Phân bổ theo Nhà máy &amp; Phòng ban (Org Snapshot)
            </h2>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              {summary.breakdownByOrg.length} đơn vị
            </span>
          </div>

          {summary.breakdownByOrg.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu người nhận"
              description="Thông báo này chưa có danh sách người nhận được chốt."
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      <th className="px-4 py-3">Mã nhà máy</th>
                      <th className="px-4 py-3">Mã phòng ban</th>
                      <th className="px-4 py-3 text-right">Tổng người nhận</th>
                      <th className="px-4 py-3 text-right">Đã xem</th>
                      <th className="px-4 py-3 text-right">Đã xác nhận</th>
                      <th className="px-4 py-3 text-right">Tỷ lệ xác nhận</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {summary.breakdownByOrg.map((row) => {
                      const ackRate = row.total > 0 ? row.acknowledged / row.total : 0;
                      const rowKey = `${row.factoryCode ?? "none"}::${row.departmentCode ?? "none"}`;

                      return (
                        <tr
                          key={rowKey}
                          className="transition-colors hover:bg-[var(--bg-surface-subtle)]/40"
                        >
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-[var(--text-primary)]">
                            {row.factoryCode ?? "—"}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
                            {row.departmentCode ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                            {row.total}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                            {row.viewed}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-[var(--status-effective-fg)]">
                            {row.acknowledged}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                            {formatPercent(ackRate)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
