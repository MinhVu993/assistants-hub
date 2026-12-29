"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, X } from "lucide-react";
import { toast } from "sonner";

export interface EditAnnouncementButtonProps {
  announcementId: string;
  announcementCode: string;
  title: string;
  summary: string;
  status: string;
  priority: "NORMAL" | "IMPORTANT" | "URGENT";
  isPinned: boolean;
  requiresAck: boolean;
  linkedDocumentId?: string | null;
  availableDocuments: Array<{ id: string; code: string; title: string }>;
}

export function EditAnnouncementButton({
  announcementId,
  announcementCode,
  title: initialTitle,
  summary: initialSummary,
  status,
  priority: initialPriority,
  isPinned: initialPinned,
  requiresAck: initialAck,
  linkedDocumentId: initialDocId,
  availableDocuments,
}: EditAnnouncementButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [summary, setSummary] = useState(initialSummary);
  const [priority, setPriority] = useState(initialPriority);
  const [isPinned, setIsPinned] = useState(initialPinned);
  const [requiresAck, setRequiresAck] = useState(initialAck);
  const [linkedDocumentId, setLinkedDocumentId] = useState(initialDocId ?? "");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/announcements/${encodeURIComponent(announcementId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(status === "DRAFT" ? { title: title.trim(), summary: summary.trim() } : {}),
          priority,
          isPinned,
          requiresAck,
          linkedDocumentId: linkedDocumentId || null,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(json?.error?.message || "Không thể cập nhật thông báo.");
        setSaving(false);
        return;
      }
      toast.success(`Đã cập nhật thông báo ${announcementCode}.`);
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
        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
      >
        <Pencil className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
        <span>Chỉnh sửa</span>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 text-left">
          <div className="w-full max-w-lg rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-lg">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-[var(--brand-primary)]">
                  {announcementCode}
                </p>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  Chỉnh sửa thông báo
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
              {status === "DRAFT" ? (
                <>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Tiêu đề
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
                      Tóm tắt
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
                    />
                  </div>
                </>
              ) : (
                <p className="rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 text-xs text-[var(--status-warning-fg)]">
                  Thông báo đã xuất bản giữ nguyên nội dung gốc bất biến. Bạn có thể cập nhật độ ưu tiên, ghim, yêu cầu xác nhận hoặc đính kèm công văn PDF.
                </p>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Độ ưu tiên
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as "NORMAL" | "IMPORTANT" | "URGENT")}
                  className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                >
                  <option value="NORMAL">Thông thường (NORMAL)</option>
                  <option value="IMPORTANT">Quan trọng (IMPORTANT)</option>
                  <option value="URGENT">Khẩn cấp (URGENT)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Đính kèm tệp PDF / Công văn
                </label>
                <select
                  value={linkedDocumentId}
                  onChange={(e) => setLinkedDocumentId(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                >
                  <option value="">Không đính kèm</option>
                  {availableDocuments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-[var(--text-primary)]">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <span>Ghim lên đầu</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={requiresAck}
                    onChange={(e) => setRequiresAck(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <span>Yêu cầu xác nhận đã đọc</span>
                </label>
              </div>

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
