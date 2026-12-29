"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Upload,
  X,
} from "lucide-react";
import type { CsvPreviewResult } from "@/modules/users/csv-import.service";

interface CsvImportPanelProps {
  onClose: () => void;
  onImportSuccess: () => Promise<void> | void;
}

const SAMPLE_CSV_HEADER =
  "employeeCode,fullName,email,factoryCode,divisionCode,departmentCode,sectionCode,lineCode,positionName,employmentStatus";

export function CsvImportPanel({
  onClose,
  onImportSuccess,
}: CsvImportPanelProps) {
  const [csvText, setCsvText] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<CsvPreviewResult | null>(null);
  const [commitLoading, setCommitLoading] = useState(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [commitSuccess, setCommitSuccess] = useState<{
    syncLogId: string;
    totalRows: number;
    createdCount: number;
    updatedCount: number;
  } | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setPreviewResult(null);
    setPreviewError(null);
    setCommitSuccess(null);
  };

  const handlePreviewCsv = async () => {
    if (!csvText.trim()) {
      setPreviewError("Vui lòng dán nội dung CSV hoặc chọn tệp .csv trước khi kiểm tra.");
      return;
    }
    setPreviewLoading(true);
    setPreviewError(null);
    setCommitError(null);
    setCommitSuccess(null);

    try {
      const res = await fetch("/api/v1/admin/users/import/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Không thể kiểm tra tệp CSV.");
      }
      setPreviewResult(json.data as CsvPreviewResult);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : "Lỗi kiểm tra CSV.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCommitCsv = async () => {
    if (!previewResult || previewResult.validRows.length === 0) return;

    setCommitLoading(true);
    setCommitError(null);
    try {
      const res = await fetch("/api/v1/admin/users/import/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: previewResult.validRows }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Không thể hoàn tất import nhân sự.");
      }
      setCommitSuccess(json.data);
      setPreviewResult(null);
      setCsvText("");
      await onImportSuccess();
    } catch (err) {
      setCommitError(err instanceof Error ? err.message : "Lỗi import CSV.");
    } finally {
      setCommitLoading(false);
    }
  };

  return (
    <section
      aria-label="Import nhân sự từ CSV"
      className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-xs"
    >
      <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet
            className="h-5 w-5 text-[var(--brand-primary)]"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Import nhân sự bằng CSV (2 bước)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Bước 1: Dán/Tải CSV & Xem trước lỗi &rarr; Bước 2: Xác nhận Import
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
          aria-label="Đóng bảng import CSV"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {commitSuccess && (
        <div className="mb-4 flex items-start gap-3 rounded-md border border-[var(--status-effective-border)] bg-[var(--status-effective-bg)] p-4 text-sm text-[var(--status-effective-fg)]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Import nhân sự thành công</p>
            <p className="mt-0.5 text-xs">
              Tổng xử lý: {commitSuccess.totalRows} dòng ({commitSuccess.createdCount} tạo
              mới, {commitSuccess.updatedCount} cập nhật). Mã đồng bộ:{" "}
              <code>{commitSuccess.syncLogId}</code>
            </p>
          </div>
        </div>
      )}

      {/* Step 1 */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            Bước 1: Dán/Tải CSV & Xem trước lỗi
          </span>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-slate-200">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Chọn tệp .csv
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </label>
        </div>

        <p className="text-xs text-[var(--text-muted)]">
          Cột chuẩn: <code className="break-all">{SAMPLE_CSV_HEADER}</code>
        </p>

        <textarea
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder={`${SAMPLE_CSV_HEADER}\nNV0101,Nguyễn Văn A,a@company.local,FAC-01,DIV-01,DEPT-01,SEC-01,LINE-01,Công nhân,ACTIVE`}
          className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-none"
        />

        {previewError && (
          <div className="flex items-center gap-2 rounded-md border border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] px-3 py-2 text-xs text-[var(--status-urgent-fg)]">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {previewError}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={previewLoading}
            onClick={() => void handlePreviewCsv()}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--brand-action)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--brand-action-hover)] disabled:opacity-50"
          >
            {previewLoading ? "Đang kiểm tra..." : "Kiểm tra & Xem trước"}
          </button>
        </div>
      </div>

      {/* Step 2: Preview Results & Commit */}
      {previewResult && (
        <div className="mt-6 space-y-4 border-t border-[var(--border-subtle)] pt-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              Bước 2: Xác nhận Import
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              Tổng số dòng đọc được: {previewResult.totalRows}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-[var(--status-effective-border)] bg-[var(--status-effective-bg)] p-3">
              <p className="text-xs text-[var(--status-effective-fg)]">Tạo mới (CREATE)</p>
              <p className="mt-1 text-xl font-semibold text-[var(--status-effective-fg)]">
                {previewResult.summary.createCount}
              </p>
            </div>
            <div className="rounded-md border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-3">
              <p className="text-xs text-[var(--status-info-fg)]">Cập nhật (UPDATE)</p>
              <p className="mt-1 text-xl font-semibold text-[var(--status-info-fg)]">
                {previewResult.summary.updateCount}
              </p>
            </div>
            <div className="rounded-md border border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] p-3">
              <p className="text-xs text-[var(--status-urgent-fg)]">Dòng lỗi (ERROR)</p>
              <p className="mt-1 text-xl font-semibold text-[var(--status-urgent-fg)]">
                {previewResult.summary.errorCount}
              </p>
            </div>
          </div>

          {previewResult.errorRows.length > 0 && (
            <div className="rounded-md border border-[var(--status-urgent-border)] bg-[var(--bg-surface)]">
              <div className="border-b border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] px-3 py-2 text-xs font-semibold text-[var(--status-urgent-fg)]">
                Danh sách dòng lỗi ({previewResult.errorRows.length}) — Các dòng này sẽ bị
                bỏ qua
              </div>
              <ul className="max-h-48 divide-y divide-[var(--border-subtle)] overflow-y-auto text-xs">
                {previewResult.errorRows.map((errRow) => (
                  <li key={errRow.rowNumber} className="px-3 py-2">
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      Dòng {errRow.rowNumber}
                    </span>{" "}
                    ({errRow.employeeCode || "Chưa có mã"}):{" "}
                    <span className="text-[var(--status-urgent-fg)]">
                      {errRow.errors.join(" ")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {commitError && (
            <div className="flex items-center gap-2 rounded-md border border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] px-3 py-2 text-xs text-[var(--status-urgent-fg)]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {commitError}
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setPreviewResult(null)}
              className="rounded-md border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
            >
              Hủy xem trước
            </button>
            <button
              type="button"
              disabled={commitLoading || previewResult.validRows.length === 0}
              onClick={() => void handleCommitCsv()}
              className="inline-flex items-center gap-2 rounded-md bg-[var(--brand-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
            >
              {commitLoading
                ? "Đang import..."
                : `Xác nhận Import (${previewResult.validRows.length} dòng hợp lệ)`}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
