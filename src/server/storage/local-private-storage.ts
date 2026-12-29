import "server-only";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const PRIVATE_STORAGE_ROOT = path.resolve(process.cwd(), ".private-storage");

function resolveSafePrivatePath(storageKey: string): string {
  const normalizedKey = storageKey.replace(/\\/g, "/").replace(/^\/+/, "");
  const fullPath = path.resolve(PRIVATE_STORAGE_ROOT, normalizedKey);
  if (
    fullPath !== PRIVATE_STORAGE_ROOT &&
    !fullPath.startsWith(`${PRIVATE_STORAGE_ROOT}${path.sep}`)
  ) {
    throw new Error("Invalid storageKey path traversal detected.");
  }
  return fullPath;
}

export async function savePrivateFile(
  storageKey: string,
  bytes: Uint8Array,
): Promise<void> {
  const fullPath = resolveSafePrivatePath(storageKey);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, bytes);
}

export async function readPrivateFile(storageKey: string): Promise<Buffer | null> {
  try {
    const fullPath = resolveSafePrivatePath(storageKey);
    return await readFile(fullPath);
  } catch {
    return null;
  }
}

export async function hasPrivateFile(storageKey: string): Promise<boolean> {
  try {
    const fullPath = resolveSafePrivatePath(storageKey);
    const info = await stat(fullPath);
    return info.isFile();
  } catch {
    return false;
  }
}
