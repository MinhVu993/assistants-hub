import { Building2, ShieldCheck } from "lucide-react";
import { getEnv } from "@/server/env";
import { LoginForm } from "./_components/login-form";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const env = getEnv();
  const isMockEnabled = env.AUTH_PROVIDER === "mock" && env.NODE_ENV !== "production";
  const isOidcConfigured = Boolean(env.AUTH_ISSUER_URL && env.AUTH_CLIENT_ID);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-8 sm:px-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white shadow-sm">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            Cổng Thông Tin Nội Bộ Nhà Máy
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            Đăng nhập để xem thông báo chính thức, quy định và tài liệu công việc.
          </p>
        </div>

        <section
          aria-label="Biểu mẫu đăng nhập"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm sm:p-6"
        >
          <LoginForm
            isMockEnabled={isMockEnabled}
            isOidcConfigured={isOidcConfigured}
          />
        </section>

        <footer className="flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
          <ShieldCheck className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
          <span>Hệ thống nội bộ bảo mật — Chỉ dành cho cán bộ công nhân viên nhà máy</span>
        </footer>
      </div>
    </main>
  );
}
