import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AppWindow,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  HelpCircle,
  History,
  Megaphone,
  Utensils,
} from "lucide-react";
import { EmptyState } from "@/components/ui/state-views";
import { getEmployeeHomeData } from "@/modules/home/home.service";
import { getCurrentSession } from "@/server/auth/session";
import { HomeSearchBar } from "./_components/home-search-bar";

interface HomePageProps {
  searchParams: Promise<{ q?: string }>;
}

const QUICK_SHORTCUTS = [
  {
    href: "/knowledge",
    label: "Quy định & Chính sách",
    description: "Nội quy, chính sách nhân sự, an toàn",
    icon: BookOpen,
  },
  {
    href: "/forms",
    label: "Biểu mẫu",
    description: "Tải biểu mẫu và hướng dẫn điền",
    icon: FileText,
  },
  {
    href: "/announcements",
    label: "Thông báo",
    description: "Thông báo chính thức từ nhà máy",
    icon: Megaphone,
  },
  {
    href: "/faq",
    label: "FAQ",
    description: "Giải đáp câu hỏi thường gặp",
    icon: HelpCircle,
  },
] as const;

function renderExternalAppIcon(iconName: string) {
  switch (iconName.toLowerCase()) {
    case "clock":
      return <Clock className="h-5 w-5" aria-hidden="true" />;
    case "utensils":
      return <Utensils className="h-5 w-5" aria-hidden="true" />;
    default:
      return <AppWindow className="h-5 w-5" aria-hidden="true" />;
  }
}

export default async function EmployeeHomePage({ searchParams }: HomePageProps) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const resolvedParams = await searchParams;
  const query = typeof resolvedParams.q === "string" ? resolvedParams.q : "";
  const homeData = await getEmployeeHomeData(session.userId, query);

  return (
    <div className="space-y-6">
      {/* 1. Prominent Search Bar */}
      <section aria-labelledby="home-search-heading" className="space-y-3">
        <div>
          <h1
            id="home-search-heading"
            className="text-xl font-semibold text-[var(--text-primary)]"
          >
            Trang chủ nhân viên
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Tra cứu nhanh thông báo, quy định, biểu mẫu và liên kết ứng dụng nội bộ.
          </p>
        </div>
        <HomeSearchBar key={homeData.query} initialQuery={homeData.query} />
        {homeData.query ? (
          <p className="text-xs text-[var(--text-muted)]">
            Đang lọc kết quả theo từ khóa:{" "}
            <span className="font-medium text-[var(--text-primary)]">
              &ldquo;{homeData.query}&rdquo;
            </span>
          </p>
        ) : null}
      </section>

      {/* 2. Cần xác nhận đã đọc */}
      <section aria-labelledby="pending-ack-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <CheckCircle2
            className="h-5 w-5 text-[var(--status-warning-fg)]"
            aria-hidden="true"
          />
          <h2
            id="pending-ack-heading"
            className="text-base font-semibold text-[var(--text-primary)]"
          >
            Cần xác nhận đã đọc
          </h2>
        </div>
        <EmptyState
          title="Không có thông báo cần xác nhận"
          description="Bạn đã hoàn tất tất cả thông báo yêu cầu xác nhận đã đọc trong phạm vi của mình."
        />
      </section>

      {/* 3. Thông tin quan trọng */}
      <section aria-labelledby="important-announcements-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <Bell
            className="h-5 w-5 text-[var(--brand-primary)]"
            aria-hidden="true"
          />
          <h2
            id="important-announcements-heading"
            className="text-base font-semibold text-[var(--text-primary)]"
          >
            Thông tin quan trọng
          </h2>
        </div>
        <EmptyState
          title="Chưa có thông tin quan trọng mới"
          description="Các thông báo khẩn và thông tin quan trọng từ Ban Giám đốc hoặc Phòng Nhân sự sẽ hiển thị tại đây."
        />
      </section>

      {/* 4. Cập nhật mới nhất & Nội dung vừa thay đổi */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="latest-updates-heading" className="space-y-3">
          <div className="flex items-center gap-2">
            <Megaphone
              className="h-5 w-5 text-[var(--brand-primary)]"
              aria-hidden="true"
            />
            <h2
              id="latest-updates-heading"
              className="text-base font-semibold text-[var(--text-primary)]"
            >
              Cập nhật mới nhất
            </h2>
          </div>
          <EmptyState
            title="Chưa có cập nhật mới"
            description="Thông báo, tài liệu và biểu mẫu mới ban hành sẽ được cập nhật tại mục này."
          />
        </section>

        <section aria-labelledby="recently-changed-heading" className="space-y-3">
          <div className="flex items-center gap-2">
            <History
              className="h-5 w-5 text-[var(--brand-primary)]"
              aria-hidden="true"
            />
            <h2
              id="recently-changed-heading"
              className="text-base font-semibold text-[var(--text-primary)]"
            >
              Nội dung vừa thay đổi
            </h2>
          </div>
          <EmptyState
            title="Chưa có thay đổi gần đây"
            description="Các quy định hoặc tài liệu vừa được cập nhật phiên bản mới sẽ xuất hiện tại đây."
          />
        </section>
      </div>

      {/* 5. Quick Shortcuts Grid */}
      <section aria-labelledby="quick-shortcuts-heading" className="space-y-3">
        <h2
          id="quick-shortcuts-heading"
          className="text-base font-semibold text-[var(--text-primary)]"
        >
          Truy cập nhanh
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {QUICK_SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex min-h-[104px] flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--bg-surface-subtle)] text-[var(--brand-primary)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="mt-3">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {item.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 6. Ứng dụng hiện có */}
      <section aria-labelledby="external-apps-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AppWindow
              className="h-5 w-5 text-[var(--brand-primary)]"
              aria-hidden="true"
            />
            <h2
              id="external-apps-heading"
              className="text-base font-semibold text-[var(--text-primary)]"
            >
              Ứng dụng hiện có
            </h2>
          </div>
          <Link
            href="/applications"
            className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--brand-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
          >
            Xem tất cả
          </Link>
        </div>

        {homeData.externalApplications.length === 0 ? (
          <EmptyState
            title={
              homeData.query
                ? "Không tìm thấy ứng dụng phù hợp"
                : "Chưa có ứng dụng nào được cấu hình"
            }
            description={
              homeData.query
                ? "Thử tìm bằng từ khóa khác hoặc xóa bộ lọc để xem toàn bộ ứng dụng hiện có."
                : "Các liên kết đến hệ thống ngoài như Chấm công hoặc Báo cơm sẽ hiển thị tại đây khi quản trị viên cấu hình."
            }
            actionLabel={homeData.query ? "Xóa bộ lọc" : undefined}
            actionHref={homeData.query ? "/home" : undefined}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {homeData.externalApplications.map((app) => (
              <a
                key={app.id}
                href={app.url}
                target={app.openInNewTab ? "_blank" : undefined}
                rel={app.openInNewTab ? "noopener noreferrer" : undefined}
                className="flex min-h-[88px] items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-action)]"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface-subtle)] text-[var(--brand-primary)]">
                    {renderExternalAppIcon(app.iconName)}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {app.name}
                    </p>
                    {app.description ? (
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {app.description}
                      </p>
                    ) : null}
                  </div>
                </div>
                <ExternalLink
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
