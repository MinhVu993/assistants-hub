import "server-only";
import { prisma } from "@/server/db/prisma";
import type { ActorContext } from "./policy-engine";

export async function loadActorContext(userId: string): Promise<ActorContext | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      status: true,
      roles: {
        select: {
          role: {
            select: {
              code: true,
              permissions: {
                select: {
                  permission: {
                    select: {
                      code: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
      scopes: {
        select: {
          scopeType: true,
          scopeId: true,
        },
      },
    },
  });

  if (!user) {
    return null;
  }

  const roles = user.roles.map((ur) => ur.role.code);
  const permissionSet = new Set<string>();
  for (const ur of user.roles) {
    for (const rp of ur.role.permissions) {
      permissionSet.add(rp.permission.code);
    }
  }

  return {
    userId: user.id,
    status: user.status,
    roles,
    permissions: Array.from(permissionSet),
    scopes: user.scopes.map((scope) => ({
      scopeType: scope.scopeType,
      scopeId: scope.scopeId,
    })),
  };
}
