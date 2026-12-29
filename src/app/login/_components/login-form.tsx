"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BadgeCheck,
  KeyRound,
  Loader2,
  LogIn,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";

interface LoginFormProps {
  isMockEnabled: boolean;
  isOidcConfigured: boolean;
}

type LoginTab = "employee_code" | "oidc";

interface DevAccount {
  employeeCode: string;
  label: string;
  role: string;
}

const DEV_QUICK_ACCOUNTS: DevAccount[] = [
  { employeeCode: "DEMO-0001", label: "IT Admin", role: "Quản trị Hệ thống IT" },
  { employeeCode: "DEMO-0002", label: "HR Admin", role: "Quản trị Nhân sự" },
  { employeeCode: "DEMO-0003", label: "Giám đốc NM1", role: "Giám đốc Nhà máy 1" },
  { employeeCode: "DEMO-0005", label: "Trưởng phòng", role: "Trưởng phòng CNC" },
  { employeeCode: "DEMO-0011", label: "Công nhân", role: "Công nhân sản xuất" },
];

export function LoginForm({ isMockEnabled, isOidcConfigured }: LoginFormProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<LoginTab>("employee_code");
  const [employeeCode, setEmployeeCode] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function submitLogin(payload: Record<string, unknown>) {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await response.json().catch(() => null)) as {
        data?: { user?: { displayName?: string } };
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        const message =
          body?.error?.message ?? "Đăng nhập không thành công. Vui lòng kiểm tra lại thông tin.";
        setErrorMessage(message);
        return;
      }

      const displayName = body?.data?.user?.displayName ?? "Nhân viên";
      toast.success(`Chào mừng ${displayName}`);
      router.push("/");
      router.refresh();
    } catch {
      setErrorMessage("Không thể kết nối tới máy chủ. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleEmployeeCodeSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitLogin({
      provider: "employee_code",
      employeeCode,
      verificationCode,
    });
  }

  function handleOidcSubmit() {
    void submitLogin({ provider: "oidc" });
  }

  function handleMockQuickLogin(code: string) {
    void submitLogin({ provider: "mock", employeeCode: code });
  }

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Phương thức đăng nhập"
        className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--bg-surface-subtle)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "employee_code"}
          onClick={() => {
            setActiveTab("employee_code");
            setErrorMessage(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
            activeTab === "employee_code"
              ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] shadow-xs"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <BadgeCheck className="h-4 w-4" aria-hidden="true" />
          <span>Mã nhân viên</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "oidc"}
          onClick={() => {
            setActiveTab("oidc");
            setErrorMessage(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
            activeTab === "oidc"
              ? "bg-[var(--bg-surface)] text-[var(--brand-primary)] shadow-xs"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          <span>Đăng nhập SSO</span>
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] p-3 text-sm text-[var(--status-urgent-fg)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {activeTab === "employee_code" ? (
        <form onSubmit={handleEmployeeCodeSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="employeeCode"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Mã nhân viên
            </label>
            <input
              id="employeeCode"
              name="employeeCode"
              type="text"
              autoComplete="username"
              required
              value={employeeCode}
              onChange={(e) => setEmployeeCode(e.target.value)}
              placeholder="Ví dụ: DEMO-0001"
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-action)]/20"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="verificationCode"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Mã xác thực
            </label>
            <input
              id="verificationCode"
              name="verificationCode"
              type="password"
              autoComplete="current-password"
              required
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value)}
              placeholder="Nhập mã xác thực cá nhân"
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-action)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-action)]/20"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogIn className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isSubmitting ? "Đang xác thực..." : "Đăng nhập"}</span>
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Dành cho nhân viên văn phòng và cấp quản lý sử dụng tài khoản đăng nhập tập trung
            (SSO/OIDC) của doanh nghiệp.
          </p>

          {!isOidcConfigured && (
            <div className="flex items-start gap-2.5 rounded-lg border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning-fg)]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Kết nối SSO doanh nghiệp chưa được cấu hình trên môi trường này. Vui lòng sử dụng
                tab Mã nhân viên hoặc liên hệ Bộ phận IT.
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleOidcSubmit}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-action)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-action-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Tiếp tục với SSO doanh nghiệp</span>
          </button>
        </div>
      )}

      {isMockEnabled && (
        <div className="border-t border-[var(--border-subtle)] pt-4">
          <div className="mb-2.5 flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[var(--status-warning-fg)]" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--status-warning-fg)]">
              Dev Quick-Login (Chỉ môi trường phát triển)
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {DEV_QUICK_ACCOUNTS.map((account) => (
              <button
                key={account.employeeCode}
                type="button"
                disabled={isSubmitting}
                onClick={() => handleMockQuickLogin(account.employeeCode)}
                className="flex flex-col items-start rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-left transition-colors hover:border-[var(--brand-action)] hover:bg-[var(--status-info-bg)] disabled:opacity-60"
              >
                <span className="font-mono text-xs font-semibold text-[var(--brand-primary)]">
                  {account.employeeCode} — {account.label}
                </span>
                <span className="text-xs text-[var(--text-muted)]">{account.role}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
