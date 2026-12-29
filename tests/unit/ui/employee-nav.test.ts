import { describe, expect, it } from "vitest";
import {
  EMPLOYEE_NAV_ITEMS,
  isNavItemActive,
} from "@/components/layout/employee-nav-items";

describe("EMPLOYEE_NAV_ITEMS", () => {
  it("contains exactly 5 navigation items with unique leading-slash hrefs", () => {
    expect(EMPLOYEE_NAV_ITEMS).toHaveLength(5);

    const hrefs = EMPLOYEE_NAV_ITEMS.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(5);

    for (const item of EMPLOYEE_NAV_ITEMS) {
      expect(item.href.startsWith("/")).toBe(true);
      expect(item.label.trim().length).toBeGreaterThan(0);
    }
  });

  it("includes all 5 required employee portal routes", () => {
    const hrefs = EMPLOYEE_NAV_ITEMS.map((item) => item.href);
    expect(hrefs).toEqual([
      "/home",
      "/announcements",
      "/knowledge",
      "/forms",
      "/applications",
    ]);
  });
});

describe("isNavItemActive", () => {
  it("matches exact route", () => {
    expect(isNavItemActive("/home", "/home")).toBe(true);
    expect(isNavItemActive("/announcements", "/announcements")).toBe(true);
    expect(isNavItemActive("/knowledge", "/knowledge")).toBe(true);
    expect(isNavItemActive("/forms", "/forms")).toBe(true);
    expect(isNavItemActive("/applications", "/applications")).toBe(true);
  });

  it("matches nested child routes", () => {
    expect(isNavItemActive("/announcements/123", "/announcements")).toBe(true);
    expect(isNavItemActive("/knowledge/safety/fire", "/knowledge")).toBe(true);
    expect(isNavItemActive("/forms/leave-request", "/forms")).toBe(true);
  });

  it("does not match unrelated routes or partial segment prefixes", () => {
    expect(isNavItemActive("/home", "/announcements")).toBe(false);
    expect(isNavItemActive("/forms-archive", "/forms")).toBe(false);
    expect(isNavItemActive("/announcements2", "/announcements")).toBe(false);
    expect(isNavItemActive("/", "/home")).toBe(false);
  });

  it("handles trailing slashes cleanly", () => {
    expect(isNavItemActive("/home/", "/home")).toBe(true);
    expect(isNavItemActive("/forms/", "/forms")).toBe(true);
  });
});
