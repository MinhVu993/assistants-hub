import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Megaphone } from "lucide-react";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { evaluateAccess } from "@/server/authorization/policy-engine";
import { prisma } from "@/server/db/prisma";
import { AccessDeniedState } from "@/components/ui/state-views";
import { AnnouncementWizard } from "./_components/announcement-wizard";

export const metadata = {
  title: "Tạo thông báo mới | Quản trị thông báo",
};

export default async function AdminNewAnnouncementPage() {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  const canCreate = evaluateAccess(actor, PERMISSIONS.ANNOUNCEMENT_CREATE).allowed;
  if (!canCreate) {
    return (
      <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-12">
        <div className="mx-auto max-w-xl">
          <AccessDeniedState
            message="Tài khoản của bạn không được cấp quyền tạo bản nháp thông báo mới."
            backHref="/admin/announcements"
          />
        </div>
      </main>
    );
  }

  const [factories, departments, activeProfiles, publishedDocs] = await Promise.all([
    prisma.factory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true },
    }),
    prisma.department.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true },
    }),
    prisma.employeeProfile.findMany({
      where: {
        employmentStatus: "ACTIVE",
        user: { status: "ACTIVE" },
      },
      select: {
        userId: true,
        factoryId: true,
        departmentId: true,
      },
    }),
    prisma.document.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true,
        documentCode: true,
        title: true,
        versions: {
          where: { status: "PUBLISHED" },
          orderBy: { versionNumber: "desc" },
          take: 1,
          select: { originalFileName: true, mimeType: true },
        },
      },
    }),
  ]);

  const factoryCounts: Record<string, number> = {};
  const departmentCounts: Record<string, number> = {};
  for (const p of activeProfiles) {
    if (p.factoryId) {
      factoryCounts[p.factoryId] = (factoryCounts[p.factoryId] ?? 0) + 1;
    }
    if (p.departmentId) {
      departmentCounts[p.departmentId] =
        (departmentCounts[p.departmentId] ?? 0) + 1;
    }
  }

  return (
    <main className="min-h-screen bg-[var(--bg-canvas)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-5">
        <header className="space-y-1 border-b border-[var(--border-subtle)] pb-4">
          <Link
            href="/admin/announcements"
            className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Quay lại danh sách thông báo</span>
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            <Megaphone
              className="h-6 w-6 text-[var(--brand-primary)]"
              aria-hidden="true"
            />
            <span>Tạo bản nháp thông báo mới</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Hoàn tất 4 bước để cấu hình nội dung, đối tượng nhận, lịch hiển thị và tạo bản nháp thông báo.
          </p>
        </header>

        <AnnouncementWizard
          factories={factories.map((f) => ({
            ...f,
            activeCount: factoryCounts[f.id] ?? 0,
          }))}
          departments={departments.map((d) => ({
            ...d,
            activeCount: departmentCounts[d.id] ?? 0,
          }))}
          totalActiveEmployees={activeProfiles.length}
          availableDocuments={publishedDocs.map((d) => ({
            id: d.id,
            code: d.documentCode,
            title: d.title,
            fileName: d.versions[0]?.originalFileName ?? "",
          }))}
        />
      </div>
    </main>
  );
}
