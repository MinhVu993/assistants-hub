import crypto from "node:crypto";

export const DEFAULT_MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

export const ALLOWED_EXTENSIONS = [
  "pdf",
  "docx",
  "xlsx",
  "pptx",
  "png",
  "jpg",
  "jpeg",
] as const;

export type AllowedExtension = (typeof ALLOWED_EXTENSIONS)[number];

const ALLOWED_EXTENSION_SET = new Set<string>(ALLOWED_EXTENSIONS);

const ALLOWED_MIMES_BY_EXTENSION: Record<AllowedExtension, readonly string[]> = {
  pdf: ["application/pdf"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  pptx: [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  png: ["image/png"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
};

export class FileValidationError extends Error {
  public readonly statusCode = 400;
  public readonly code = "FILE_VALIDATION_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "FileValidationError";
  }
}

export interface UploadMetadataInput {
  fileName: string;
  mimeType: string;
  fileSize: number;
  maxBytes?: number;
}

export interface ValidatedUploadMetadata {
  extension: AllowedExtension;
  mimeType: string;
  fileSize: number;
  sanitizedFileName: string;
}

export function extractExtension(fileName: string): string {
  const baseName = fileName.split(/[\\/]/).pop() ?? "";
  const dotIdx = baseName.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === baseName.length - 1) {
    return "";
  }
  return baseName.slice(dotIdx + 1).toLowerCase();
}

export function validateUploadMetadata(
  input: UploadMetadataInput,
): ValidatedUploadMetadata {
  const maxBytes = input.maxBytes ?? DEFAULT_MAX_UPLOAD_BYTES;
  const trimmedName = input.fileName.trim();

  if (!trimmedName) {
    throw new FileValidationError("Tên tệp không được để trống.");
  }

  const ext = extractExtension(trimmedName);
  if (!ext || !ALLOWED_EXTENSION_SET.has(ext)) {
    throw new FileValidationError(
      `Định dạng tệp .${ext || "unknown"} không được phép tải lên.`,
    );
  }

  const allowedExtension = ext as AllowedExtension;
  const normalizedMime = input.mimeType.trim().toLowerCase();
  const allowedMimes = ALLOWED_MIMES_BY_EXTENSION[allowedExtension];

  if (!allowedMimes.includes(normalizedMime)) {
    throw new FileValidationError(
      `Loại MIME "${input.mimeType}" không khớp với định dạng .${allowedExtension}.`,
    );
  }

  if (!Number.isFinite(input.fileSize) || input.fileSize <= 0) {
    throw new FileValidationError("Kích thước tệp phải lớn hơn 0 byte.");
  }

  if (input.fileSize > maxBytes) {
    throw new FileValidationError(
      `Kích thước tệp vượt quá giới hạn cho phép (${Math.round(maxBytes / (1024 * 1024))}MB).`,
    );
  }

  const sanitizedFileName = (trimmedName.split(/[\\/]/).pop() ?? trimmedName).replace(
    /[^\w.\- ()\u00C0-\u024F\u1E00-\u1EFF]/g,
    "_",
  );

  return {
    extension: allowedExtension,
    mimeType: normalizedMime,
    fileSize: input.fileSize,
    sanitizedFileName,
  };
}

function startsWithBytes(buffer: Uint8Array, prefix: readonly number[]): boolean {
  if (buffer.length < prefix.length) {
    return false;
  }
  for (let i = 0; i < prefix.length; i += 1) {
    if (buffer[i] !== prefix[i]) {
      return false;
    }
  }
  return true;
}

export function validateMagicBytes(
  buffer: Uint8Array,
  extension: string,
): boolean {
  const ext = extension.trim().toLowerCase().replace(/^\./, "");

  switch (ext) {
    case "pdf":
      // %PDF-
      return startsWithBytes(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d]);
    case "png":
      // 89 50 4E 47
      return startsWithBytes(buffer, [0x89, 0x50, 0x4e, 0x47]);
    case "jpg":
    case "jpeg":
      // FF D8 FF
      return startsWithBytes(buffer, [0xff, 0xd8, 0xff]);
    case "docx":
    case "xlsx":
    case "pptx":
      // ZIP local file header: 50 4B 03 04
      return startsWithBytes(buffer, [0x50, 0x4b, 0x03, 0x04]);
    default:
      return false;
  }
}

export function computeSha256(buffer: Uint8Array): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export function generatePrivateStorageKey(
  extension: string,
  now: Date = new Date(),
): string {
  const ext = extension.trim().toLowerCase().replace(/^\./, "");
  if (!ALLOWED_EXTENSION_SET.has(ext)) {
    throw new FileValidationError(`Định dạng tệp .${ext} không hợp lệ.`);
  }

  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const uuid = crypto.randomUUID();

  return `documents/${year}/${month}/${uuid}.${ext}`;
}
