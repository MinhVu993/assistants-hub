"use client";

import { useState } from "react";
import { ExternalLink, FileSpreadsheet, FileText, Maximize2, Minimize2 } from "lucide-react";

export interface InlineDocumentPreviewProps {
  documentId: string;
  versionId?: string;
  fileName: string;
  mimeType: string;
}

export function InlineDocumentPreview({
  documentId,
  versionId,
  fileName,
  mimeType,
}: InlineDocumentPreviewProps) {
  const [expanded, setExpanded] = useState(false);
  const normalizedMime = mimeType.toLowerCase();
  const isPdf = normalizedMime === "application/pdf";
  const isImage = normalizedMime === "image/png" || normalizedMime === "image/jpeg";

  const previewUrl = versionId
    ? `/api/v1/documents/${encodeURIComponent(documentId)}/preview?versionId=${encodeURIComponent(versionId)}`
    : `/api/v1/documents/${encodeURIComponent(documentId)}/preview`;

  if (isPdf) {
    return (
      <section
        aria-label={`Xem trực tiếp ${fileName}`}
        className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
            <span className="truncate font-mono text-xs font-semibold text-[var(--text-primary)]">
              {fileName}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              {expanded ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thu gọn</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mở rộng</span>
                </>
              )}
            </button>
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--brand-action)] transition-colors hover:bg-[var(--status-info-bg)]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mở tab mới</span>
            </a>
          </div>
        </div>
        <div className={expanded ? "h-[82vh] w-full bg-[var(--bg-canvas)]" : "h-[540px] w-full bg-[var(--bg-canvas)]"}>
          <iframe
            src={`${previewUrl}#view=FitH`}
            title={`Xem trực tiếp ${fileName}`}
            className="h-full w-full border-0"
          />
        </div>
      </section>
    );
  }

  if (isImage) {
    return (
      <section
        aria-label={`Xem trực tiếp ${fileName}`}
        className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2.5">
          <span className="truncate font-mono text-xs font-semibold text-[var(--text-primary)]">
            {fileName}
          </span>
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--brand-action)] hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mở ảnh gốc</span>
          </a>
        </div>
        <div className="flex justify-center bg-[var(--bg-canvas)] p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={fileName}
            className="max-h-[600px] w-auto rounded-lg border border-[var(--border-subtle)] object-contain"
          />
        </div>
      </section>
    );
  }

  return (
    <section className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-3.5 text-xs text-[var(--text-secondary)]">
      <FileSpreadsheet className="h-5 w-5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
      <p>
        Tệp <span className="font-mono font-semibold text-[var(--text-primary)]">{fileName}</span> là định dạng Office (Word/Excel/PowerPoint). Vui lòng dùng nút <strong>Tải xuống</strong> bên trên để mở trực tiếp trên thiết bị.
      </p>
    </section>
  );
}
