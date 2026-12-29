import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, MessageSquare } from "lucide-react";
import { EmptyState } from "@/components/ui/state-views";
import { listMyFeedbackTickets } from "@/modules/feedback/feedback.service";
import { getCurrentSession } from "@/server/auth/session";
import { FeedbackForm } from "./_components/feedback-form";

const STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  OPEN: {
    label: "Mới tiếp nhận",
    className:
      "border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info-fg)]",
  },
  IN_PROGRESS: {
    label: "Đang xử lý",
    className:
      "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]",
  },
  WAITING_FOR_EMPLOYEE: {
    label: "Chờ phản hồi",
    className:
      "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]",
  },
  RESOLVED: {
    label: "Đã giải quyết",
    className:
      "border-[var(--status-effective-border)] bg-[var(--status-effective-bg)] text-[var(--status-effective-fg)]",
  },
  CLOSED: {
    label: "Đã đóng",
    className:
      "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]",
  },
};

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

export default async function FeedbackPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const { items, total } = await listMyFeedbackTickets(session.userId, {
    page: 1,
    pageSize: 30,
  });

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
          Phản ánh &amp; Góp ý
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Gửi câu hỏi, kiến nghị hoặc theo dõi tiến độ xử lý các phiếu phản ánh
          của bạn.
        </p>
      </header>

      <FeedbackForm />

      <section aria-label="Danh sách phiếu phản ánh của tôi" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Phiếu phản ánh của tôi ({total})
          </h2>
        </div>

        {items.length === 0 ? (
          <EmptyState
            title="Bạn chưa có phiếu phản ánh nào"
            description="Sử dụng biểu mẫu phía trên để gửi câu hỏi hoặc phản ánh tới bộ phận phụ trách."
          />
        ) : (
          <ul className="space-y-3">
            {items.map((ticket) => {
              const statusMeta = STATUS_META[ticket.status] ?? {
                label: ticket.status,
                className:
                  "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]",
              };

              return (
                <li key={ticket.id}>
                  <Link
                    href={`/feedback/${ticket.id}`}
                    className="flex min-h-[64px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[var(--brand-primary)]">
                          {ticket.ticketCode}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          {ticket.category}
                        </span>
                      </div>
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {ticket.subject}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                        <span>{formatDate(ticket.createdAt)}</span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{ticket._count.replies} phản hồi</span>
                        </span>
                      </div>
                    </div>
                    <ChevronRight
                      className="h-5 w-5 shrink-0 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
