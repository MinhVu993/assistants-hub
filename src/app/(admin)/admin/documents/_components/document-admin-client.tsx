"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  FilePlus2,
  Loader2,
  Send,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";

export interface AdminDocumentCategoryOption {
  id: string;
  name: string;
}

export interface AdminDocumentRowSummary {
  id: string;
  documentCode: string;
  title: string;
  latestVersionId: string | null;
  latestVersionLabel: string | null;
  latestVersionStatus: string | null;
}

export interface PublishDocumentVersionButtonProps {
  documentId: string;
  versionId: string;
  versionLabel: string;
  disabled?: boolean;
}

export function PublishDocumentVersionButton({
  documentId,
  versionId,
  versionLabel,
  disabled = false,
}: PublishDocumentVersionButtonProps) {
  const router = useRouter();
  const [isPublishing, setIsPublishing] = useState(false);

  async function handlePublish() {
    if (isPublishing || disabled) return;
    setIsPublishing(true);

    try {
      const response = await fetch(
        `/api/v1/admin/documents/${encodeURIComponent(documentId)}/publish`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ versionId }),
        },
      );

      const payload = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        toast.error(
          payload?.error?.message ?? "Không thể xuất bản phiên bản tài liệu.",
        );
        return;
      }

      toast.success(`Đã xuất bản phiên bản ${versionLabel}.`);
      router.refresh();
    } catch {
      toast.error("Lỗi kết nối mạng khi xuất bản tài liệu.");
    } finally {
      setIsPublishing(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handlePublish}
      disabled={isPublishing || disabled}
      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {isPublishing ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <Send className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>{isPublishing ? "Đang xuất bản..." : "Xuất bản"}</span>
    </button>
  );
}

export interface DocumentAdminClientProps {
  categories: AdminDocumentCategoryOption[];
  documents: AdminDocumentRowSummary[];
  canUpload: boolean;
}

async function computeSha256Hex(file: File): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return `fallback-${file.size}-${Date.now()}`.padEnd(32, "0");
}

export function DocumentAdminClient({
  categories,
  documents,
  canUpload,
}: DocumentAdminClientProps) {
  const router = useRouter();
  const [activePanel, setActivePanel] = useState<"none" | "create" | "upload">(
    "none",
  );

  // Create Document state
  const [documentCode, setDocumentCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [isSensitive, setIsSensitive] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Upload Version / Presign state
  const [selectedDocId, setSelectedDocId] = useState(documents[0]?.id ?? "");
  const [versionLabel, setVersionLabel] = useState("1.0");
  const [effectiveFrom, setEffectiveFrom] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [effectiveUntil, setEffectiveUntil] = useState("");
  const [changeSummary, setChangeSummary] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  if (!canUpload) {
    return null;
  }

  async function handleCreateDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isCreating) return;
    setIsCreating(true);

    try {
      const response = await fetch("/api/v1/admin/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentCode: documentCode.trim(),
          title: title.trim(),
          description: description.trim() || null,
          categoryId,
          isSensitive,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        data?: { id: string; documentCode: string };
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        toast.error(
          payload?.error?.message ?? "Không thể tạo tài liệu mới.",
        );
        return;
      }

      toast.success(
        `Đã tạo hồ sơ tài liệu ${payload?.data?.documentCode ?? documentCode}.`,
      );
      if (payload?.data?.id) {
        setSelectedDocId(payload.data.id);
      }
      setDocumentCode("");
      setTitle("");
      setDescription("");
      setIsSensitive(false);
      setActivePanel("upload");
      router.refresh();
    } catch {
      toast.error("Lỗi kết nối mạng khi tạo tài liệu.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleUploadVersion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isUploading) return;

    if (!selectedDocId) {
      toast.error("Vui lòng chọn tài liệu cần tải phiên bản.");
      return;
    }
    if (!selectedFile) {
      toast.error("Vui lòng chọn tệp để tải lên.");
      return;
    }

    setIsUploading(true);

    try {
      // 1. Request presigned upload URL (storageKey stays internal, never rendered)
      const presignRes = await fetch("/api/v1/admin/files/presign-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: selectedFile.name,
          mimeType: selectedFile.type || "application/pdf",
          fileSize: selectedFile.size,
        }),
      });

      const presignPayload = (await presignRes.json().catch(() => null)) as {
        data?: {
          uploadUrl: string;
          storageKey: string;
          contentType: string;
        };
        error?: { message?: string };
      } | null;

      if (!presignRes.ok || !presignPayload?.data?.storageKey) {
        toast.error(
          presignPayload?.error?.message ??
            "Tệp không hợp lệ hoặc không thể khởi tạo phiên tải lên.",
        );
        return;
      }

      const checksum = await computeSha256Hex(selectedFile);

      // 2. Register version metadata with the generated storageKey
      const versionRes = await fetch(
        `/api/v1/admin/documents/${encodeURIComponent(selectedDocId)}/versions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            versionLabel: versionLabel.trim(),
            storageKey: presignPayload.data.storageKey,
            originalFileName: selectedFile.name,
            mimeType: presignPayload.data.contentType,
            fileSize: selectedFile.size,
            checksum,
            effectiveFrom: new Date(effectiveFrom).toISOString(),
            effectiveUntil: effectiveUntil
              ? new Date(effectiveUntil).toISOString()
              : null,
            changeSummary: changeSummary.trim(),
          }),
        },
      );

      const versionPayload = (await versionRes.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!versionRes.ok) {
        toast.error(
          versionPayload?.error?.message ??
            "Không thể đăng ký phiên bản tài liệu.",
        );
        return;
      }

      toast.success(`Đã tải lên phiên bản ${versionLabel} ở trạng thái bản nháp.`);
      setSelectedFile(null);
      setChangeSummary("");
      setActivePanel("none");
      router.refresh();
    } catch {
      toast.error("Lỗi kết nối mạng khi tải tệp lên.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() =>
            setActivePanel(activePanel === "create" ? "none" : "create")
          }
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)]"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          <span>Tạo biểu mẫu mới</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setActivePanel(activePanel === "upload" ? "none" : "upload")
          }
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
        >
          <Upload className="h-4 w-4 text-[var(--brand-action)]" aria-hidden="true" />
          <span>Tải phiên bản tệp lên (Presign)</span>
        </button>
      </div>

      {activePanel === "create" ? (
        <form
          onSubmit={handleCreateDocument}
          className="space-y-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Tạo hồ sơ biểu mẫu / tài liệu mới
            </h2>
            <button
              type="button"
              onClick={() => setActivePanel("none")}
              aria-label="Đóng biểu mẫu tạo mới"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="doc-code"
                className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
              >
                Mã tài liệu ISO *
              </label>
              <input
                id="doc-code"
                type="text"
                required
                value={documentCode}
                onChange={(e) => setDocumentCode(e.target.value)}
                placeholder="VD: BM-HR-001"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="doc-category"
                className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
              >
                Danh mục *
              </label>
              <select
                id="doc-category"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="doc-title"
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
            >
              Tên biểu mẫu / tài liệu *
            </label>
            <input
              id="doc-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Đơn xin nghỉ phép năm"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="doc-desc"
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
            >
              Mô tả ngắn
            </label>
            <textarea
              id="doc-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Hướng dẫn ngắn gọn mục đích sử dụng biểu mẫu..."
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)]"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={isSensitive}
              onChange={(e) => setIsSensitive(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border-strong)]"
            />
            <span>
              Tài liệu nhạy cảm (yêu cầu quyền tải tài liệu nhạy cảm)
            </span>
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActivePanel("none")}
              className="inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border border-[var(--border-strong)] px-4 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isCreating ? "Đang tạo..." : "Lưu hồ sơ tài liệu"}</span>
            </button>
          </div>
        </form>
      ) : null}

      {activePanel === "upload" ? (
        <form
          onSubmit={handleUploadVersion}
          className="space-y-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Tải lên phiên bản tệp mới (Presigned Upload)
            </h2>
            <button
              type="button"
              onClick={() => setActivePanel("none")}
              aria-label="Đóng biểu mẫu tải lên"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="upload-doc-id"
                className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
              >
                Chọn tài liệu *
              </label>
              <select
                id="upload-doc-id"
                required
                value={selectedDocId}
                onChange={(e) => setSelectedDocId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
              >
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.documentCode} — {doc.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="upload-version-label"
                className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
              >
                Nhãn phiên bản *
              </label>
              <input
                id="upload-version-label"
                type="text"
                required
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                placeholder="VD: 1.0 hoặc 2.1"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="upload-effective-from"
                className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
              >
                Hiệu lực từ *
              </label>
              <input
                id="upload-effective-from"
                type="date"
                required
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="upload-effective-until"
                className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
              >
                Hết hiệu lực (tùy chọn)
              </label>
              <input
                id="upload-effective-until"
                type="date"
                value={effectiveUntil}
                onChange={(e) => setEffectiveUntil(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="upload-file"
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
            >
              Tệp đính kèm (PDF, DOCX, XLSX, PNG, JPG — tối đa 15MB) *
            </label>
            <input
              id="upload-file"
              type="file"
              required
              accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] p-2.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="upload-change-summary"
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
            >
              Tóm tắt thay đổi *
            </label>
            <input
              id="upload-change-summary"
              type="text"
              required
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              placeholder="VD: Cập nhật mẫu chữ ký phê duyệt mới theo ISO 2026"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActivePanel("none")}
              className="inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border border-[var(--border-strong)] px-4 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isUploading}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isUploading ? "Đang xử lý..." : "Tải lên phiên bản"}</span>
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
