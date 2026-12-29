"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Heading2,
  List,
  ListOrdered,
  Loader2,
  Monitor,
  Pilcrow,
  Quote,
  Save,
  Smartphone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { StructuredBlock, StructuredDoc } from "@/modules/content/content-diff";
import {
  DocumentLedgerStrip,
  SafeStructuredContentRenderer,
} from "@/components/ledger/document-ledger";

export interface EditorCategoryOption {
  id: string;
  code: string;
  name: string;
}

export interface EditorDepartmentOption {
  id: string;
  code: string;
  name: string;
}

export interface ContentEditorFormProps {
  categories: EditorCategoryOption[];
  departments: EditorDepartmentOption[];
}

type EditableBlockKind =
  | "heading"
  | "paragraph"
  | "bulletList"
  | "orderedList"
  | "blockquote";

interface EditableBlock {
  id: string;
  kind: EditableBlockKind;
  level?: 2 | 3;
  text: string;
}

const CONTENT_TYPES = [
  { value: "POLICY", label: "Chính sách (POLICY)" },
  { value: "GUIDE", label: "Hướng dẫn (GUIDE)" },
  { value: "PROCEDURE", label: "Quy trình (PROCEDURE)" },
  { value: "FAQ", label: "Câu hỏi thường gặp (FAQ)" },
  { value: "PAGE", label: "Trang thông tin (PAGE)" },
  { value: "OTHER", label: "Khác (OTHER)" },
] as const;

function slugifyVietnamese(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

function buildStructuredDoc(blocks: EditableBlock[]): StructuredDoc {
  const content: StructuredBlock[] = [];

  for (const block of blocks) {
    const trimmed = block.text.trim();
    if (!trimmed) continue;

    if (block.kind === "heading") {
      content.push({
        type: "heading",
        attrs: { level: block.level ?? 2 },
        content: [{ type: "text", text: trimmed }],
      });
    } else if (block.kind === "paragraph") {
      content.push({
        type: "paragraph",
        content: [{ type: "text", text: trimmed }],
      });
    } else if (block.kind === "bulletList" || block.kind === "orderedList") {
      const lines = trimmed
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      if (lines.length === 0) continue;
      content.push({
        type: block.kind,
        content: lines.map((line) => ({
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: line }],
            },
          ],
        })),
      });
    } else if (block.kind === "blockquote") {
      content.push({
        type: "blockquote",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: trimmed }],
          },
        ],
      });
    }
  }

  return {
    type: "doc",
    content,
  };
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function ContentEditorForm({
  categories,
  departments,
}: ContentEditorFormProps) {
  const router = useRouter();
  const [contentCode, setContentCode] = useState("");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [contentType, setContentType] = useState<string>("POLICY");
  const [categoryId, setCategoryId] = useState<string>(categories[0]?.id ?? "");
  const [ownerDepartmentId, setOwnerDepartmentId] = useState<string>("");
  const [summary, setSummary] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState<string>(getTodayIsoDate);
  const [changeSummary, setChangeSummary] = useState(
    "Khởi tạo bản nháp đầu tiên",
  );
  const [blocks, setBlocks] = useState<EditableBlock[]>([
    {
      id: "blk-1",
      kind: "heading",
      level: 2,
      text: "1. Mục đích và phạm vi áp dụng",
    },
    {
      id: "blk-2",
      kind: "paragraph",
      text: "Nhập nội dung chi tiết quy định áp dụng cho toàn thể cán bộ công nhân viên nhà máy.",
    },
  ]);

  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const structuredDoc = useMemo(() => buildStructuredDoc(blocks), [blocks]);
  const selectedDepartmentName = useMemo(
    () =>
      departments.find((d) => d.id === ownerDepartmentId)?.name ??
      "Toàn công ty",
    [departments, ownerDepartmentId],
  );

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle);
    if (!slugTouched) {
      setSlug(slugifyVietnamese(nextTitle));
    }
  }

  function addBlock(kind: EditableBlockKind) {
    const id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setBlocks((prev) => [
      ...prev,
      {
        id,
        kind,
        level: kind === "heading" ? 2 : undefined,
        text: "",
      },
    ]);
  }

  function updateBlockText(id: string, text: string) {
    setBlocks((prev) =>
      prev.map((block) => (block.id === id ? { ...block, text } : block)),
    );
  }

  function moveBlock(index: number, direction: -1 | 1) {
    setBlocks((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }

  function removeBlock(id: string) {
    setBlocks((prev) => prev.filter((block) => block.id !== id));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (structuredDoc.content.length === 0) {
      setErrorMessage("Vui lòng nhập ít nhất một khối nội dung cho tài liệu.");
      return;
    }

    if (!categoryId) {
      setErrorMessage("Vui lòng chọn danh mục tài liệu.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          contentCode: contentCode.trim(),
          slug: slug.trim(),
          contentType,
          categoryId,
          ownerDepartmentId: ownerDepartmentId || null,
          title: title.trim(),
          summary: summary.trim(),
          bodyJson: structuredDoc,
          changeSummary: changeSummary.trim() || "Khởi tạo bản nháp đầu tiên",
          effectiveFrom,
          targets: [{ scopeType: "COMPANY", scopeId: null }],
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        data?: { id?: string };
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        const message =
          payload?.error?.message ??
          "Không thể lưu bản nháp. Vui lòng kiểm tra lại dữ liệu.";
        setErrorMessage(message);
        toast.error(message);
        setSubmitting(false);
        return;
      }

      toast.success("Đã tạo bản nháp tài liệu thành công.");
      const createdId = payload?.data?.id;
      if (createdId) {
        router.push(`/admin/content/${createdId}/compare`);
      } else {
        router.push("/admin/content");
      }
      router.refresh();
    } catch {
      const msg = "Lỗi kết nối máy chủ khi tạo bản nháp.";
      setErrorMessage(msg);
      toast.error(msg);
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs xl:col-span-7"
      >
        <div className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--brand-primary)]">
            Thông tin kiểm soát ISO
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="contentCode"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Mã tài liệu (ISO) <span className="text-[var(--status-urgent-fg)]">*</span>
              </label>
              <input
                id="contentCode"
                type="text"
                required
                value={contentCode}
                onChange={(e) => setContentCode(e.target.value)}
                placeholder="VD: CS-HR-012"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-[var(--brand-action)]"
              />
            </div>

            <div>
              <label
                htmlFor="contentType"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Loại tài liệu <span className="text-[var(--status-urgent-fg)]">*</span>
              </label>
              <select
                id="contentType"
                value={contentType}
                onChange={(e) => setContentType(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-[var(--brand-action)]"
              >
                {CONTENT_TYPES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="title"
              className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Tiêu đề tài liệu <span className="text-[var(--status-urgent-fg)]">*</span>
            </label>
            <input
              id="title"
              type="text"
              required
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="VD: Quy định nghỉ phép năm và chấm công nhà máy"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-[var(--brand-action)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="slug"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Đường dẫn (Slug) <span className="text-[var(--status-urgent-fg)]">*</span>
              </label>
              <input
                id="slug"
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="quy-dinh-nghi-phep-nam"
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-[var(--brand-action)]"
              />
            </div>

            <div>
              <label
                htmlFor="effectiveFrom"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Ngày hiệu lực <span className="text-[var(--status-urgent-fg)]">*</span>
              </label>
              <input
                id="effectiveFrom"
                type="date"
                required
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-[var(--brand-action)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="categoryId"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Danh mục <span className="text-[var(--status-urgent-fg)]">*</span>
              </label>
              <select
                id="categoryId"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-[var(--brand-action)]"
              >
                {categories.length === 0 ? (
                  <option value="">Chưa có danh mục</option>
                ) : null}
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ownerDepartmentId"
                className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Bộ phận ban hành
              </label>
              <select
                id="ownerDepartmentId"
                value={ownerDepartmentId}
                onChange={(e) => setOwnerDepartmentId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-[var(--brand-action)]"
              >
                <option value="">Toàn công ty</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name} ({dept.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="summary"
              className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Tóm tắt ngắn gọn <span className="text-[var(--status-urgent-fg)]">*</span>
            </label>
            <textarea
              id="summary"
              required
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Mô tả ngắn gọn nội dung chính của tài liệu (hiển thị trên danh sách thư viện)..."
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-[var(--brand-action)]"
            />
          </div>

          <div>
            <label
              htmlFor="changeSummary"
              className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              Ghi chú thay đổi phiên bản (Change Summary)
            </label>
            <input
              id="changeSummary"
              type="text"
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              placeholder="Khởi tạo bản nháp đầu tiên"
              className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-2 focus:outline-[var(--brand-action)]"
            />
          </div>
        </div>

        <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--brand-primary)]">
              Nội dung khối cấu trúc (StructuredDoc)
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => addBlock("heading")}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-subtle)]"
              >
                <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tiêu đề</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock("paragraph")}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-subtle)]"
              >
                <Pilcrow className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Đoạn văn</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock("bulletList")}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-subtle)]"
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gạch đầu dòng</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock("orderedList")}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-subtle)]"
              >
                <ListOrdered className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Danh sách số</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock("blockquote")}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-subtle)]"
              >
                <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lưu ý</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {blocks.map((block, index) => (
              <div
                key={block.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold uppercase text-[var(--text-muted)]">
                    {block.kind === "heading"
                      ? "Tiêu đề mục"
                      : block.kind === "paragraph"
                        ? "Đoạn văn"
                        : block.kind === "bulletList"
                          ? "Danh sách gạch đầu dòng (mỗi dòng 1 mục)"
                          : block.kind === "orderedList"
                            ? "Danh sách đánh số (mỗi dòng 1 mục)"
                            : "Khối lưu ý / trích dẫn"}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveBlock(index, -1)}
                      disabled={index === 0}
                      aria-label="Di chuyển khối lên"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(index, 1)}
                      disabled={index === blocks.length - 1}
                      aria-label="Di chuyển khối xuống"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBlock(block.id)}
                      aria-label="Xóa khối"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] text-[var(--status-urgent-fg)] hover:opacity-90"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {block.kind === "heading" ? (
                  <input
                    type="text"
                    value={block.text}
                    onChange={(e) => updateBlockText(block.id, e.target.value)}
                    placeholder="Nhập tiêu đề mục..."
                    className="min-h-[40px] w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-semibold text-[var(--text-primary)]"
                  />
                ) : (
                  <textarea
                    rows={
                      block.kind === "bulletList" || block.kind === "orderedList"
                        ? 4
                        : 3
                    }
                    value={block.text}
                    onChange={(e) => updateBlockText(block.id, e.target.value)}
                    placeholder={
                      block.kind === "bulletList" || block.kind === "orderedList"
                        ? "Mục thứ nhất\nMục thứ hai\nMục thứ ba"
                        : "Nhập nội dung văn bản..."
                    }
                    className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-lg border border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] px-4 py-3 text-sm font-medium text-[var(--status-urgent-fg)]"
          >
            {errorMessage}
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-3 border-t border-[var(--border-subtle)] pt-4">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{submitting ? "Đang lưu bản nháp..." : "Lưu bản nháp v1.0"}</span>
          </button>
        </div>
      </form>

      <aside className="space-y-3 xl:col-span-5">
        <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Eye className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>Xem trước trực tiếp</span>
          </div>

          <div
            role="group"
            aria-label="Chế độ xem trước"
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setPreviewMode("desktop")}
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                previewMode === "desktop"
                  ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] shadow-xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("mobile")}
              className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                previewMode === "mobile"
                  ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] shadow-xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mobile 390px</span>
            </button>
          </div>
        </div>

        <div className="flex justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div
            className={`w-full space-y-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-4 transition-all ${
              previewMode === "mobile" ? "max-w-[390px]" : "max-w-full"
            }`}
          >
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                {title.trim() || "Tiêu đề tài liệu xem trước"}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {summary.trim() || "Tóm tắt nội dung tài liệu sẽ hiển thị tại đây."}
              </p>
            </div>

            <DocumentLedgerStrip
              contentCode={contentCode.trim() || "CS-NEW-001"}
              status="DRAFT"
              versionLabel="1.0"
              effectiveFrom={effectiveFrom}
              ownerDepartmentName={selectedDepartmentName}
              updatedAt={new Date()}
              versionCount={1}
            />

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <SafeStructuredContentRenderer bodyJson={structuredDoc} />
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
