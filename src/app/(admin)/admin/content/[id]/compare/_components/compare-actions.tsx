"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Globe, Loader2, Send } from "lucide-react";
import { toast } from "sonner";

export interface CompareActionsProps {
  contentId: string;
  versionId: string;
  versionStatus: string;
  canSubmitReview: boolean;
  canApprove: boolean;
  canPublish: boolean;
}

export function CompareActions({
  contentId,
  versionId,
  versionStatus,
  canSubmitReview,
  canApprove,
  canPublish,
}: CompareActionsProps) {
  const router = useRouter();
  const [busyAction, setBusyAction] = useState<
    "submit" | "approve" | "publish" | null
  >(null);

  const showSubmit =
    canSubmitReview &&
    (versionStatus === "DRAFT" || versionStatus === "CHANGES_REQUESTED");
  const showApprove = canApprove && versionStatus === "IN_REVIEW";
  const showPublish =
    canPublish &&
    (versionStatus === "APPROVED" || versionStatus === "SCHEDULED");

  async function runAction(
    action: "submit" | "approve" | "publish",
    endpoint: string,
    successMessage: string,
  ) {
    if (busyAction) return;
    setBusyAction(action);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ versionId }),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        toast.error(
          payload?.error?.message ?? "Không thể thực hiện thao tác phê duyệt.",
        );
        setBusyAction(null);
        return;
      }

      toast.success(successMessage);
      setBusyAction(null);
      router.refresh();
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
      setBusyAction(null);
    }
  }

  if (!showSubmit && !showApprove && !showPublish) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {showSubmit ? (
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() =>
            runAction(
              "submit",
              `/api/v1/admin/content/${contentId}/submit-review`,
              "Đã gửi tài liệu chờ phê duyệt.",
            )
          }
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-action)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-action-hover)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busyAction === "submit" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Gửi duyệt</span>
        </button>
      ) : null}

      {showApprove ? (
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() =>
            runAction(
              "approve",
              `/api/v1/admin/content/${contentId}/approve`,
              "Đã phê duyệt phiên bản tài liệu.",
            )
          }
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
          style={{ backgroundColor: "var(--status-effective-fg)" }}
        >
          {busyAction === "approve" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Phê duyệt</span>
        </button>
      ) : null}

      {showPublish ? (
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() =>
            runAction(
              "publish",
              `/api/v1/admin/content/${contentId}/publish`,
              "Đã xuất bản phiên bản hiện hành.",
            )
          }
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busyAction === "publish" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Globe className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Xuất bản hiện hành</span>
        </button>
      ) : null}
    </div>
  );
}
