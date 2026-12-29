import { redirect } from "next/navigation";
import { AdminShell } from "@/components/layout/admin-shell";
import { getCurrentSession } from "@/server/auth/session";
import { loadActorContext } from "@/server/authorization/actor-loader";
import type { ActorContext } from "@/server/authorization/policy-engine";
import { getEnv } from "@/server/env";

const SCOPE_TYPE_LABELS: Record<string, string> = {
  COMPANY: "Toàn công ty",
  FACTORY: "Nhà máy",
  DEPARTMENT: "Phòng ban",
  WORKSHOP: "Phân xưởng",
  LINE: "Chuyền sản xuất",
};

function formatScopeChipLabel(actor: ActorContext): string {
  const primaryRole = actor.roles[0] ?? "EMPLOYEE";
  if (actor.scopes.length === 0) {
    return primaryRole;
  }

  const scopeParts = actor.scopes.slice(0, 2).map((scope) => {
    const typeLabel = SCOPE_TYPE_LABELS[scope.scopeType] ?? scope.scopeType;
    return scope.scopeId ? `${typeLabel} (${scope.scopeId})` : typeLabel;
  });

  const extra = actor.scopes.length > 2 ? ` +${actor.scopes.length - 2}` : "";
  return `${primaryRole} · ${scopeParts.join(", ")}${extra}`;
}

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const actor = await loadActorContext(session.userId);
  if (!actor) {
    redirect("/login");
  }

  const env = getEnv();
  const scopeLabel = formatScopeChipLabel(actor);

  return (
    <AdminShell
      appName={env.NEXT_PUBLIC_APP_NAME}
      displayName={session.user.displayName}
      scopeLabel={scopeLabel}
    >
      {children}
    </AdminShell>
  );
}
