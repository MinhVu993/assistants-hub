"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  RefreshCw,
  Search,
  Upload,
  Users,
  X,
} from "lucide-react";
import type { AdminUserListItem, ListUsersResult } from "@/modules/users/user.service";
import type { CsvPreviewResult } from "@/modules/users/csv-import.service";

interface UsersAdminClientProps {
  canImport: boolean;
  currentUserName: string;
}

const SAMPLE_CSV_HEADER =
  "employeeCode,fullName,email,factoryCode,divisionCode,departmentCode,sectionCode,lineCode,positionName,employmentStatus";

const STATUS_BADGE_MAP: Record<
  AdminUserListItem["status"],
  { label: string; className: string }
> = {
  ACTIVE: {
    label: "Đang hoạt động",
    className:
      "border-[var(--status-effective-border)] bg-[var(--status-effective-bg)] text-[var(--status-effective-fg)]",
  },
  INACTIVE: {
    label: "Ngừng hoạt động",
    className:
      "border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]",
  },
  LOCKED: {
    label: "Đã khóa",
    className:
      "border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] text-[var(--status-urgent-fg)]",
  },
};

export function UsersAdminClient({
  canImport,
  currentUserName,
}: UsersAdminClientProps) {
  const [data, setData] = useState<ListUsersResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Query state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("");
  const [factoryCode, setFactoryCode] = useState<string>("");
  const [departmentCode, setDepartmentCode] = useState<string>("");
  const [sortBy, setSortBy] = useState<"createdAt" | "employeeCode" | "displayName" | "status">(
    "createdAt",
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // CSV Import panel state
  const [showImportPanel, setShowImportPanel] = useState(false);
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

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        sortBy,
        sortOrder,
      });
      if (search) params.set("search", search);
      if (status) params.set("status", status);
      if (factoryCode) params.set("factoryCode", factoryCode);
      if (departmentCode) params.set("departmentCode", departmentCode);

      const res = await fetch(`/api/v1/admin/users?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Không thể tải danh sách nhân sự.");
      }
      setData(json.data as ListUsersResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi khi tải dữ liệu.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, status, factoryCode, departmentCode, sortBy, sortOrder]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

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
      await fetchUsers();
    } catch (err) {
      setCommitError(err instanceof Error ? err.message : "Lỗi import CSV.");
    } finally {
      setCommitLoading(false);
    }
  };

  const resetImportPanel = () => {
    setShowImportPanel(false);
    setPreviewError(null);
    setCommitError(null);
  };

  const totalItems = data?.pagination.totalItems ?? 0;
  const totalPages = data?.pagination.totalPages ?? 0;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Bar */}
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] px-3 py-1.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Cổng thông tin
            </Link>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Quản lý nhân sự & Cơ cấu tổ chức
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                Quản trị viên: {currentUserName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void fetchUsers()}
              className="inline-flex items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Làm mới
            </button>
            {canImport && (
              <button
                type="button"
                onClick={() => setShowImportPanel((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--brand-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--brand-primary-hover)]"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Import CSV nhân sự
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        {/* 2-Step CSV Import Panel */}
        {canImport && showImportPanel && (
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
                onClick={resetImportPanel}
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
                    Tổng xử lý: {commitSuccess.totalRows} dòng ({commitSuccess.createdCount}{" "}
                    tạo mới, {commitSuccess.updatedCount} cập nhật). Mã đồng bộ:{" "}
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
        )}

        {/* Filters & Search Bar */}
        <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <form
            onSubmit={handleSearchSubmit}
            className="grid grid-cols-1 gap-3 md:grid-cols-12"
          >
            <div className="relative md:col-span-4">
              <Search
                className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm theo mã NV, họ tên, email..."
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] focus:border-[var(--brand-action)] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Lọc theo nhà máy"
                value={factoryCode}
                onChange={(e) => {
                  setFactoryCode(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Tất cả nhà máy</option>
                {data?.orgOptions.factories.map((f) => (
                  <option key={f.code} value={f.code}>
                    {f.code} - {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Lọc theo phòng ban"
                value={departmentCode}
                onChange={(e) => {
                  setDepartmentCode(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Tất cả phòng ban</option>
                {data?.orgOptions.departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code} - {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Lọc theo trạng thái"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="INACTIVE">Ngừng hoạt động</option>
                <option value="LOCKED">Đã khóa</option>
              </select>
            </div>

            <div className="flex gap-2 md:col-span-2">
              <button
                type="submit"
                className="w-full rounded-md bg-[var(--brand-action)] px-3 py-2 text-sm font-medium text-white hover:bg-[var(--brand-action-hover)]"
              >
                Tìm kiếm
              </button>
            </div>
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>
                Tổng cộng: <strong className="text-[var(--text-primary)]">{totalItems}</strong>{" "}
                tài khoản
              </span>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5">
                Sắp xếp:
                <select
                  value={`${sortBy}:${sortOrder}`}
                  onChange={(e) => {
                    const [field, order] = e.target.value.split(":") as [
                      "createdAt" | "employeeCode" | "displayName" | "status",
                      "asc" | "desc",
                    ];
                    setSortBy(field);
                    setSortOrder(order);
                    setPage(1);
                  }}
                  className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
                >
                  <option value="createdAt:desc">Mới nhất</option>
                  <option value="employeeCode:asc">Mã NV (A-Z)</option>
                  <option value="displayName:asc">Họ tên (A-Z)</option>
                  <option value="status:asc">Trạng thái</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5">
                Hiển thị:
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
                >
                  <option value={20}>20 / trang</option>
                  <option value={30}>30 / trang</option>
                  <option value={50}>50 / trang</option>
                </select>
              </label>
            </div>
          </div>
        </section>

        {/* Data Table with Loading Skeleton / Error + Retry / Empty State */}
        <section className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {error ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <AlertCircle
                className="h-8 w-8 text-[var(--status-urgent-fg)]"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                Không thể tải danh sách nhân sự
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{error}</p>
              <button
                type="button"
                onClick={() => void fetchUsers()}
                className="mt-4 inline-flex items-center gap-2 rounded-md bg-[var(--brand-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--brand-primary-hover)]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Thử lại
              </button>
            </div>
          ) : loading ? (
            <div className="divide-y divide-[var(--border-subtle)] p-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="grid animate-pulse grid-cols-12 items-center gap-4 py-3.5"
                >
                  <div className="col-span-2 h-4 rounded bg-slate-200" />
                  <div className="col-span-3 h-4 rounded bg-slate-200" />
                  <div className="col-span-3 h-4 rounded bg-slate-200" />
                  <div className="col-span-2 h-4 rounded bg-slate-200" />
                  <div className="col-span-2 h-5 rounded bg-slate-200" />
                </div>
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <Building2 className="h-8 w-8 text-[var(--text-muted)]" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                Không tìm thấy nhân sự phù hợp
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Thử thay đổi bộ lọc tìm kiếm hoặc import danh sách nhân sự mới bằng CSV.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    <th className="px-4 py-3">Mã NV</th>
                    <th className="px-4 py-3">Họ và tên</th>
                    <th className="px-4 py-3">Đơn vị (Nhà máy / Phòng ban)</th>
                    <th className="px-4 py-3">Chức danh</th>
                    <th className="px-4 py-3">Vai trò</th>
                    <th className="px-4 py-3">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {data.items.map((item) => {
                    const badge = STATUS_BADGE_MAP[item.status];
                    const orgParts = [
                      item.profile?.factory?.name,
                      item.profile?.department?.name,
                      item.profile?.section?.name,
                      item.profile?.line?.name,
                    ].filter(Boolean);

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[var(--bg-surface-subtle)]/60"
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-[var(--text-primary)]">
                          {item.employeeCode ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[var(--text-primary)]">
                            {item.profile?.fullName ?? item.displayName}
                          </div>
                          {item.email && (
                            <div className="text-xs text-[var(--text-muted)]">
                              {item.email}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                          {orgParts.length > 0 ? orgParts.join(" / ") : "Chưa gán đơn vị"}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                          {item.profile?.positionName ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {item.roles.length > 0 ? (
                              item.roles.map((role) => (
                                <span
                                  key={role}
                                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]"
                                >
                                  {role}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-[var(--text-muted)]">—</span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded border px-2 py-0.5 text-xs font-medium ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {data && totalPages > 0 && (
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/50 px-4 py-3 text-xs text-[var(--text-secondary)]">
              <span>
                Trang <strong>{page}</strong> / {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Trước
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-40"
                >
                  Sau
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
