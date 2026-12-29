"use client";

import { useState } from "react";
import { Loader2, Pencil, X } from "lucide-react";
import { toast } from "sonner";

const AVAILABLE_ROLES = [
  "EMPLOYEE",
  "LINE_LEADER",
  "SECTION_SUPERVISOR",
  "DEPT_MANAGER",
  "FACTORY_DIRECTOR",
  "HR_ADMIN",
  "IT_ADMIN",
  "EHS_OFFICER",
  "CONTENT_EDITOR",
  "AUDITOR",
] as const;

export interface EditUserButtonProps {
  userId: string;
  employeeCode: string | null;
  displayName: string;
  status: "ACTIVE" | "INACTIVE" | "LOCKED";
  positionName: string | null;
  roles: string[];
  onSaved: () => void;
}

export function EditUserButton({
  userId,
  employeeCode,
  displayName: initialName,
  status: initialStatus,
  positionName: initialPosition,
  roles: initialRoles,
  onSaved,
}: EditUserButtonProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [displayName, setDisplayName] = useState(initialName);
  const [status, setStatus] = useState(initialStatus);
  const [positionName, setPositionName] = useState(initialPosition ?? "");
  const [selectedRoles, setSelectedRoles] = useState<string[]>(initialRoles);

  function toggleRole(role: string) {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (selectedRoles.length === 0) {
      toast.error("Tài khoản phải có ít nhất 1 vai trò.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/users/${encodeURIComponent(userId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          status,
          positionName: positionName.trim() || null,
          roleCodes: selectedRoles,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(json?.error?.message || "Không thể cập nhật người dùng.");
        setSaving(false);
        return;
      }
      toast.success(`Đã cập nhật tài khoản ${employeeCode ?? displayName}.`);
      setOpen(false);
      onSaved();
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
        className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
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
                  {employeeCode ?? userId}
                </p>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  Chỉnh sửa tài khoản nhân viên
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
                  Họ và tên hiển thị
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Chức danh
                  </label>
                  <input
                    type="text"
                    value={positionName}
                    onChange={(e) => setPositionName(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Trạng thái
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "ACTIVE" | "INACTIVE" | "LOCKED")}
                    className="min-h-[40px] w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
                  >
                    <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
                    <option value="INACTIVE">Ngừng hoạt động (INACTIVE)</option>
                    <option value="LOCKED">Đang khóa (LOCKED)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Vai trò (RBAC)
                </span>
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  {AVAILABLE_ROLES.map((role) => (
                    <label
                      key={role}
                      className="inline-flex cursor-pointer items-center gap-2 font-mono text-xs text-[var(--text-primary)]"
                    >
                      <input
                        type="checkbox"
                        checked={selectedRoles.includes(role)}
                        onChange={() => toggleRole(role)}
                        className="h-4 w-4"
                      />
                      <span>{role}</span>
                    </label>
                  ))}
                </div>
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
