import { Building2, FileText, ShieldCheck } from "lucide-react";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-12">
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[var(--brand-primary)] text-white">
            <Building2 className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <p className="font-[family-name:var(--font-mono)] text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Factory Employee Information Hub
            </p>
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">
              Cổng Thông Tin Nội Bộ Nhà Máy
            </h1>
          </div>
        </div>

        <p className="mb-6 max-w-[68ch] text-[15px] leading-relaxed text-[var(--text-secondary)]">
          Hệ thống cung cấp thông báo chính thức, chính sách nhân sự, quy trình
          an toàn lao động và tài liệu biểu mẫu cho toàn thể cán bộ công nhân
          viên.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
            <FileText
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-primary)]"
              strokeWidth={1.75}
            />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Chính sách &amp; Thông báo
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Tra cứu văn bản hiệu lực và xác nhận đã đọc theo phân quyền.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-effective-fg)]"
              strokeWidth={1.75}
            />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Hệ thống sẵn sàng
              </h2>
              <p className="mt-1 font-[family-name:var(--font-mono)] text-xs text-[var(--text-muted)]">
                /api/health/live · /api/health/ready
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
