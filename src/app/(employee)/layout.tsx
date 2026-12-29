import { redirect } from "next/navigation";
import { EmployeeShell } from "@/components/layout/employee-shell";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import { PERMISSIONS } from "@/server/authorization/permissions";
import { prisma } from "@/server/db/prisma";
import { getUnreadNotificationCount } from "@/modules/notifications/notification.service";

export const dynamic = "force-dynamic";

const ADMIN_GATE_PERMISSIONS = [
  PERMISSIONS.CONTENT_CREATE,
  PERMISSIONS.CONTENT_APPROVE,
  PERMISSIONS.CONTENT_PUBLISH,
  PERMISSIONS.ANNOUNCEMENT_CREATE,
  PERMISSIONS.FEEDBACK_MANAGE,
  PERMISSIONS.USER_MANAGE,
  PERMISSIONS.AUDIT_READ,
] as const;

export default async function EmployeeLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const [profile, unreadCount, actor] = await Promise.all([
    prisma.employeeProfile.findUnique({
      where: { userId: session.userId },
      select: {
        factory: { select: { name: true } },
        department: { select: { name: true } },
      },
    }),
    getUnreadNotificationCount(session.userId),
    loadActorContext(session.userId),
  ]);

  const orgParts = [profile?.factory?.name, profile?.department?.name].filter(
    (part): part is string => Boolean(part),
  );
  const orgLabel = orgParts.length > 0 ? orgParts.join(" · ") : null;
  const appName =
    process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Factory Employee Information Hub";
  const canAccessAdmin = Boolean(
    actor &&
      ADMIN_GATE_PERMISSIONS.some((perm) => actor.permissions.includes(perm)),
  );

  return (
    <EmployeeShell
      appName={appName}
      displayName={session.user.displayName}
      orgLabel={orgLabel}
      unreadCount={unreadCount}
      canAccessAdmin={canAccessAdmin}
    >
      {children}
    </EmployeeShell>
  );
}
