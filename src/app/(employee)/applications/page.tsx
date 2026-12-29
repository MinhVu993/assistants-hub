import { redirect } from "next/navigation";
import { AppWindow, Clock, ExternalLink, Utensils } from "lucide-react";
import { EmptyState } from "@/components/ui/state-views";
import { listActiveExternalApplications } from "@/modules/integrations/external-app.service";
import { getCurrentSession } from "@/server/auth/session";

function renderAppIcon(iconName: string) {
  switch (iconName.toLowerCase()) {
    case "clock":
      return <Clock className="h-5 w-5" aria-hidden="true" />;
    case "utensils":
      return <Utensils className="h-5 w-5" aria-hidden="true" />;
    default:
      return <AppWindow className="h-5 w-5" aria-hidden="true" />;
  }
}

export default async function ApplicationsPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const applications = await listActiveExternalApplications(session.userId);

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">
          Ứng dụng hiện có
        </h1>
        <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
          Danh sách các liên kết chính thức tới hệ thống nội bộ ngoài cổng thông tin
          (như Chấm công, Báo cơm). Khi bấm mở, bạn sẽ được chuyển sang hệ thống tương
          ứng do nhà máy vận hành.
        </p>
      </header>

      {applications.length === 0 ? (
        <EmptyState
          title="Chưa có ứng dụng nào được cấu hình"
          description="Hiện chưa có liên kết ứng dụng nào khả dụng cho đơn vị của bạn. Vui lòng liên hệ Phòng Nhân sự hoặc quản trị hệ thống nếu cần hỗ trợ."
          actionLabel="Quay lại trang chủ"
          actionHref="/home"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {applications.map((app) => (
            <article
              key={app.id}
              className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            >
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface-subtle)] text-[var(--brand-primary)]">
                  {renderAppIcon(app.iconName)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      {app.name}
                    </h2>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {app.description ||
                      "Liên kết truy cập nhanh đến hệ thống nội bộ được cấu hình cho nhân viên."}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                <span className="font-[family-name:var(--font-mono)] text-xs text-[var(--text-muted)]">
                  {app.openInNewTab ? "Mở trong tab mới" : "Mở trực tiếp"}
                </span>
                <a
                  href={app.url}
                  target={app.openInNewTab ? "_blank" : undefined}
                  rel={app.openInNewTab ? "noopener noreferrer" : undefined}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
                >
                  <span>Mở ứng dụng</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
