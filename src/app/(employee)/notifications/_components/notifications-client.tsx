"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
} from "lucide-react";
import { EmptyState } from "@/components/ui/state-views";

export interface NotificationItemDTO {
  id: string;
  type: string;
  title: string;
  body: string;
  targetType: string | null;
  targetId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsClientProps {
  initialItems: NotificationItemDTO[];
  initialUnreadCount: number;
  unreadOnly: boolean;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--";
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${hours}:${minutes} · ${day}/${month}/${year}`;
}

function buildNotificationsHref(unreadOnly: boolean, page?: number): string {
  const sp = new URLSearchParams();
  if (unreadOnly) sp.set("filter", "unread");
  if (page && page > 1) sp.set("page", String(page));
  const qs = sp.toString();
  return qs ? `/notifications?${qs}` : "/notifications";
}

export function NotificationsClient({
  initialItems,
  initialUnreadCount,
  unreadOnly,
  pagination,
}: NotificationsClientProps) {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItemDTO[]>(initialItems);
  const [unreadCount, setUnreadCount] = useState<number>(initialUnreadCount);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleMarkRead(id: string) {
    if (markingId) return;
    setMarkingId(id);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/v1/notifications/${encodeURIComponent(id)}/read`, {
        method: "POST",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(
          json?.error?.message || "Không thể đánh dấu đã đọc thông báo.",
        );
        setMarkingId(null);
        return;
      }

      const readAt = json?.data?.readAt
        ? String(json.data.readAt)
        : new Date().toISOString();

      setItems((prev) =>
        unreadOnly
          ? prev.filter((item) => item.id !== id)
          : prev.map((item) => (item.id === id ? { ...item, readAt } : item)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      setMarkingId(null);
      router.refresh();
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại.");
      setMarkingId(null);
    }
  }

  async function handleMarkAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/v1/notifications/read-all", {
        method: "POST",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(
          json?.error?.message || "Không thể đánh dấu đã đọc tất cả thông báo.",
        );
        setMarkingAll(false);
        return;
      }

      const readAt = json?.data?.readAt
        ? String(json.data.readAt)
        : new Date().toISOString();

      setItems((prev) =>
        unreadOnly
          ? []
          : prev.map((item) => (item.readAt ? item : { ...item, readAt })),
      );
      setUnreadCount(0);
      setMarkingAll(false);
      router.refresh();
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại.");
      setMarkingAll(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            <Bell className="h-6 w-6 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>Hộp thư thông báo</span>
            {unreadCount > 0 ? (
              <span
                className="inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums"
                style={{
                  color: "var(--status-info-fg)",
                  backgroundColor: "var(--status-info-bg)",
                  borderColor: "var(--status-info-border)",
                }}
              >
                {unreadCount} chưa đọc
              </span>
            ) : null}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Theo dõi các cập nhật mới nhất về thông báo nội bộ và yêu cầu xác nhận.
          </p>
        </div>

        <button
          type="button"
          onClick={handleMarkAllRead}
          disabled={markingAll || unreadCount === 0}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {markingAll ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <CheckCheck className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
          )}
          <span>Đánh dấu tất cả đã đọc</span>
        </button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={buildNotificationsHref(false)}
          className={`inline-flex min-h-[40px] items-center rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
            !unreadOnly
              ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
          }`}
        >
          Tất cả
        </Link>
        <Link
          href={buildNotificationsHref(true)}
          className={`inline-flex min-h-[40px] items-center rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
            unreadOnly
              ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
          }`}
        >
          Chưa đọc ({unreadCount})
        </Link>
      </div>

      {errorMessage ? (
        <p
          role="alert"
          className="rounded-lg border border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] px-4 py-3 text-sm font-medium text-[var(--status-urgent-fg)]"
        >
          {errorMessage}
        </p>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          title={unreadOnly ? "Không có thông báo chưa đọc" : "Hộp thư thông báo trống"}
          description={
            unreadOnly
              ? "Bạn đã đọc tất cả các thông báo hiện có."
              : "Khi có thông báo nội bộ mới hoặc yêu cầu xác nhận, hệ thống sẽ hiển thị tại đây."
          }
          actionLabel={unreadOnly ? "Xem tất cả thông báo" : "Xem trung tâm thông báo"}
          actionHref={unreadOnly ? "/notifications" : "/announcements"}
        />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const isUnread = !item.readAt;
            const isMarking = markingId === item.id;

            return (
              <li
                key={item.id}
                className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs transition-colors ${
                  isUnread ? "border-l-4 border-l-[var(--brand-action)]" : ""
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {isUnread ? (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-[var(--brand-action)]"
                          aria-label="Chưa đọc"
                        />
                      ) : null}
                      <h2
                        className={`text-sm sm:text-base ${
                          isUnread
                            ? "font-bold text-[var(--text-primary)]"
                            : "font-semibold text-[var(--text-secondary)]"
                        }`}
                      >
                        {item.title}
                      </h2>
                    </div>

                    <p className="text-sm leading-6 text-[var(--text-secondary)]">
                      {item.body}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-xs text-[var(--text-muted)] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{formatDateTime(item.createdAt)}</span>
                      </span>
                      {item.readAt ? (
                        <span className="inline-flex items-center gap-1 text-[var(--status-effective-fg)]">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Đã đọc</span>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {isUnread ? (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(item.id)}
                      disabled={isMarking}
                      className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)] disabled:opacity-60"
                    >
                      {isMarking ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Đánh dấu đã đọc</span>
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {pagination.totalPages > 1 ? (
        <nav
          aria-label="Phân trang hộp thư thông báo"
          className="flex items-center justify-between pt-2"
        >
          {pagination.page > 1 ? (
            <Link
              href={buildNotificationsHref(unreadOnly, pagination.page - 1)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Trang trước</span>
            </Link>
          ) : (
            <span />
          )}

          <span className="font-mono text-xs text-[var(--text-secondary)]">
            Trang {pagination.page} / {pagination.totalPages}
          </span>

          {pagination.page < pagination.totalPages ? (
            <Link
              href={buildNotificationsHref(unreadOnly, pagination.page + 1)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
            >
              <span>Trang sau</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
