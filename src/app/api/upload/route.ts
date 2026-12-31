import { UNLINKED_FILE } from "@/lib/evidence-links";
import fs from "node:fs/promises";
import { z } from "zod";
import { apiError, apiOk, handleApiError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { persistEvidenceToDisk, resolveSafeStoragePath, type EvidenceEntityType } from "@/lib/file-storage";

const MAX_FILES_PER_REQUEST = 5;

const entityTypeSchema = z.enum(["PROPERTY_IMAGE", "DISPOSAL_PHOTO", "COURT_ORDER_PDF"]);

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth();
    const formData = await request.formData();

    const rawEntityType = formData.get("entityType");
    const entityType: EvidenceEntityType = entityTypeSchema.parse(
      typeof rawEntityType === "string" ? rawEntityType : "PROPERTY_IMAGE"
    );

    const rawEntityId = formData.get("entityId");
    const entityId =
      typeof rawEntityId === "string" && z.string().uuid().safeParse(rawEntityId).success
        ? rawEntityId
        : UNLINKED_FILE;

    const candidateFiles: File[] = [];
    for (const entry of formData.getAll("files")) {
      if (entry instanceof File) candidateFiles.push(entry);
    }
    const singleFile = formData.get("file");
    if (singleFile instanceof File) {
      candidateFiles.push(singleFile);
    }

    if (candidateFiles.length === 0) {
      return apiError("At least one file is required", 400, "NO_FILES");
    }
    if (candidateFiles.length > MAX_FILES_PER_REQUEST) {
      return apiError(`Maximum ${MAX_FILES_PER_REQUEST} files allowed per upload`, 400, "TOO_MANY_FILES");
    }

    const writtenFiles: Array<Awaited<ReturnType<typeof persistEvidenceToDisk>>> = [];

    try {
      for (const file of candidateFiles) {
        const arrayBuf = await file.arrayBuffer();
        const rawBuffer = Buffer.from(arrayBuf);
        const saved = await persistEvidenceToDisk({
          rawBuffer,
          originalFilename: file.name,
          entityType,
        });
        writtenFiles.push(saved);
      }

      const uploadedRecords = await prisma.$transaction(async (tx) => {
        const rows = [];
        for (const saved of writtenFiles) {
          const mediaFile = await tx.mediaFile.create({
            data: {
              id: saved.fileUuid,
              entityType,
              entityId,
              storagePath: saved.storagePath,
              originalFilename: saved.sanitizedOriginalFilename,
              mimeType: saved.mimeType,
              byteSize: BigInt(saved.byteSize),
              sha256Checksum: saved.sha256Checksum,
              uploadedBy: user.id,
            },
          });
          rows.push({
            id: mediaFile.id,
            entityType: mediaFile.entityType,
            originalFilename: mediaFile.originalFilename,
            mimeType: mediaFile.mimeType,
            byteSize: Number(mediaFile.byteSize),
            sha256Checksum: mediaFile.sha256Checksum,
          });
        }
        return rows;
      });

      await writeAuditLog({
        actorUserId: user.id,
        actorRole: user.role,
        action: "FILE_UPLOAD",
        resourceType: "MEDIA_FILE",
        resourceId: uploadedRecords.map((r) => r.id).join(","),
        ipAddress: extractClientIp(request.headers),
        userAgent: request.headers.get("user-agent"),
        metadata: {
          entityType,
          count: uploadedRecords.length,
          checksums: uploadedRecords.map((r) => r.sha256Checksum),
        },
      });

      return apiOk(
        {
          files: uploadedRecords,
          fileIds: uploadedRecords.map((r) => r.id),
        },
        `${uploadedRecords.length} evidence file(s) verified & stored`,
        201
      );
    } catch (uploadErr) {
      await Promise.all(
        writtenFiles.map((w) => fs.unlink(resolveSafeStoragePath(w.storagePath)).catch(() => undefined))
      );
      throw uploadErr;
    }
  } catch (err) {
    return handleApiError(err, { route: "POST /api/upload" });
  }
}
