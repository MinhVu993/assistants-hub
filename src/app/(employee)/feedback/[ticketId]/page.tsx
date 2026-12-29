import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Clock, MessageSquare, User } from "lucide-react";
import { AccessDeniedState } from "@/components/ui/state-views";
import {
  FeedbackNotFoundError,
  getFeedbackTicketById,
} from "@/modules/feedback/feedback.service";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { ForbiddenError } from "@/server/authorization/policy-engine";
import { ReplyForm } from "./_components/reply-form";

interface FeedbackDetailPageProps {
  params: Promise<{ ticketId: string }>;
}

const STATUS_META: Record<string, { label: string; className: string }> = {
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

export default async function FeedbackDetailPage({
  params,
}: FeedbackDetailPageProps) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  const { ticketId } = await params;

  let ticket;
  try {
    ticket = await getFeedbackTicketById(ticketId, session.userId, actor);
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <AccessDeniedState
          message="Bạn không có quyền xem phiếu phản ánh này."
          backHref="/feedback"
        />
      );
    }
    if (err instanceof FeedbackNotFoundError) {
      notFound();
    }
    throw err;
  }

  const statusMeta = STATUS_META[ticket.status] ?? {
    label: ticket.status,
    className:
      "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]",
  };

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/feedback"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[var(--brand-action)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại danh sách phản ánh</span>
        </Link>
      </div>

      <article className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold text-[var(--brand-primary)]">
            {ticket.ticketCode}
          </span>
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusMeta.className}`}
          >
            {statusMeta.label}
          </span>
          <span className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
            {ticket.category}
          </span>
        </div>

        <h1 className="text-lg font-bold text-[var(--text-primary)] sm:text-xl">
          {ticket.subject}
        </h1>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {ticket.createdBy.displayName} ({ticket.createdBy.employeeCode})
            </span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{formatDate(ticket.createdAt)}</span>
          </span>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-4">
          <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text-primary)]">
            {ticket.body}
          </p>
        </div>
      </article>

      <section aria-label="Trao đổi phản hồi" className="space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquare
            className="h-4 w-4 text-[var(--brand-primary)]"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Phản hồi ({ticket.replies.length})
          </h2>
        </div>

        {ticket.replies.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm text-[var(--text-secondary)]">
            Chưa có phản hồi nào cho phiếu này.
          </div>
        ) : (
          <ul className="space-y-3">
            {ticket.replies.map((reply) => {
              const isOwn = reply.author.id === session.userId;
              return (
                <li
                  key={reply.id}
                  className={`rounded-xl border p-4 ${
                    isOwn
                      ? "border-[var(--status-info-border)] bg-[var(--status-info-bg)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {reply.author.displayName}{" "}
                      <span className="font-normal text-[var(--text-muted)]">
                        ({reply.author.employeeCode})
                      </span>
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {formatDate(reply.createdAt)}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--text-primary)]">
                    {reply.body}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {ticket.status !== "CLOSED" ? <ReplyForm ticketId={ticket.id} /> : null}
    </div>
  );
}
