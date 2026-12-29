import { redirect } from "next/navigation";
import { EmployeeShell } from "@/components/layout/employee-shell";
import { getCurrentSession } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import { getEnv } from "@/server/env";

export default async function EmployeeLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const profile = await prisma.employeeProfile.findUnique({
    where: { userId: session.userId },
    select: {
      fullName: true,
      factory: { select: { name: true } },
      department: { select: { name: true } },
    },
  });

  const displayName = profile?.fullName || session.user.displayName;
  const orgParts = [profile?.factory?.name, profile?.department?.name].filter(
    (part): part is string => Boolean(part),
  );
  const orgLabel = orgParts.length > 0 ? orgParts.join(" · ") : null;

  const env = getEnv();
  const unreadCount = 0;

  return (
    <EmployeeShell
      appName={env.NEXT_PUBLIC_APP_NAME}
      displayName={displayName}
      orgLabel={orgLabel}
      unreadCount={unreadCount}
    >
      {children}
    </EmployeeShell>
  );
}
