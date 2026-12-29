import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, FilePlus2 } from "lucide-react";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { evaluateAccess } from "@/server/authorization/policy-engine";
import { prisma } from "@/server/db/prisma";
import { AccessDeniedState } from "@/components/ui/state-views";
import { ContentEditorForm } from "../_components/content-editor-form";

export const metadata = {
  title: "Tạo tài liệu ISO mới | Quản trị nội dung",
};

export default async function AdminNewContentPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  const canCreate = evaluateAccess(actor, PERMISSIONS.CONTENT_CREATE).allowed;
  if (!canCreate) {
    return (
      <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12">
        <div className="mx-auto max-w-xl">
          <AccessDeniedState
            message="Tài khoản của bạn không được cấp quyền tạo bản nháp nội dung mới."
            backHref="/admin/content"
          />
        </div>
      </main>
    );
  }

  const [categories, departments] = await Promise.all([
    prisma.contentCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, code: true, name: true },
    }),
    prisma.department.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true },
    }),
  ]);

  return (
    <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="space-y-1 border-b border-[var(--border-subtle)] pb-4">
          <Link
            href="/admin/content"
            className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Quay lại danh sách tài liệu</span>
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            <FilePlus2
              className="h-6 w-6 text-[var(--brand-primary)]"
              aria-hidden="true"
            />
            <span>Soạn thảo tài liệu ISO mới</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Nội dung được lưu dưới dạng khối cấu trúc (StructuredDoc JSON) an toàn,
            hỗ trợ xem trước giao diện Desktop và Mobile 390px.
          </p>
        </header>

        <ContentEditorForm categories={categories} departments={departments} />
      </div>
    </main>
  );
}
