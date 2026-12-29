import "server-only";
import { prisma } from "@/server/db/prisma";
import {
  listActiveExternalApplications,
  type ExternalApplicationDto,
} from "@/modules/integrations/external-app.service";
import { matchesNormalizedQuery } from "@/server/search/vietnamese";

export interface HomeAnnouncementItem {
  id: string;
  code: string;
  slug: string;
  title: string;
  summary: string;
  priority: "NORMAL" | "IMPORTANT" | "URGENT";
  requiresAck: boolean;
  publishedAt: string | null;
  departmentName: string | null;
}

export interface HomeContentItem {
  id: string;
  contentCode: string;
  slug: string;
  title: string;
  summary: string;
  versionLabel: string;
  changeSummary: string;
  effectiveFrom: string;
  categoryName: string;
}

export interface EmployeeHomeData {
  pendingAcknowledgements: HomeAnnouncementItem[];
  importantAnnouncements: HomeAnnouncementItem[];
  latestUpdates: HomeAnnouncementItem[];
  recentlyChangedContent: HomeContentItem[];
  externalApplications: ExternalApplicationDto[];
  query: string;
}

export function filterHomeExternalApps(
  apps: ExternalApplicationDto[],
  query?: string,
): ExternalApplicationDto[] {
  const trimmed = query?.trim() ?? "";
  if (!trimmed) {
    return apps;
  }

  return apps.filter((app) => {
    const searchableText = [app.name, app.description ?? "", app.code].join(" ");
    return matchesNormalizedQuery(searchableText, trimmed);
  });
}

export async function getEmployeeHomeData(
  userId: string,
  query?: string,
): Promise<EmployeeHomeData> {
  const trimmedQuery = query?.trim() ?? "";
  const now = new Date();

  const [allApps, rawAnnouncements, rawContents] = await Promise.all([
    listActiveExternalApplications(userId),
    prisma.announcement.findMany({
      where: {
        status: "PUBLISHED",
        displayFrom: { lte: now },
        OR: [{ displayUntil: null }, { displayUntil: { gte: now } }],
        recipients: { some: { userId } },
      },
      orderBy: [{ publishedAt: "desc" }],
      take: 12,
      select: {
        id: true,
        announcementCode: true,
        slug: true,
        priority: true,
        requiresAck: true,
        publishedAt: true,
        ownerDepartment: { select: { name: true } },
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
          select: { title: true, summary: true, plainTextSearch: true },
        },
        interactions: {
          where: { userId },
          take: 1,
          select: { acknowledgedAt: true },
        },
      },
    }),
    prisma.content.findMany({
      where: {
        status: "PUBLISHED",
        currentPublishedVersionId: { not: null },
      },
      orderBy: { updatedAt: "desc" },
      take: 8,
      select: {
        id: true,
        contentCode: true,
        slug: true,
        category: { select: { name: true } },
        versions: {
          where: { status: "PUBLISHED" },
          orderBy: { versionNumber: "desc" },
          take: 1,
          select: {
            title: true,
            summary: true,
            versionLabel: true,
            changeSummary: true,
            effectiveFrom: true,
            plainTextSearch: true,
          },
        },
      },
    }),
  ]);

  const externalApplications = filterHomeExternalApps(allApps, trimmedQuery);

  const mappedAnnouncements = rawAnnouncements
    .filter((a) => {
      const latest = a.versions[0];
      if (!latest) return false;
      if (!trimmedQuery) return true;
      return matchesNormalizedQuery(
        [a.announcementCode, latest.title, latest.summary, latest.plainTextSearch].join(" "),
        trimmedQuery,
      );
    })
    .map((a) => {
      const latest = a.versions[0]!;
      return {
        item: {
          id: a.id,
          code: a.announcementCode,
          slug: a.slug,
          title: latest.title,
          summary: latest.summary,
          priority: a.priority,
          requiresAck: a.requiresAck,
          publishedAt: a.publishedAt ? a.publishedAt.toISOString() : null,
          departmentName: a.ownerDepartment?.name ?? null,
        } satisfies HomeAnnouncementItem,
        isAcknowledged: Boolean(a.interactions[0]?.acknowledgedAt),
      };
    });

  const pendingAcknowledgements = mappedAnnouncements
    .filter((entry) => entry.item.requiresAck && !entry.isAcknowledged)
    .map((entry) => entry.item);

  const importantAnnouncements = mappedAnnouncements
    .filter(
      (entry) =>
        entry.item.priority === "URGENT" || entry.item.priority === "IMPORTANT",
    )
    .map((entry) => entry.item)
    .slice(0, 4);

  const latestUpdates = mappedAnnouncements.map((entry) => entry.item).slice(0, 5);

  const recentlyChangedContent: HomeContentItem[] = rawContents
    .filter((c) => {
      const v = c.versions[0];
      if (!v) return false;
      if (!trimmedQuery) return true;
      return matchesNormalizedQuery(
        [c.contentCode, v.title, v.summary, v.plainTextSearch].join(" "),
        trimmedQuery,
      );
    })
    .slice(0, 4)
    .map((c) => {
      const v = c.versions[0]!;
      return {
        id: c.id,
        contentCode: c.contentCode,
        slug: c.slug,
        title: v.title,
        summary: v.summary,
        versionLabel: v.versionLabel,
        changeSummary: v.changeSummary,
        effectiveFrom: v.effectiveFrom.toISOString(),
        categoryName: c.category.name,
      };
    });

  return {
    pendingAcknowledgements,
    importantAnnouncements,
    latestUpdates,
    recentlyChangedContent,
    externalApplications,
    query: trimmedQuery,
  };
}
