import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { evaluateAccess } from "@/server/authorization/policy-engine";
import { UsersAdminClient } from "./_components/users-admin-client";

export const metadata = {
  title: "Quản lý nhân sự & Import CSV | Cổng thông tin nhân viên",
};

export default async function AdminUsersPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  const canManageUsers = evaluateAccess(actor, PERMISSIONS.USER_MANAGE).allowed;
  if (!canManageUsers) {
    return (
      <main className="min-h-screen bg-[var(--bg-canvas)] px-6 py-12">
        <div className="mx-auto max-w-xl rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-xs">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[var(--status-urgent-border)] bg-[var(--status-urgent-bg)] text-[var(--status-urgent-fg)]">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1 className="text-lg font-semibold text-[var(--text-primary)]">
                Không có quyền truy cập
              </h1>
              <p className="text-sm text-[var(--text-secondary)]">
                Tài khoản của bạn không được cấp quyền quản lý nhân sự. Vui lòng liên hệ
                quản trị hệ thống nếu bạn cần quyền truy cập khu vực này.
              </p>
              <div className="pt-2">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Quay lại trang chủ
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const canImport = evaluateAccess(actor, PERMISSIONS.USER_IMPORT).allowed;

  return (
    <UsersAdminClient
      canImport={canImport}
      currentUserName={session.user.displayName}
    />
  );
}
