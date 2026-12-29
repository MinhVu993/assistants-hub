import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import {
  chunkArray,
  matchesAnyTargetRule,
  type TargetRuleInput,
} from "@/modules/audiences/audience-resolver";

export interface FanoutResult {
  totalRecipients: number;
  chunksProcessed: number;
}

export async function executeRecipientSnapshotFanout(
  announcementId: string,
  targets: TargetRuleInput[],
  chunkSize: number = 500,
  tx?: Prisma.TransactionClient,
): Promise<FanoutResult> {
  const client = tx ?? prisma;

  if (targets.length === 0) {
    return { totalRecipients: 0, chunksProcessed: 0 };
  }

  const activeProfiles = await client.employeeProfile.findMany({
    where: {
      employmentStatus: "ACTIVE",
      user: {
        status: "ACTIVE",
      },
    },
    select: {
      userId: true,
      employeeCode: true,
      factoryId: true,
      divisionId: true,
      departmentId: true,
      sectionId: true,
      lineId: true,
      factory: { select: { code: true } },
      division: { select: { code: true } },
      department: { select: { code: true } },
      section: { select: { code: true } },
      line: { select: { code: true } },
    },
  });

  const matched = activeProfiles.filter((profile) =>
    matchesAnyTargetRule(profile, targets),
  );

  if (matched.length === 0) {
    return { totalRecipients: 0, chunksProcessed: 0 };
  }

  const resolvedAt = new Date();
  const rows: Prisma.AnnouncementRecipientCreateManyInput[] = matched.map(
    (profile) => ({
      announcementId,
      userId: profile.userId,
      employeeCodeSnapshot: profile.employeeCode,
      factoryCodeSnapshot: profile.factory?.code ?? null,
      divisionCodeSnapshot: profile.division?.code ?? null,
      departmentCodeSnapshot: profile.department?.code ?? null,
      sectionCodeSnapshot: profile.section?.code ?? null,
      lineCodeSnapshot: profile.line?.code ?? null,
      targetResolvedAt: resolvedAt,
    }),
  );

  const chunks = chunkArray(rows, chunkSize);
  let chunksProcessed = 0;

  for (const chunk of chunks) {
    await client.announcementRecipient.createMany({
      data: chunk,
      skipDuplicates: true,
    });
    chunksProcessed += 1;
  }

  return {
    totalRecipients: rows.length,
    chunksProcessed,
  };
}
