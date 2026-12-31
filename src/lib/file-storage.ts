import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";
import { AppError } from "./api-response";
import { getEnv, getUploadRootPath } from "./env";

export type EvidenceEntityType = "PROPERTY_IMAGE" | "DISPOSAL_PHOTO" | "COURT_ORDER_PDF";

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || "evidence");
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_");
  return cleaned.slice(0, 120) || "evidence";
}

export interface SanitizedFileResult {
  buffer: Buffer;
  mimeType: string;
  extension: string;
  sha256Checksum: string;
  byteSize: number;
}

/**
 * Inspects buffer magic bytes via `file-type`, strips EXIF / polyglot payloads from images
 * with `sharp`, validates PDF headers, and returns SHA-256 checksum of final bytes.
 */
export async function validateAndSanitizeEvidenceBuffer(
  rawBuffer: Buffer,
  entityType: EvidenceEntityType,
  maxBytes = 10 * 1024 * 1024
): Promise<SanitizedFileResult> {
  if (!rawBuffer || rawBuffer.byteLength === 0) {
    throw new AppError("Uploaded file is empty", 400, "EMPTY_FILE");
  }
  if (rawBuffer.byteLength > maxBytes) {
    throw new AppError(`File exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB)`, 413, "FILE_TOO_LARGE");
  }

  const detected = await fileTypeFromBuffer(rawBuffer);

  if (entityType === "COURT_ORDER_PDF") {
    if (!detected || detected.mime !== "application/pdf") {
      throw new AppError("Invalid file content: only genuine PDF documents are allowed for court orders", 400, "INVALID_MAGIC_BYTES");
    }
    const header = rawBuffer.subarray(0, 5).toString("ascii");
    if (header !== "%PDF-") {
      throw new AppError("Malformed PDF header signature", 400, "INVALID_PDF_HEADER");
    }
    const sha256Checksum = createHash("sha256").update(rawBuffer).digest("hex");
    return {
      buffer: rawBuffer,
      mimeType: "application/pdf",
      extension: "pdf",
      sha256Checksum,
      byteSize: rawBuffer.byteLength,
    };
  }

  // PROPERTY_IMAGE or DISPOSAL_PHOTO
  if (!detected || !ALLOWED_IMAGE_MIMES.has(detected.mime)) {
    throw new AppError(
      "Invalid image content: only genuine JPEG, PNG, or WebP images are permitted",
      400,
      "INVALID_MAGIC_BYTES"
    );
  }

  // Re-encode with sharp: automatically drops EXIF/GPS metadata and caps resolution at 1600x1600
  let sanitizedBuffer: Buffer;
  let finalMime: string;
  let ext: string;

  try {
    const pipeline = sharp(rawBuffer, { failOn: "error" })
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true });

    if (detected.mime === "image/png") {
      sanitizedBuffer = await pipeline.png({ compressionLevel: 8 }).toBuffer();
      finalMime = "image/png";
      ext = "png";
    } else if (detected.mime === "image/webp") {
      sanitizedBuffer = await pipeline.webp({ quality: 84 }).toBuffer();
      finalMime = "image/webp";
      ext = "webp";
    } else {
      sanitizedBuffer = await pipeline.jpeg({ quality: 84, mozjpeg: true }).toBuffer();
      finalMime = "image/jpeg";
      ext = "jpg";
    }
  } catch {
    throw new AppError("Corrupted or unreadable image file", 400, "CORRUPT_IMAGE");
  }

  const sha256Checksum = createHash("sha256").update(sanitizedBuffer).digest("hex");

  return {
    buffer: sanitizedBuffer,
    mimeType: finalMime,
    extension: ext,
    sha256Checksum,
    byteSize: sanitizedBuffer.byteLength,
  };
}

export async function persistEvidenceToDisk(params: {
  rawBuffer: Buffer;
  originalFilename: string;
  entityType: EvidenceEntityType;
}): Promise<SanitizedFileResult & { storagePath: string; sanitizedOriginalFilename: string; fileUuid: string }> {
  const env = getEnv();
  const sanitized = await validateAndSanitizeEvidenceBuffer(
    params.rawBuffer,
    params.entityType,
    env.MAX_UPLOAD_BYTES
  );

  const fileUuid = randomUUID();
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const shard = fileUuid.slice(0, 2);

  const relativePath = path.posix.join(year, month, shard, `${fileUuid}.${sanitized.extension}`);
  const uploadRoot = path.resolve(getUploadRootPath());
  const absolutePath = path.resolve(uploadRoot, relativePath);

  if (!absolutePath.startsWith(uploadRoot + path.sep)) {
    throw new AppError("Invalid storage path resolution", 500, "PATH_TRAVERSAL");
  }

  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, sanitized.buffer, { mode: 0o640 });

  return {
    ...sanitized,
    fileUuid,
    storagePath: relativePath,
    sanitizedOriginalFilename: sanitizeFilename(params.originalFilename),
  };
}

export function resolveSafeStoragePath(relativeStoragePath: string): string {
  const uploadRoot = path.resolve(getUploadRootPath());
  const resolved = path.resolve(uploadRoot, relativeStoragePath);
  if (!resolved.startsWith(uploadRoot + path.sep)) {
    throw new AppError("Forbidden file path", 403, "PATH_TRAVERSAL");
  }
  return resolved;
}
