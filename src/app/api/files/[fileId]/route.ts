import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import { Readable } from "node:stream";
import { z } from "zod";
import { ForbiddenError, handleApiError, NotFoundError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { assertCanAccessProperty, requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { resolveSafeStoragePath } from "@/lib/file-storage";

export async function GET(
  request: Request,
  context: { params: Promise<{ fileId: string }> }
) {
  try {
    const user = await requireApiAuth();
    const { fileId } = await context.params;

    if (!z.string().uuid().safeParse(fileId).success) {
      throw new NotFoundError("Invalid file identifier");
    }

    const mediaFile = await prisma.mediaFile.findUnique({
      where: { id: fileId },
      include: {
        propertyImages: { select: { propertyId: true }, take: 1 },
        disposalPhotoFor: { select: { propertyId: true }, take: 1 },
        disposalCourtPdf: { select: { propertyId: true }, take: 1 },
      },
    });

    if (!mediaFile) {
      throw new NotFoundError("Evidence file not found");
    }

    // Resolve linked parent property for strict RBAC/ABAC verification
    const linkedPropertyId =
      mediaFile.propertyImages[0]?.propertyId ??
      mediaFile.disposalPhotoFor[0]?.propertyId ??
      mediaFile.disposalCourtPdf[0]?.propertyId ??
      (mediaFile.entityType === "PROPERTY_IMAGE" &&
      mediaFile.entityId !== "00000000-0000-0000-0000-000000000000"
        ? mediaFile.entityId
        : null);

    if (linkedPropertyId) {
      await assertCanAccessProperty(user, linkedPropertyId);
    } else if (user.role !== "ADMIN" && mediaFile.uploadedBy !== user.id) {
      throw new ForbiddenError("You are not authorized to access this unlinked evidence file");
    }

    const absolutePath = resolveSafeStoragePath(mediaFile.storagePath);
    const stat = await fs.stat(absolutePath).catch(() => null);
    if (!stat || !stat.isFile()) {
      throw new NotFoundError("Evidence file missing from storage volume");
    }

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "FILE_VIEW",
      resourceType: "MEDIA_FILE",
      resourceId: mediaFile.id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: { linkedPropertyId, mimeType: mediaFile.mimeType },
    });

    const url = new URL(request.url);
    const forceDownload = url.searchParams.get("download") === "1";
    const disposition =
      forceDownload || mediaFile.mimeType === "application/pdf" ? "attachment" : "inline";

    const nodeStream = createReadStream(absolutePath);
    const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;

    return new Response(webStream, {
      status: 200,
      headers: {
        "Content-Type": mediaFile.mimeType,
        "Content-Length": String(stat.size),
        "Content-Disposition": `${disposition}; filename="${mediaFile.originalFilename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
        "X-Evidence-SHA256": mediaFile.sha256Checksum,
      },
    });
  } catch (err) {
    return handleApiError(err, { route: "GET /api/files/[fileId]" });
  }
}
