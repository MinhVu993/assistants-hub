import { describe, expect, it } from "vitest";
import {
  matchesNormalizedQuery,
  normalizeVietnameseSearchText,
} from "@/server/search/vietnamese";
import { isExternalAppVisibleToProfile } from "@/modules/integrations/external-app.service";

describe("Vietnamese search normalizer", () => {
  it("normalizes Vietnamese diacritics, đ/Đ, case, and whitespace", () => {
    expect(
      normalizeVietnameseSearchText("Quy định nghỉ phép năm & Đóng BHXH"),
    ).toBe("quy dinh nghi phep nam & dong bhxh");
  });

  it("collapses multiple whitespace characters and trims", () => {
    expect(normalizeVietnameseSearchText("   Đào   tạo\t\nan toàn   ")).toBe(
      "dao tao an toan",
    );
    expect(normalizeVietnameseSearchText("   ")).toBe("");
  });

  it("matches normalized query tokens regardless of diacritics or order", () => {
    expect(
      matchesNormalizedQuery("Hướng dẫn nộp giấy nghỉ bệnh", "nghi benh"),
    ).toBe(true);
    expect(
      matchesNormalizedQuery("Hướng dẫn nộp giấy nghỉ bệnh", "benh giay"),
    ).toBe(true);
    expect(
      matchesNormalizedQuery("Hướng dẫn nộp giấy nghỉ bệnh", "thaisan"),
    ).toBe(false);
    expect(matchesNormalizedQuery("Hướng dẫn nộp giấy nghỉ bệnh", "")).toBe(
      true,
    );
    expect(matchesNormalizedQuery("Hướng dẫn nộp giấy nghỉ bệnh", "   ")).toBe(
      true,
    );
  });
});

describe("isExternalAppVisibleToProfile", () => {
  const profile = {
    factoryId: "fac-1",
    divisionId: "div-1",
    departmentId: "dep-1",
    sectionId: "sec-1",
    lineId: "line-1",
  };

  it("shows COMPANY and null scope apps to everyone, even without a profile", () => {
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: null, targetScopeId: null },
        profile,
      ),
    ).toBe(true);
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: null, targetScopeId: null },
        null,
      ),
    ).toBe(true);
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "COMPANY", targetScopeId: null },
        profile,
      ),
    ).toBe(true);
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "COMPANY", targetScopeId: null },
        null,
      ),
    ).toBe(true);
  });

  it("filters FACTORY-scoped apps by profile.factoryId", () => {
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "FACTORY", targetScopeId: "fac-1" },
        profile,
      ),
    ).toBe(true);
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "FACTORY", targetScopeId: "fac-2" },
        profile,
      ),
    ).toBe(false);
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "FACTORY", targetScopeId: "fac-1" },
        null,
      ),
    ).toBe(false);
  });

  it("filters DEPARTMENT-scoped apps by profile.departmentId", () => {
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "DEPARTMENT", targetScopeId: "dep-1" },
        profile,
      ),
    ).toBe(true);
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "DEPARTMENT", targetScopeId: "dep-2" },
        profile,
      ),
    ).toBe(false);
  });

  it("filters DIVISION, SECTION, and LINE scopes by corresponding profile IDs", () => {
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "DIVISION", targetScopeId: "div-1" },
        profile,
      ),
    ).toBe(true);
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "DIVISION", targetScopeId: "div-2" },
        profile,
      ),
    ).toBe(false);
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "SECTION", targetScopeId: "sec-1" },
        profile,
      ),
    ).toBe(true);
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "LINE", targetScopeId: "line-1" },
        profile,
      ),
    ).toBe(true);
    expect(
      isExternalAppVisibleToProfile(
        { targetScopeType: "LINE", targetScopeId: null },
        profile,
      ),
    ).toBe(false);
  });
});
