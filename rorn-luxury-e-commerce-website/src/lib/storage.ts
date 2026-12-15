import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

/**
 * Storage layout (local disk adapter).
 *   storage/public  -> product images & preview pages, served through /media/*
 *   storage/private -> paid digital files. NEVER served directly; only through /api/download
 *
 * To move to Cloudflare R2 / S3, replace the functions in this file only.
 */
const ROOT = process.env.STORAGE_DIR || path.join(process.cwd(), "storage");
export const PUBLIC_DIR = path.join(ROOT, "public");
export const PRIVATE_DIR = path.join(ROOT, "private");

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/avif": ".avif",
};
export const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

const PRIVATE_TYPES: Record<string, string> = {
  "application/pdf": ".pdf",
  "application/epub+zip": ".epub",
  "application/zip": ".zip",
  "application/x-zip-compressed": ".zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
};
const PRIVATE_EXTS = new Set([".pdf", ".epub", ".zip", ".docx", ".xlsx", ".pptx", ".mobi", ".pages", ".numbers", ".key"]);

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_FILE_BYTES = 200 * 1024 * 1024;

function safeName() {
  return randomBytes(12).toString("hex");
}

export async function saveImage(file: File): Promise<string> {
  const ext = IMAGE_TYPES[file.type];
  if (!ext) throw new Error("Images must be JPG, PNG, WebP or AVIF.");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Images must be smaller than 8 MB.");
  await fsp.mkdir(PUBLIC_DIR, { recursive: true });
  const name = `${safeName()}${ext}`;
  await fsp.writeFile(path.join(PUBLIC_DIR, name), Buffer.from(await file.arrayBuffer()));
  return `/media/${name}`;
}

export async function savePrivateFile(file: File): Promise<{ key: string; name: string; size: number }> {
  const origExt = path.extname(file.name).toLowerCase();
  const ext = PRIVATE_TYPES[file.type] ?? (PRIVATE_EXTS.has(origExt) ? origExt : null);
  if (!ext) throw new Error("Unsupported file type. Use PDF, EPUB, ZIP, DOCX, XLSX or PPTX.");
  if (file.size > MAX_FILE_BYTES) throw new Error("Files must be smaller than 200 MB.");
  await fsp.mkdir(PRIVATE_DIR, { recursive: true });
  const key = `${safeName()}${ext}`;
  await fsp.writeFile(path.join(PRIVATE_DIR, key), Buffer.from(await file.arrayBuffer()));
  return { key, name: file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120), size: file.size };
}

/** Resolve a key inside a base dir, refusing path traversal. */
export function resolveInside(base: string, key: string): string | null {
  if (!/^[\w.\-]+$/.test(key)) return null;
  const full = path.join(base, key);
  return full.startsWith(base + path.sep) ? full : null;
}

export async function statFile(full: string) {
  try {
    const s = await fsp.stat(full);
    return s.isFile() ? s : null;
  } catch {
    return null;
  }
}

export { fs };
