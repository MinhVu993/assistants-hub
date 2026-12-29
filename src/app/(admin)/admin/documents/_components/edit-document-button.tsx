"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, X } from "lucide-react";
import { toast } from "sonner";

export interface EditDocumentButtonProps {
  documentId: string;
  documentCode: string;
  title: string;
  description?: string | null;
  isSensitive: boolean;
  status: string;
}

export function EditDocumentButton({
  documentId,
  documentCode,
  title: initialTitle,
  description: initialDescription,
  isSensitive: initialSensitive,
  status: initialStatus,
}: EditDocumentButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription ?? "");
  const [isSensitive, setIsSensitive] = useState(initialSensitive);
  const [status, setStatus] = useState(initialStatus);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/documents/${encodeURIComponent(documentId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          isSensitive,
          ...(status === "DRAFT" || status === "PUBLISHED" || status === "EXPIRED" || status === "WITHDRAWN"
            ? { status }
            : {}),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(json?.error?.message || "Không thể cập nhật biểu mẫu.");
        setSaving(false);
        return;
      }
      toast.success(`Đã cập nhật biểu mẫu ${documentCode}.`);
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
        title="Chỉnh sửa biểu mẫu"
      >
        <Pencil className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
        <span>Sửa</span>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 text-left">
          <div className="w-full max-w-lg rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-lg">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-[var(--brand-primary)]">
                  {documentCode}
                </p>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  Chỉnh sửa biểu mẫu &amp; tài liệu
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Tên biểu mẫu / tài liệu
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Mô tả ngắn
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Trạng thái
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                >
                  <option value="DRAFT">Bản nháp (DRAFT)</option>
                  <option value="PUBLISHED">Hiện hành (PUBLISHED)</option>
                  <option value="EXPIRED">Hết hiệu lực (EXPIRED)</option>
                  <option value="WITHDRAWN">Thu hồi (WITHDRAWN)</option>
                </select>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={isSensitive}
                  onChange={(e) => setIsSensitive(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Tài liệu nhạy cảm (yêu cầu quyền tải riêng)</span>
              </label>

              <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="min-h-[38px] cursor-pointer rounded-lg border border-[var(--border-strong)] px-3.5 text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>Lưu thay đổi</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
