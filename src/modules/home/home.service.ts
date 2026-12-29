import "server-only";
import {
  listActiveExternalApplications,
  type ExternalApplicationDto,
} from "@/modules/integrations/external-app.service";
import { matchesNormalizedQuery } from "@/server/search/vietnamese";

export interface HomeSectionPlaceholderItem {
  id: string;
  title: string;
}

export interface EmployeeHomeData {
  pendingAcknowledgements: HomeSectionPlaceholderItem[];
  importantAnnouncements: HomeSectionPlaceholderItem[];
  latestUpdates: HomeSectionPlaceholderItem[];
  recentlyChangedContent: HomeSectionPlaceholderItem[];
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
  const allApps = await listActiveExternalApplications(userId);
  const externalApplications = filterHomeExternalApps(allApps, trimmedQuery);

  return {
    pendingAcknowledgements: [],
    importantAnnouncements: [],
    latestUpdates: [],
    recentlyChangedContent: [],
    externalApplications,
    query: trimmedQuery,
  };
}
