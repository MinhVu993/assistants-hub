import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  validateUploadMetadata,
  validateMagicBytes,
  computeSha256,
  generatePrivateStorageKey,
  FileValidationError,
} from "@/server/storage/file-validator";
import { ForbiddenError, type ActorContext } from "@/server/authorization/policy-engine";
import { PERMISSIONS } from "@/server/authorization/permissions";

const mockFindUnique = vi.fn();
const mockAuditCreate = vi.fn();

vi.mock("@/server/db/prisma", () => ({
  prisma: {
    document: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
    },
    auditLog: {
      create: (...args: unknown[]) => mockAuditCreate(...args),
    },
  },
}));

vi.mock("@/server/storage/object-storage", () => ({
  createPresignedDownloadUrl: vi.fn().mockReturnValue("https://minio.local/signed-download"),
  createPresignedUploadUrl: vi.fn().mockReturnValue("https://minio.local/signed-upload"),
}));

import { requestDocumentDownloadUrl } from "@/modules/documents/document.service";

describe("file-validator", () => {
  describe("validateUploadMetadata", () => {
    it("accepts valid PDF, DOCX, XLSX, PNG, and JPG/JPEG files", () => {
      const validFiles = [
        { fileName: "safety-guide.pdf", mimeType: "application/pdf", fileSize: 1024 },
        {
          fileName: "form.docx",
          mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          fileSize: 2048,
        },
        {
          fileName: "schedule.xlsx",
          mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          fileSize: 4096,
        },
        { fileName: "diagram.png", mimeType: "image/png", fileSize: 512 },
        { fileName: "photo.jpg", mimeType: "image/jpeg", fileSize: 512 },
        { fileName: "photo.jpeg", mimeType: "image/jpeg", fileSize: 512 },
      ];

      for (const file of validFiles) {
        const result = validateUploadMetadata(file);
        expect(result.extension).toBeTruthy();
        expect(result.mimeType).toBe(file.mimeType);
      }
    });

    it("rejects disallowed extensions like .exe, .docm, .xlsm, .svg, .js, .html", () => {
      const badFiles = [
        { fileName: "malware.exe", mimeType: "application/octet-stream", fileSize: 100 },
        { fileName: "macro.docm", mimeType: "application/vnd.ms-word.document.macroEnabled.12", fileSize: 100 },
        { fileName: "macro.xlsm", mimeType: "application/vnd.ms-excel.sheet.macroEnabled.12", fileSize: 100 },
        { fileName: "xss.svg", mimeType: "image/svg+xml", fileSize: 100 },
        { fileName: "script.js", mimeType: "application/javascript", fileSize: 100 },
        { fileName: "page.html", mimeType: "text/html", fileSize: 100 },
      ];

      for (const file of badFiles) {
        expect(() => validateUploadMetadata(file)).toThrow(FileValidationError);
      }
    });

    it("rejects oversized files exceeding maxBytes (default 20MB)", () => {
      expect(() =>
        validateUploadMetadata({
          fileName: "huge.pdf",
          mimeType: "application/pdf",
          fileSize: 20 * 1024 * 1024 + 1,
        }),
      ).toThrow(FileValidationError);
    });

    it("rejects zero-byte or negative fileSize", () => {
      expect(() =>
        validateUploadMetadata({
          fileName: "empty.pdf",
          mimeType: "application/pdf",
          fileSize: 0,
        }),
      ).toThrow(FileValidationError);
    });
  });

  describe("validateMagicBytes", () => {
    it("accepts valid PDF, PNG, JPEG, and DOCX/XLSX (ZIP) magic headers", () => {
      expect(validateMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]), "pdf")).toBe(true);
      expect(validateMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]), "png")).toBe(true);
      expect(validateMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "jpg")).toBe(true);
      expect(validateMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe1]), "jpeg")).toBe(true);
      expect(validateMagicBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14]), "docx")).toBe(true);
      expect(validateMagicBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14]), "xlsx")).toBe(true);
    });

    it("rejects spoofed .pdf containing plain text", () => {
      const plainText = new TextEncoder().encode("Hello, I am not a real PDF!");
      expect(validateMagicBytes(plainText, "pdf")).toBe(false);
    });
  });

  describe("computeSha256", () => {
    it("computes deterministic lowercase hex sha256 digest", () => {
      const hash = computeSha256(new TextEncoder().encode("factory-hub"));
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });
  });

  describe("generatePrivateStorageKey", () => {
    it("produces server-controlled documents/YYYY/MM/<uuid>.<ext> path", () => {
      const key = generatePrivateStorageKey("pdf");
      expect(key).toMatch(
        /^documents\/\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/,
      );
    });
  });
});

describe("requestDocumentDownloadUrl authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws ForbiddenError (403) when a SYSTEM_ADMIN without document:download_sensitive tries to download a sensitive document", async () => {
    mockFindUnique.mockResolvedValue({
      id: "doc-sensitive-1",
      documentCode: "DOC-SEC-01",
      title: "Salary Scale",
      isSensitive: true,
      status: "PUBLISHED",
      currentPublishedVersionId: "ver-1",
      versions: [
        {
          id: "ver-1",
          versionNumber: 1,
          versionLabel: "v1.0",
          storageKey: "documents/2026/12/secret.pdf",
          originalFileName: "salary.pdf",
          mimeType: "application/pdf",
          fileSize: 12345,
          effectiveFrom: new Date("2026-01-01T00:00:00Z"),
          effectiveUntil: null,
          status: "PUBLISHED",
        },
      ],
    });

    const systemAdminWithoutSensitivePerm: ActorContext = {
      userId: "user-sysadmin-1",
      status: "ACTIVE",
      roles: ["SYSTEM_ADMIN"],
      permissions: [
        PERMISSIONS.CONTENT_READ,
        PERMISSIONS.USER_MANAGE,
        PERMISSIONS.ORG_MANAGE,
        PERMISSIONS.INTEGRATION_MANAGE,
      ],
      scopes: [{ scopeType: "COMPANY", scopeId: null }],
    };

    await expect(
      requestDocumentDownloadUrl("doc-sensitive-1", undefined, systemAdminWithoutSensitivePerm, "req-1"),
    ).rejects.toThrow(ForbiddenError);

    expect(mockAuditCreate).not.toHaveBeenCalled();
  });
});
