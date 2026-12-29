"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

export interface DownloadDocumentButtonProps {
  documentId: string;
  versionId?: string;
  fileName?: string;
  isExpired?: boolean;
}

interface DownloadApiResponse {
  data?: {
    downloadUrl: string;
    expiresInSeconds: number;
    fileName: string;
    isExpired: boolean;
  };
  error?: {
    code?: string;
    message?: string;
  };
}

export function DownloadDocumentButton({
  documentId,
  versionId,
  fileName,
  isExpired = false,
}: DownloadDocumentButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  async function handleDownload() {
    if (isLoading) return;
    setIsLoading(true);

    try {
      const response = await fetch(
        `/api/v1/documents/${encodeURIComponent(documentId)}/download-url`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(versionId ? { versionId } : {}),
        },
      );

      const payload = (await response
        .json()
        .catch(() => null)) as DownloadApiResponse | null;

      if (!response.ok) {
        if (response.status === 403) {
          toast.error(
            payload?.error?.message ??
              "Bạn không có quyền tải xuống tài liệu nhạy cảm này.",
          );
          return;
        }
        if (response.status === 404) {
          toast.error(
            payload?.error?.message ??
              "Không tìm thấy tệp hoặc phiên bản tài liệu để tải xuống.",
          );
          return;
        }
        toast.error(
          payload?.error?.message ??
            "Không thể tạo liên kết tải tài liệu. Vui lòng thử lại sau.",
        );
        return;
      }

      const downloadUrl = payload?.data?.downloadUrl;
      if (!downloadUrl) {
        toast.error("Liên kết tải xuống không hợp lệ.");
        return;
      }

      const popup = window.open(downloadUrl, "_blank", "noopener,noreferrer");
      if (!popup) {
        window.location.assign(downloadUrl);
      }

      if (payload?.data?.isExpired || isExpired) {
        toast.warning(
          `Đang tải tệp đã hết hiệu lực (${payload?.data?.fileName ?? fileName ?? "tài liệu"}). Chỉ dùng để tham khảo.`,
        );
      } else {
        toast.success(
          `Đang tải xuống ${payload?.data?.fileName ?? fileName ?? "tài liệu"}...`,
        );
      }
    } catch {
      toast.error(
        "Lỗi kết nối mạng khi yêu cầu tải tài liệu. Vui lòng kiểm tra lại kết nối.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={isLoading}
      className={`inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto ${
        isExpired
          ? "bg-[var(--status-urgent-fg)] hover:opacity-90"
          : "bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)]"
      }`}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Download className="h-4 w-4" aria-hidden="true" />
      )}
      <span>
        {isLoading
          ? "Đang tạo liên kết..."
          : isExpired
            ? "Tải bản hết hiệu lực (chỉ tham khảo)"
            : "Tải xuống biểu mẫu"}
      </span>
    </button>
  );
}
