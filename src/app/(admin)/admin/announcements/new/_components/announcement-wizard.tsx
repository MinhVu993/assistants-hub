"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  Pin,
  Plus,
  ShieldAlert,
  Trash2,
  Users,
} from "lucide-react";

export interface OrgOption {
  id: string;
  code: string;
  name: string;
  activeCount: number;
}

export interface DocumentOption {
  id: string;
  code: string;
  title: string;
  fileName: string;
}

export interface AnnouncementWizardProps {
  factories: OrgOption[];
  departments: OrgOption[];
  totalActiveEmployees: number;
  availableDocuments?: DocumentOption[];
}

type PriorityValue = "NORMAL" | "IMPORTANT" | "URGENT";
type ScopeTypeValue = "COMPANY" | "FACTORY" | "DEPARTMENT";

interface TargetDraft {
  scopeType: ScopeTypeValue;
  scopeId: string | null;
  label: string;
}

const STEPS = [
  { id: 1, label: "Nội dung & Độ ưu tiên", icon: FileText },
  { id: 2, label: "Đối tượng nhận", icon: Users },
  { id: 3, label: "Lịch hiển thị & Xác nhận", icon: Calendar },
  { id: 4, label: "Xác nhận tạo bản nháp", icon: CheckCircle2 },
] as const;

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function buildStructuredBodyJson(plainText: string) {
  const lines = plainText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Nội dung thông báo." }],
        },
      ],
    };
  }

  return {
    type: "doc",
    content: lines.map((line) => ({
      type: "paragraph",
      content: [{ type: "text", text: line }],
    })),
  };
}

export function AnnouncementWizard({
  factories,
  departments,
  totalActiveEmployees,
  availableDocuments = [],
}: AnnouncementWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<number>(1);

  // Step 1 state
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [priority, setPriority] = useState<PriorityValue>("NORMAL");
  const [ownerDepartmentId, setOwnerDepartmentId] = useState<string>("");
  const [linkedDocumentId, setLinkedDocumentId] = useState<string>("");
  const [bodyText, setBodyText] = useState("");

  // Step 2 state
  const [targets, setTargets] = useState<TargetDraft[]>([
    { scopeType: "COMPANY", scopeId: null, label: "Toàn công ty" },
  ]);
  const [selectedScopeType, setSelectedScopeType] =
    useState<ScopeTypeValue>("FACTORY");
  const [selectedScopeId, setSelectedScopeId] = useState<string>(
    factories[0]?.id ?? "",
  );
  const [estimatedCount, setEstimatedCount] = useState<number | null>(null);

  // Step 3 state
  const [displayFrom, setDisplayFrom] = useState<string>(() =>
    toLocalDateTimeInputValue(new Date()),
  );
  const [displayUntil, setDisplayUntil] = useState<string>("");
  const [isPinned, setIsPinned] = useState(false);
  const [requiresAck, setRequiresAck] = useState(false);

  // Submission state
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleScopeTypeChange(nextType: ScopeTypeValue) {
    setSelectedScopeType(nextType);
    if (nextType === "FACTORY") {
      setSelectedScopeId(factories[0]?.id ?? "");
    } else if (nextType === "DEPARTMENT") {
      setSelectedScopeId(departments[0]?.id ?? "");
    } else {
      setSelectedScopeId("");
    }
  }

  function handleAddTarget() {
    setErrorMessage(null);
    if (selectedScopeType === "COMPANY") {
      if (targets.some((t) => t.scopeType === "COMPANY")) {
        return;
      }
      setTargets([
        ...targets,
        { scopeType: "COMPANY", scopeId: null, label: "Toàn công ty" },
      ]);
      setEstimatedCount(null);
      return;
    }

    if (!selectedScopeId) {
      setErrorMessage("Vui lòng chọn đơn vị cụ thể trước khi thêm.");
      return;
    }

    const exists = targets.some(
      (t) =>
        t.scopeType === selectedScopeType && t.scopeId === selectedScopeId,
    );
    if (exists) {
      return;
    }

    const sourceList =
      selectedScopeType === "FACTORY" ? factories : departments;
    const found = sourceList.find((item) => item.id === selectedScopeId);
    if (!found) return;

    const prefix =
      selectedScopeType === "FACTORY" ? "Nhà máy" : "Phòng ban";
    setTargets([
      ...targets,
      {
        scopeType: selectedScopeType,
        scopeId: found.id,
        label: `${prefix}: ${found.name} (${found.code})`,
      },
    ]);
    setEstimatedCount(null);
  }

  function handleRemoveTarget(index: number) {
    setTargets(targets.filter((_, i) => i !== index));
    setEstimatedCount(null);
  }

  function handleEstimateRecipients() {
    if (targets.length === 0) {
      setEstimatedCount(0);
      return;
    }
    if (targets.some((t) => t.scopeType === "COMPANY")) {
      setEstimatedCount(totalActiveEmployees);
      return;
    }

    let sum = 0;
    for (const target of targets) {
      if (target.scopeType === "FACTORY" && target.scopeId) {
        const f = factories.find((item) => item.id === target.scopeId);
        sum += f?.activeCount ?? 0;
      } else if (target.scopeType === "DEPARTMENT" && target.scopeId) {
        const d = departments.find((item) => item.id === target.scopeId);
        sum += d?.activeCount ?? 0;
      }
    }
    setEstimatedCount(Math.min(sum, totalActiveEmployees));
  }

  function validateStep(currentStep: number): boolean {
    setErrorMessage(null);
    if (currentStep === 1) {
      if (title.trim().length < 3) {
        setErrorMessage("Tiêu đề thông báo cần ít nhất 3 ký tự.");
        return false;
      }
      if (summary.trim().length < 3) {
        setErrorMessage("Tóm tắt ngắn cần ít nhất 3 ký tự.");
        return false;
      }
      if (bodyText.trim().length < 3) {
        setErrorMessage("Vui lòng nhập nội dung chi tiết cho thông báo.");
        return false;
      }
    }
    if (currentStep === 2) {
      if (targets.length === 0) {
        setErrorMessage("Cần chọn ít nhất một đối tượng nhận thông báo.");
        return false;
      }
    }
    if (currentStep === 3) {
      if (!displayFrom) {
        setErrorMessage("Vui lòng chọn thời gian bắt đầu hiển thị.");
        return false;
      }
      if (displayUntil && new Date(displayUntil) <= new Date(displayFrom)) {
        setErrorMessage(
          "Thời gian kết thúc hiển thị phải sau thời gian bắt đầu.",
        );
        return false;
      }
    }
    return true;
  }

  function handleNext() {
    if (!validateStep(step)) return;
    setStep((prev) => Math.min(4, prev + 1));
  }

  function handleBack() {
    setErrorMessage(null);
    setStep((prev) => Math.max(1, prev - 1));
  }

  async function handleSubmit() {
    if (!validateStep(1) || !validateStep(2) || !validateStep(3)) {
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const payload = {
        title: title.trim(),
        summary: summary.trim(),
        bodyJson: buildStructuredBodyJson(bodyText),
        priority,
        ownerDepartmentId: ownerDepartmentId || null,
        linkedDocumentId: linkedDocumentId || null,
        displayFrom: new Date(displayFrom).toISOString(),
        displayUntil: displayUntil ? new Date(displayUntil).toISOString() : null,
        isPinned,
        requiresAck,
        targets: targets.map((t) => ({
          scopeType: t.scopeType,
          scopeId: t.scopeId,
        })),
      };

      const res = await fetch("/api/v1/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMessage(
          json?.error?.message ||
            "Không thể tạo bản nháp thông báo. Vui lòng kiểm tra lại dữ liệu.",
        );
        setSubmitting(false);
        return;
      }

      router.push("/admin/announcements");
      router.refresh();
    } catch {
      setErrorMessage("Lỗi kết nối máy chủ. Vui lòng thử lại.");
      setSubmitting(false);
    }
  }

  const ownerDeptName =
    departments.find((d) => d.id === ownerDepartmentId)?.name ?? "Toàn công ty";

  return (
    <div className="space-y-5">
      {/* 4-Step Industrial Clarity Stepper */}
      <nav aria-label="Tiến trình tạo thông báo" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const isCurrent = step === s.id;
            const isCompleted = step > s.id;
            return (
              <li
                key={s.id}
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  isCurrent
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                    : isCompleted
                      ? "border-[var(--status-effective-border)] bg-[var(--status-effective-bg)] text-[var(--status-effective-fg)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]"
                }`}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current font-mono text-[11px]">
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    s.id
                  )}
                </span>
                <span className="flex items-center gap-1.5 leading-tight">
                  <Icon className="hidden h-3.5 w-3.5 shrink-0 sm:inline" aria-hidden="true" />
                  <span>{s.label}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] px-4 py-3 text-sm font-medium text-[var(--status-urgent-fg)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {/* Step Content Card */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs sm:p-6">
        {step === 1 ? (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Bước 1: Nội dung &amp; Độ ưu tiên
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="ann-title"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Tiêu đề thông báo <span className="text-[var(--status-urgent-fg)]">*</span>
              </label>
              <input
                id="ann-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Lịch bảo trì hệ thống điện Nhà máy 1 cuối tuần"
                className="min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="ann-priority"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Độ ưu tiên
                </label>
                <select
                  id="ann-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityValue)}
                  className="min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-none"
                >
                  <option value="NORMAL">Thông thường (NORMAL)</option>
                  <option value="IMPORTANT">Quan trọng (IMPORTANT)</option>
                  <option value="URGENT">Khẩn cấp (URGENT)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ann-dept"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Bộ phận ban hành
                </label>
                <select
                  id="ann-dept"
                  value={ownerDepartmentId}
                  onChange={(e) => setOwnerDepartmentId(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-none"
                >
                  <option value="">Toàn công ty</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ann-summary"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Tóm tắt ngắn <span className="text-[var(--status-urgent-fg)]">*</span>
              </label>
              <textarea
                id="ann-summary"
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Tóm tắt nội dung chính hiển thị trên thẻ thông báo..."
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ann-linked-doc"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Đính kèm tệp PDF / Công văn (hiển thị trực tiếp trong thông báo)
              </label>
              <select
                id="ann-linked-doc"
                value={linkedDocumentId}
                onChange={(e) => setLinkedDocumentId(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-none"
              >
                <option value="">Không đính kèm tệp</option>
                {availableDocuments.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.code} — {doc.title}
                    {doc.fileName ? ` (${doc.fileName})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="ann-body"
                className="block text-xs font-semibold text-[var(--text-secondary)]"
              >
                Nội dung chi tiết <span className="text-[var(--status-urgent-fg)]">*</span>
              </label>
              <textarea
                id="ann-body"
                rows={6}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="Nhập từng đoạn nội dung (mỗi dòng sẽ được lưu thành một đoạn văn bản cấu trúc an toàn)..."
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-none"
              />
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Bước 2: Đối tượng nhận &amp; Ước tính số người nhận
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Chọn phạm vi tổ chức nhận thông báo. Hệ thống chỉ cho phép gửi trong phạm vi quyền quản trị của bạn.
            </p>

            <div className="grid grid-cols-1 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 sm:grid-cols-3">
              <div className="space-y-1">
                <label
                  htmlFor="scope-type"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Loại phạm vi
                </label>
                <select
                  id="scope-type"
                  value={selectedScopeType}
                  onChange={(e) =>
                    handleScopeTypeChange(e.target.value as ScopeTypeValue)
                  }
                  className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                >
                  <option value="COMPANY">Toàn công ty</option>
                  <option value="FACTORY">Theo Nhà máy</option>
                  <option value="DEPARTMENT">Theo Phòng ban</option>
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="scope-id"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Đơn vị cụ thể
                </label>
                {selectedScopeType === "COMPANY" ? (
                  <input
                    id="scope-id"
                    type="text"
                    disabled
                    value="Tất cả nhân sự đang làm việc"
                    className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-muted)]"
                  />
                ) : (
                  <select
                    id="scope-id"
                    value={selectedScopeId}
                    onChange={(e) => setSelectedScopeId(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  >
                    {(selectedScopeType === "FACTORY"
                      ? factories
                      : departments
                    ).map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name} ({opt.code})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleAddTarget}
                  className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Thêm đối tượng</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Danh sách quy tắc đối tượng ({targets.length})
              </p>
              {targets.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[var(--border-strong)] px-4 py-3 text-xs text-[var(--text-muted)]">
                  Chưa có đối tượng nhận nào được chọn.
                </p>
              ) : (
                <ul className="space-y-2">
                  {targets.map((t, idx) => (
                    <li
                      key={`${t.scopeType}-${t.scopeId ?? "all"}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-medium text-[var(--text-primary)]">
                        {t.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTarget(idx)}
                        aria-label={`Xóa ${t.label}`}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--status-urgent-bg)] hover:text-[var(--status-urgent-fg)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-col gap-3 rounded-lg border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[var(--status-info-fg)]">
                  Ước tính quy mô phát hành
                </p>
                <p className="font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {estimatedCount !== null
                    ? `${estimatedCount} nhân sự đang hoạt động`
                    : "Nhấn nút bên phải để ước tính số người nhận"}
                </p>
              </div>

              <button
                type="button"
                onClick={handleEstimateRecipients}
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--brand-action)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--brand-action)] hover:bg-[var(--brand-action)] hover:text-white"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>Ước tính số người nhận</span>
              </button>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Bước 3: Lịch hiển thị &amp; Yêu cầu xác nhận
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="display-from"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Hiển thị từ <span className="text-[var(--status-urgent-fg)]">*</span>
                </label>
                <input
                  id="display-from"
                  type="datetime-local"
                  value={displayFrom}
                  onChange={(e) => setDisplayFrom(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="display-until"
                  className="block text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Hiển thị đến (tùy chọn)
                </label>
                <input
                  id="display-until"
                  type="datetime-local"
                  value={displayUntil}
                  onChange={(e) => setDisplayUntil(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/50 p-3.5">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)]"
                />
                <span className="space-y-0.5">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    <Pin className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                    <span>Ghim lên đầu danh sách thông báo</span>
                  </span>
                  <span className="block text-xs text-[var(--text-secondary)]">
                    Thông báo được ghim sẽ luôn hiển thị ở vị trí đầu tiên trên Cổng nhân viên.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/50 p-3.5">
                <input
                  type="checkbox"
                  checked={requiresAck}
                  onChange={(e) => setRequiresAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)]"
                />
                <span className="space-y-0.5">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-warning-fg)]" aria-hidden="true" />
                    <span>Yêu cầu nhân viên xác nhận đã đọc</span>
                  </span>
                  <span className="block text-xs text-[var(--text-secondary)]">
                    Hiển thị nhãn &ldquo;Cần xác nhận&rdquo; để theo dõi tiến độ tiếp nhận thông báo quan trọng.
                  </span>
                </span>
              </label>
            </div>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Bước 4: Xác nhận tạo bản nháp thông báo
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Kiểm tra lại thông tin trước khi lưu bản nháp. Sau khi tạo, thông báo sẽ ở trạng thái{" "}
              <span className="font-mono font-semibold text-[var(--text-primary)]">DRAFT</span>{" "}
              và cần được phê duyệt trước khi xuất bản.
            </p>

            <dl className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/40 text-sm">
              <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
                <dt className="text-xs font-semibold text-[var(--text-muted)]">
                  Tiêu đề
                </dt>
                <dd className="font-semibold text-[var(--text-primary)] sm:col-span-2">
                  {title}
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
                <dt className="text-xs font-semibold text-[var(--text-muted)]">
                  Độ ưu tiên &amp; Bộ phận
                </dt>
                <dd className="flex flex-wrap items-center gap-2 sm:col-span-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-primary)]">
                    {priority === "URGENT" ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-[var(--status-urgent-fg)]" aria-hidden="true" />
                    ) : priority === "IMPORTANT" ? (
                      <AlertCircle className="h-3.5 w-3.5 text-[var(--status-warning-fg)]" aria-hidden="true" />
                    ) : (
                      <Bell className="h-3.5 w-3.5 text-[var(--status-info-fg)]" aria-hidden="true" />
                    )}
                    <span>{priority}</span>
                  </span>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {ownerDeptName}
                  </span>
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
                <dt className="text-xs font-semibold text-[var(--text-muted)]">
                  Đối tượng nhận ({targets.length})
                </dt>
                <dd className="space-y-1 sm:col-span-2">
                  {targets.map((t, i) => (
                    <span
                      key={i}
                      className="mr-1.5 inline-block rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)]"
                    >
                      {t.label}
                    </span>
                  ))}
                  {estimatedCount !== null ? (
                    <p className="pt-1 font-mono text-xs text-[var(--text-muted)]">
                      Ước tính: {estimatedCount} nhân sự
                    </p>
                  ) : null}
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3">
                <dt className="text-xs font-semibold text-[var(--text-muted)]">
                  Lịch hiển thị &amp; Tùy chọn
                </dt>
                <dd className="space-y-1 text-xs text-[var(--text-secondary)] sm:col-span-2">
                  <p className="font-mono">
                    Từ: {displayFrom.replace("T", " ")}
                    {displayUntil
                      ? ` → Đến: ${displayUntil.replace("T", " ")}`
                      : " (Không giới hạn ngày kết thúc)"}
                  </p>
                  <p>
                    Ghim đầu trang: <strong>{isPinned ? "Có" : "Không"}</strong> · Yêu cầu xác nhận:{" "}
                    <strong>{requiresAck ? "Có" : "Không"}</strong>
                  </p>
                </dd>
              </div>
            </dl>
          </div>
        ) : null}

        {/* Wizard Footer Controls */}
        <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
          {step > 1 ? (
            <button
              type="button"
              onClick={handleBack}
              disabled={submitting}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại</span>
            </button>
          ) : (
            <span />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)]"
            >
              <span>Tiếp tục</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg bg-[var(--brand-primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Tạo bản nháp thông báo</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
