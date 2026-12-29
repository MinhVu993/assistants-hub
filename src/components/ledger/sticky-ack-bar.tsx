"use client";

import { useState } from "react";
import { CheckCircle2, Eye, Loader2, ShieldCheck } from "lucide-react";

export interface StickyAckBarProps {
  slug: string;
  initialViewedAt: string | null;
  initialAcknowledgedAt: string | null;
}

function formatTimeHHmm(iso: string | null): string {
  if (!iso) return "--:--";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--:--";
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function formatStampDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--:-- · --/--/----";
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${hours}:${minutes} · ${day}/${month}/${year}`;
}

export function StickyAckBar({
  slug,
  initialViewedAt,
  initialAcknowledgedAt,
}: StickyAckBarProps) {
  const [viewedAt, setViewedAt] = useState<string | null>(initialViewedAt);
  const [acknowledgedAt, setAcknowledgedAt] = useState<string | null>(
    initialAcknowledgedAt,
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleAcknowledge() {
    if (submitting || acknowledgedAt) return;
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/v1/announcements/${encodeURIComponent(slug)}/acknowledge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(
          json?.error?.message ||
            "Không thể xác nhận đã đọc. Vui lòng thử lại.",
        );
        setSubmitting(false);
        return;
      }

      const data = json?.data;
      if (data?.viewedAt) {
        setViewedAt(String(data.viewedAt));
      }
      setAcknowledgedAt(
        data?.acknowledgedAt
          ? String(data.acknowledgedAt)
          : new Date().toISOString(),
      );
      setSubmitting(false);
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại.");
      setSubmitting(false);
    }
  }

  return (
    <div
      role="region"
      aria-label="Xác nhận đã đọc thông báo"
      className="fixed inset-x-0 bottom-16 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm md:bottom-0"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-col gap-1">
          <div className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--text-secondary)] tabular-nums">
            <Eye className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            <span>Đã xem lúc {formatTimeHHmm(viewedAt)}</span>
          </div>
          {errorMessage ? (
            <p
              role="alert"
              className="text-xs font-medium text-[var(--status-urgent-fg)]"
            >
              {errorMessage}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end">
          {acknowledgedAt ? (
            <div
              role="status"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 font-mono text-xs font-semibold tabular-nums"
              style={{
                color: "var(--status-effective-fg)",
                backgroundColor: "var(--status-effective-bg)",
                borderColor: "var(--status-effective-border)",
              }}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Đã xác nhận lúc {formatStampDateTime(acknowledgedAt)}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAcknowledge}
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-action)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{submitting ? "Đang xác nhận..." : "Xác nhận đã đọc"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
