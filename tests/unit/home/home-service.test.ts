import { describe, expect, it } from "vitest";
import { filterHomeExternalApps } from "@/modules/home/home.service";
import type { ExternalApplicationDto } from "@/modules/integrations/external-app.service";

const SAMPLE_APPS: ExternalApplicationDto[] = [
  {
    id: "app-1",
    code: "ATTENDANCE",
    name: "Ứng dụng Chấm công",
    description: "Tra cứu công và xác nhận giờ làm việc hàng ngày.",
    url: "https://attendance.factory.local",
    iconName: "clock",
    openInNewTab: true,
    sortOrder: 1,
  },
  {
    id: "app-2",
    code: "MEAL",
    name: "Đăng ký Báo cơm",
    description: "Đăng ký suất ăn ca ngày và ca đêm tại nhà ăn nhà máy.",
    url: "https://meal.factory.local",
    iconName: "utensils",
    openInNewTab: true,
    sortOrder: 2,
  },
];

describe("filterHomeExternalApps", () => {
  it("returns all applications when query is empty or whitespace", () => {
    expect(filterHomeExternalApps(SAMPLE_APPS, "")).toEqual(SAMPLE_APPS);
    expect(filterHomeExternalApps(SAMPLE_APPS, "   ")).toEqual(SAMPLE_APPS);
    expect(filterHomeExternalApps(SAMPLE_APPS, undefined)).toEqual(SAMPLE_APPS);
  });

  it("matches Vietnamese app names without diacritics (cham cong)", () => {
    const result = filterHomeExternalApps(SAMPLE_APPS, "cham cong");
    expect(result).toHaveLength(1);
    expect(result[0]?.code).toBe("ATTENDANCE");
  });

  it("matches Vietnamese app names without diacritics (bao com)", () => {
    const result = filterHomeExternalApps(SAMPLE_APPS, "bao com");
    expect(result).toHaveLength(1);
    expect(result[0]?.code).toBe("MEAL");
  });

  it("matches against description text as well as name", () => {
    const result = filterHomeExternalApps(SAMPLE_APPS, "suat an ca dem");
    expect(result).toHaveLength(1);
    expect(result[0]?.code).toBe("MEAL");
  });

  it("returns empty array when no application matches query", () => {
    expect(filterHomeExternalApps(SAMPLE_APPS, "khong ton tai")).toEqual([]);
  });
});
