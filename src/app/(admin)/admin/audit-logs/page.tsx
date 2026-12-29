import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  Lock,
  ScrollText,
} from "lucide-react";
import { AccessDeniedState, EmptyState } from "@/components/ui/state-views";
import { listAuditLogs } from "@/modules/audit/audit.service";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";

interface AuditLogsPageProps {
  searchParams: Promise<{
    action?: string;
    entityType?: string;
    page?: string;
  }>;
}

function buildAuditHref(params: {
  action?: string;
  entityType?: string;
  page?: number;
}): string {
  const qs = new URLSearchParams();
  if (params.action) qs.set("action", params.action);
  if (params.entityType) qs.set("entityType", params.entityType);
  if (params.page && params.page > 1) qs.set("page", String(params.page));
  const query = qs.toString();
  return query ? `/admin/audit-logs?${query}` : "/admin/audit-logs";
}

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

export default async function AdminAuditLogsPage({
  searchParams,
}: AuditLogsPageProps) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  const resolved = await searchParams;
  const action = resolved.action?.trim() || undefined;
  const entityType = resolved.entityType?.trim() || undefined;
  const page = Math.max(1, Number.parseInt(resolved.page ?? "1", 10) || 1);

  let result;
  try {
    result = await listAuditLogs(
      {
        action,
        entityType,
        page,
        pageSize: 20,
      },
      actor,
    );
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <AccessDeniedState
          message="Bạn không có quyền xem nhật ký hệ thống."
          backHref="/admin/dashboard"
        />
      );
    }
    throw err;
  }

  const { items, total, totalPages } = result;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ScrollText
              className="h-5 w-5 text-[var(--brand-primary)]"
              aria-hidden="true"
            />
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">
              Nhật ký hệ thống (Audit Log)
            </h1>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            Sổ ghi nhận bất biến mọi thao tác quan trọng trong hệ thống. Dữ liệu
            chỉ đọc, không hỗ trợ chỉnh sửa hoặc xóa.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
          <Lock className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
          <span>Chế độ chỉ đọc (Append-only)</span>
        </span>
      </header>

      <form
        action="/admin/audit-logs"
        method="get"
        className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-3"
      >
        <div className="space-y-1">
          <label
            htmlFor="audit-action"
            className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
          >
            Hành động (Action)
          </label>
          <input
            id="audit-action"
            type="text"
            name="action"
            defaultValue={action ?? ""}
            placeholder="VD: content.published, feedback.created"
            className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="audit-entity-type"
            className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
          >
            Loại đối tượng (Entity Type)
          </label>
          <input
            id="audit-entity-type"
            type="text"
            name="entityType"
            defaultValue={entityType ?? ""}
            placeholder="VD: Content, Announcement, FeedbackTicket"
            className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-none"
          />
        </div>

        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
          >
            <Filter className="h-4 w-4" aria-hidden="true" />
            <span>Lọc nhật ký</span>
          </button>
          {action || entityType ? (
            <Link
              href="/admin/audit-logs"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
            >
              Đặt lại
            </Link>
          ) : null}
        </div>
      </form>

      <div className="text-xs text-[var(--text-muted)]">
        Hiển thị {items.length} / {total} bản ghi nhật ký
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Không tìm thấy bản ghi nhật ký"
          description="Không có bản ghi nhật ký nào khớp với bộ lọc hiện tại."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <th className="px-4 py-3">Thời gian</th>
                <th className="px-4 py-3">Người thực hiện</th>
                <th className="px-4 py-3">Hành động</th>
                <th className="px-4 py-3">Đối tượng</th>
                <th className="px-4 py-3">Request ID</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {items.map((log) => (
                <tr key={log.id} className="hover:bg-[var(--bg-surface-subtle)]">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-primary)]">
                    {log.actor
                      ? `${log.actor.displayName} (${log.actor.employeeCode})`
                      : "Hệ thống"}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--text-primary)]">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
                    {log.entityType}
                    {log.entityId ? ` #${log.entityId}` : ""}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--text-muted)]">
                    {log.requestId ?? "—"}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--text-muted)]">
                    {log.ipAddress ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 ? (
        <nav
          aria-label="Phân trang nhật ký hệ thống"
          className="flex items-center justify-between gap-2 pt-2"
        >
          <Link
            href={buildAuditHref({
              action,
              entityType,
              page: Math.max(1, page - 1),
            })}
            aria-disabled={page <= 1}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium ${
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
            href={buildAuditHref({
              action,
              entityType,
              page: Math.min(totalPages, page + 1),
            })}
            aria-disabled={page >= totalPages}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium ${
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
