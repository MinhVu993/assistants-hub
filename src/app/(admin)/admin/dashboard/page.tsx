import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Clock,
  Megaphone,
  MessageSquare,
  ScrollText,
} from "lucide-react";
import { AccessDeniedState, EmptyState } from "@/components/ui/state-views";
import { getScopedAdminDashboard } from "@/modules/dashboard/dashboard.service";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";

function formatDateTime(value: Date): string {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(value);
}

export default async function AdminDashboardPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  let data;
  try {
    data = await getScopedAdminDashboard(actor);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <AccessDeniedState
          message={err.message}
          backHref="/home"
        />
      );
    }
    throw err;
  }

  const kpiCards = [
    {
      label: "Chính sách đang hiệu lực",
      value: data.publishedContentCount,
      href: "/admin/content",
      icon: BookOpen,
      tone: "text-[var(--status-effective-fg)] bg-[var(--status-effective-bg)]",
    },
    {
      label: "Chờ phê duyệt",
      value: data.pendingReviewCount,
      href: "/admin/content",
      icon: Clock,
      tone: "text-[var(--status-warning-fg)] bg-[var(--status-warning-bg)]",
    },
    {
      label: "Sắp hết hiệu lực (30 ngày)",
      value: data.expiringSoonCount,
      href: "/admin/content",
      icon: AlertTriangle,
      tone: "text-[var(--status-urgent-fg)] bg-[var(--status-urgent-bg)]",
    },
    {
      label: "Thông báo đang phát hành",
      value: data.activeAnnouncementsCount,
      href: "/admin/announcements",
      icon: Megaphone,
      tone: "text-[var(--status-info-fg)] bg-[var(--status-info-bg)]",
    },
    {
      label: "Phản ánh đang xử lý",
      value: data.openFeedbackCount,
      href: "/feedback",
      icon: MessageSquare,
      tone: "text-[var(--brand-primary)] bg-[var(--bg-surface-subtle)]",
    },
  ] as const;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">
          Tổng quan quản trị
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Theo dõi chỉ số vận hành chính sách, thông báo, phản ánh và nhật ký
          hệ thống theo phạm vi được cấp quyền.
        </p>
      </header>

      <section
        aria-label="Chỉ số tổng quan"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5"
      >
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {card.label}
                </span>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.tone}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {card.value}
              </p>
            </Link>
          );
        })}
      </section>

      <section
        aria-label="Hoạt động nhật ký gần đây"
        className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ScrollText
              className="h-5 w-5 text-[var(--brand-primary)]"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Hoạt động hệ thống gần đây
            </h2>
          </div>
          <Link
            href="/admin/audit-logs"
            className="inline-flex min-h-[36px] items-center gap-1 text-sm font-medium text-[var(--brand-action)] hover:underline"
          >
            <span>Xem toàn bộ nhật ký</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {data.recentAuditLogs.length === 0 ? (
          <EmptyState
            title="Chưa có dữ liệu nhật ký gần đây"
            description="Không có bản ghi nhật ký mới hoặc tài khoản của bạn không có quyền xem nhật ký hệ thống."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="py-2.5 pr-4">Thời gian</th>
                  <th className="py-2.5 pr-4">Người thực hiện</th>
                  <th className="py-2.5 pr-4">Hành động</th>
                  <th className="py-2.5">Đối tượng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.recentAuditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[var(--bg-surface-subtle)]">
                    <td className="whitespace-nowrap py-2.5 pr-4 font-mono text-xs text-[var(--text-secondary)]">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="py-2.5 pr-4 text-[var(--text-primary)]">
                      {log.actor
                        ? `${log.actor.displayName} (${log.actor.employeeCode})`
                        : "Hệ thống"}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--text-primary)]">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 font-mono text-xs text-[var(--text-secondary)]">
                      {log.entityType}
                      {log.entityId ? ` #${log.entityId}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
