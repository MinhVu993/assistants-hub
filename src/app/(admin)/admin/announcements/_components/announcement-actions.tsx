"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Send,
  Users,
  X,
} from "lucide-react";

export interface AnnouncementActionsProps {
  announcementId: string;
  announcementCode: string;
  title: string;
  status: string;
  priority: string;
  canPublish: boolean;
}

type DialogMode = "approve" | "publish" | null;

export function AnnouncementActions({
  announcementId,
  announcementCode,
  title,
  status,
  priority,
  canPublish,
}: AnnouncementActionsProps) {
  const router = useRouter();
  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [estimatedRecipients, setEstimatedRecipients] = useState<number | null>(
    null,
  );
  const [loadingPreview, setLoadingPreview] = useState(false);

  if (!canPublish) {
    return null;
  }

  const canApproveNow = status === "DRAFT" || status === "IN_REVIEW";
  const canPublishNow = status === "APPROVED" || status === "SCHEDULED";

  if (!canApproveNow && !canPublishNow) {
    return null;
  }

  async function openDialog(mode: "approve" | "publish") {
    setErrorMessage(null);
    setComment("");
    setDialogMode(mode);

    if (mode === "publish") {
      setEstimatedRecipients(null);
      setLoadingPreview(true);
      try {
        const res = await fetch(
          `/api/v1/admin/announcements/${announcementId}/preview-audience`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          },
        );
        const json = await res.json().catch(() => null);
        if (res.ok && json?.data && typeof json.data.totalMatched === "number") {
          setEstimatedRecipients(json.data.totalMatched);
        }
      } catch {
        // Non-blocking preview error
      } finally {
        setLoadingPreview(false);
      }
    }
  }

  async function handleConfirm() {
    if (!dialogMode) return;
    setSubmitting(true);
    setErrorMessage(null);

    const endpoint =
      dialogMode === "approve"
        ? `/api/v1/admin/announcements/${announcementId}/approve`
        : `/api/v1/admin/announcements/${announcementId}/publish`;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          comment: comment.trim() || undefined,
        }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(
          json?.error?.message ||
            "Không thể thực hiện thao tác. Vui lòng thử lại.",
        );
        setSubmitting(false);
        return;
      }

      setDialogMode(null);
      setSubmitting(false);
      router.refresh();
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại.");
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {canApproveNow ? (
          <button
            type="button"
            onClick={() => openDialog("approve")}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--status-effective-border)] bg-[var(--status-effective-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--status-effective-fg)] transition-colors hover:opacity-90"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Phê duyệt</span>
          </button>
        ) : null}

        {canPublishNow ? (
          <button
            type="button"
            onClick={() => openDialog("publish")}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)]"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xuất bản</span>
          </button>
        ) : null}
      </div>

      {dialogMode ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`dialog-title-${announcementId}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-semibold text-[var(--text-muted)]">
                  {announcementCode}
                </p>
                <h2
                  id={`dialog-title-${announcementId}`}
                  className="mt-0.5 text-base font-bold text-[var(--text-primary)]"
                >
                  {dialogMode === "approve"
                    ? "Xác nhận phê duyệt thông báo"
                    : "Xác nhận xuất bản thông báo"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDialogMode(null)}
                disabled={submitting}
                aria-label="Đóng hộp thoại"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-2 text-sm font-medium text-[var(--text-secondary)]">
              {title}
            </p>

            {dialogMode === "publish" ? (
              <div
                className="mt-4 rounded-lg border p-3.5 text-xs"
                style={{
                  backgroundColor: "var(--status-warning-bg)",
                  borderColor: "var(--status-warning-border)",
                  color: "var(--status-warning-fg)",
                }}
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Cảnh báo gửi thông báo tới danh sách người nhận
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      Sau khi xuất bản, hệ thống sẽ chốt danh sách người nhận
                      (recipient snapshot) và hiển thị ngay trên Cổng nhân viên.
                    </p>
                    <p className="inline-flex items-center gap-1.5 pt-1 font-mono font-semibold text-[var(--text-primary)]">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      {loadingPreview ? (
                        <span>Đang ước tính số người nhận...</span>
                      ) : estimatedRecipients !== null ? (
                        <span>
                          Ước tính: {estimatedRecipients} nhân sự nhận thông báo
                        </span>
                      ) : (
                        <span>Áp dụng theo quy tắc đối tượng đã cấu hình</span>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                {priority === "URGENT" || priority === "IMPORTANT"
                  ? "Thông báo mức Quan trọng/Khẩn cấp yêu cầu người phê duyệt khác với người tạo bản nháp (4-eyes principle)."
                  : "Sau khi phê duyệt, thông báo sẽ sẵn sàng để xuất bản tới đối tượng đã chọn."}
              </div>
            )}

            <div className="mt-4 space-y-1.5">
              <label
                htmlFor={`comment-${announcementId}`}
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Ghi chú kiểm duyệt (tùy chọn)
              </label>
              <textarea
                id={`comment-${announcementId}`}
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Nhập ghi chú nếu cần..."
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-none"
              />
            </div>

            {errorMessage ? (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] px-3 py-2 text-xs font-medium text-[var(--status-urgent-fg)]"
              >
                {errorMessage}
              </p>
            ) : null}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDialogMode(null)}
                disabled={submitting}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={submitting}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : dialogMode === "approve" ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {dialogMode === "approve"
                    ? "Xác nhận phê duyệt"
                    : "Xác nhận xuất bản"}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
