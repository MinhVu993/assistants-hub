import { describe, expect, it } from "vitest";
import {
  assertValidContentTransition,
  assertVersionMutable,
  canTransitionContentStatus,
  computeNextVersionLabel,
  ImmutableVersionError,
  InvalidStateTransitionError,
} from "@/modules/content/content-state-machine";
import {
  compareContentVersions,
  extractPlainTextFromBodyJson,
  type StructuredDoc,
} from "@/modules/content/content-diff";

describe("content-state-machine", () => {
  describe("canTransitionContentStatus & assertValidContentTransition", () => {
    it("allows valid lifecycle transitions", () => {
      expect(canTransitionContentStatus("DRAFT", "IN_REVIEW")).toBe(true);
      expect(canTransitionContentStatus("IN_REVIEW", "APPROVED")).toBe(true);
      expect(canTransitionContentStatus("IN_REVIEW", "CHANGES_REQUESTED")).toBe(
        true
      );
      expect(canTransitionContentStatus("IN_REVIEW", "REJECTED")).toBe(true);
      expect(canTransitionContentStatus("CHANGES_REQUESTED", "IN_REVIEW")).toBe(
        true
      );
      expect(canTransitionContentStatus("APPROVED", "PUBLISHED")).toBe(true);
      expect(canTransitionContentStatus("APPROVED", "SCHEDULED")).toBe(true);
      expect(canTransitionContentStatus("SCHEDULED", "PUBLISHED")).toBe(true);
      expect(canTransitionContentStatus("PUBLISHED", "SUPERSEDED")).toBe(true);
      expect(canTransitionContentStatus("PUBLISHED", "EXPIRED")).toBe(true);
      expect(canTransitionContentStatus("PUBLISHED", "WITHDRAWN")).toBe(true);

      expect(() =>
        assertValidContentTransition("DRAFT", "IN_REVIEW")
      ).not.toThrow();
      expect(() =>
        assertValidContentTransition("IN_REVIEW", "APPROVED")
      ).not.toThrow();
      expect(() =>
        assertValidContentTransition("APPROVED", "PUBLISHED")
      ).not.toThrow();
      expect(() =>
        assertValidContentTransition("PUBLISHED", "SUPERSEDED")
      ).not.toThrow();
    });

    it("rejects invalid transitions with InvalidStateTransitionError (409)", () => {
      expect(canTransitionContentStatus("DRAFT", "PUBLISHED")).toBe(false);
      expect(canTransitionContentStatus("PUBLISHED", "DRAFT")).toBe(false);
      expect(canTransitionContentStatus("SUPERSEDED", "PUBLISHED")).toBe(false);
      expect(canTransitionContentStatus("REJECTED", "PUBLISHED")).toBe(false);

      expect(() =>
        assertValidContentTransition("DRAFT", "PUBLISHED")
      ).toThrowError(InvalidStateTransitionError);

      try {
        assertValidContentTransition("PUBLISHED", "DRAFT");
        expect.fail("Expected InvalidStateTransitionError");
      } catch (err) {
        expect(err).toBeInstanceOf(InvalidStateTransitionError);
        const typed = err as InvalidStateTransitionError;
        expect(typed.statusCode).toBe(409);
        expect(typed.code).toBe("INVALID_STATE_TRANSITION");
      }
    });
  });

  describe("assertVersionMutable", () => {
    it("allows DRAFT and CHANGES_REQUESTED", () => {
      expect(() => assertVersionMutable("DRAFT")).not.toThrow();
      expect(() => assertVersionMutable("CHANGES_REQUESTED")).not.toThrow();
    });

    it("rejects immutable statuses with ImmutableVersionError (409)", () => {
      const immutableStatuses = [
        "IN_REVIEW",
        "APPROVED",
        "SCHEDULED",
        "PUBLISHED",
        "SUPERSEDED",
        "EXPIRED",
        "WITHDRAWN",
        "REJECTED",
      ] as const;

      for (const status of immutableStatuses) {
        expect(() => assertVersionMutable(status)).toThrowError(
          ImmutableVersionError
        );
        try {
          assertVersionMutable(status);
        } catch (err) {
          const typed = err as ImmutableVersionError;
          expect(typed.statusCode).toBe(409);
          expect(typed.code).toBe("IMMUTABLE_VERSION");
        }
      }
    });
  });

  describe("computeNextVersionLabel", () => {
    it("computes initial, minor, and major version labels", () => {
      expect(computeNextVersionLabel(null)).toBe("1.0");
      expect(computeNextVersionLabel("1.0")).toBe("1.1");
      expect(computeNextVersionLabel("1.0", "minor")).toBe("1.1");
      expect(computeNextVersionLabel("1.1", "major")).toBe("2.0");
      expect(computeNextVersionLabel("2.9", "minor")).toBe("2.10");
    });
  });
});

describe("content-diff", () => {
  describe("extractPlainTextFromBodyJson", () => {
    it("extracts clean text across headings, paragraphs, lists, and blockquotes", () => {
      const doc: StructuredDoc = {
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level: 1 },
            content: [{ type: "text", text: "Quy dinh an toan lao dong" }],
          },
          {
            type: "paragraph",
            content: [
              { type: "text", text: "Nhan vien phai deo " },
              { type: "text", text: "mu bao ho" },
              { type: "text", text: " khi vao xuong." },
            ],
          },
          {
            type: "bulletList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: "Kiem tra thiet bi truoc ca" }],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: "Bao cao su co ngay lap tuc" }],
                  },
                ],
              },
            ],
          },
          {
            type: "blockquote",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "An toan la tren het." }],
              },
            ],
          },
        ],
      };

      const text = extractPlainTextFromBodyJson(doc);
      expect(text).toContain("Quy dinh an toan lao dong");
      expect(text).toContain("Nhan vien phai deo mu bao ho khi vao xuong.");
      expect(text).toContain("Kiem tra thiet bi truoc ca");
      expect(text).toContain("Bao cao su co ngay lap tuc");
      expect(text).toContain("An toan la tren het.");
    });

    it("returns empty string for null or invalid input", () => {
      expect(extractPlainTextFromBodyJson(null)).toBe("");
      expect(extractPlainTextFromBodyJson(undefined)).toBe("");
      expect(extractPlainTextFromBodyJson("not-an-object")).toBe("");
    });
  });

  describe("compareContentVersions", () => {
    it("detects metadata changes and block-level unchanged, modified, removed, and added clauses", () => {
      const fromVersion = {
        title: "Chinh sach nghi phep 2025",
        summary: "Tom tat cu",
        effectiveFrom: new Date("2025-01-01T00:00:00.000Z"),
        effectiveUntil: null,
        bodyJson: {
          type: "doc",
          content: [
            {
              type: "heading",
              attrs: { level: 1 },
              content: [{ type: "text", text: "Muc 1: Pham vi ap dung" }],
            },
            {
              type: "paragraph",
              content: [{ type: "text", text: "Ap dung cho toan bo nha may." }],
            },
            {
              type: "paragraph",
              content: [{ type: "text", text: "Dieu khoan cu se bi xoa." }],
            },
          ],
        } satisfies StructuredDoc,
      };

      const toVersion = {
        title: "Chinh sach nghi phep 2026",
        summary: "Tom tat cu",
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        effectiveUntil: null,
        bodyJson: {
          type: "doc",
          content: [
            {
              type: "heading",
              attrs: { level: 1 },
              content: [{ type: "text", text: "Muc 1: Pham vi ap dung" }],
            },
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "Ap dung cho toan bo nhan vien chinh thuc.",
                },
              ],
            },
            {
              type: "paragraph",
              content: [{ type: "text", text: "Dieu khoan moi duoc bo sung." }],
            },
          ],
        } satisfies StructuredDoc,
      };

      const result = compareContentVersions(fromVersion, toVersion);

      expect(result.metadataDiff).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: "title",
            from: "Chinh sach nghi phep 2025",
            to: "Chinh sach nghi phep 2026",
          }),
          expect.objectContaining({
            field: "effectiveFrom",
            from: "2025-01-01T00:00:00.000Z",
            to: "2026-01-01T00:00:00.000Z",
          }),
        ])
      );
      expect(
        result.metadataDiff.find((item) => item.field === "summary")
      ).toBeUndefined();

      expect(result.blockDiffs[0]).toEqual({
        status: "unchanged",
        oldText: "Muc 1: Pham vi ap dung",
        newText: "Muc 1: Pham vi ap dung",
        blockType: "heading",
      });

      const statuses = result.blockDiffs.map((b) => b.status);
      expect(statuses).toContain("unchanged");
      expect(statuses).toContain("modified");

      // Also test explicit added and removed blocks when lengths differ
      const withAdded = compareContentVersions(
        {
          ...fromVersion,
          bodyJson: {
            type: "doc",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Doan 1" }],
              },
            ],
          },
        },
        {
          ...fromVersion,
          bodyJson: {
            type: "doc",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Doan 1" }],
              },
              {
                type: "paragraph",
                content: [{ type: "text", text: "Doan 2 moi" }],
              },
            ],
          },
        }
      );

      expect(withAdded.blockDiffs).toEqual([
        {
          status: "unchanged",
          oldText: "Doan 1",
          newText: "Doan 1",
          blockType: "paragraph",
        },
        {
          status: "added",
          newText: "Doan 2 moi",
          blockType: "paragraph",
        },
      ]);

      const withRemoved = compareContentVersions(
        {
          ...fromVersion,
          bodyJson: {
            type: "doc",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Doan 1" }],
              },
              {
                type: "paragraph",
                content: [{ type: "text", text: "Doan 2 bi xoa" }],
              },
            ],
          },
        },
        {
          ...fromVersion,
          bodyJson: {
            type: "doc",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Doan 1" }],
              },
            ],
          },
        }
      );

      expect(withRemoved.blockDiffs).toEqual([
        {
          status: "unchanged",
          oldText: "Doan 1",
          newText: "Doan 1",
          blockType: "paragraph",
        },
        {
          status: "removed",
          oldText: "Doan 2 bi xoa",
          blockType: "paragraph",
        },
      ]);
    });
  });
});
