"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { toast } from "sonner";

const FEEDBACK_CATEGORIES = [
  { value: "HR", label: "Nhân sự & Chế độ" },
  { value: "SAFETY", label: "An toàn lao động (HSE)" },
  { value: "PRODUCTION", label: "Sản xuất & Ca làm việc" },
  { value: "FACILITY", label: "Cơ sở vật chất & Thiết bị" },
  { value: "OTHER", label: "Góp ý khác" },
] as const;

export function FeedbackForm() {
  const router = useRouter();
  const [category, setCategory] = useState<string>("HR");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();
    if (trimmedSubject.length < 3) {
      toast.error("Tiêu đề cần tối thiểu 3 ký tự.");
      return;
    }
    if (trimmedBody.length < 5) {
      toast.error("Nội dung cần tối thiểu 5 ký tự.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/v1/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          category,
          subject: trimmedSubject,
          body: trimmedBody,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        toast.error(
          payload?.error?.message ?? "Không thể gửi phản ánh. Vui lòng thử lại.",
        );
        return;
      }

      toast.success("Đã gửi phiếu phản ánh thành công.");
      setSubject("");
      setBody("");
      router.refresh();
    } catch {
      toast.error("Lỗi kết nối khi gửi phản ánh. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
    >
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Gửi phản ánh / câu hỏi mới
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Phiếu của bạn sẽ được ghi nhận và chuyển tới bộ phận phụ trách để phản
          hồi.
        </p>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="feedback-category"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Danh mục
        </label>
        <select
          id="feedback-category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-none"
        >
          {FEEDBACK_CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="feedback-subject"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Tiêu đề
        </label>
        <input
          id="feedback-subject"
          type="text"
          required
          minLength={3}
          maxLength={200}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Nhập tiêu đề ngắn gọn..."
          className="min-h-[44px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-none"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="feedback-body"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          Nội dung chi tiết
        </label>
        <textarea
          id="feedback-body"
          required
          minLength={5}
          maxLength={5000}
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Mô tả rõ sự việc, thời gian, địa điểm hoặc đề xuất của bạn..."
          className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-none"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>{isSubmitting ? "Đang gửi..." : "Gửi phản ánh"}</span>
        </button>
      </div>
    </form>
  );
}
