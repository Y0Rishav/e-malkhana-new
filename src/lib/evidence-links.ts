import type { Prisma } from "@/generated/prisma/client";
import { ConflictError } from "./api-response";
import type { EvidenceEntityType } from "./file-storage";

export const UNLINKED_FILE = "00000000-0000-0000-0000-000000000000";

// Claim the files in the same transaction as the exhibit or disposal. Two saves
// can both pass an earlier availability check, but only one can claim the upload.
export async function linkEvidence(
  tx: Prisma.TransactionClient,
  propertyId: string,
  uploadedBy: string,
  entityType: EvidenceEntityType,
  fileIds: string[]
) {
  const result = await tx.mediaFile.updateMany({
    where: { id: { in: fileIds }, uploadedBy, entityType, entityId: UNLINKED_FILE },
    data: { entityId: propertyId },
  });
  if (result.count !== fileIds.length) {
    throw new ConflictError("Evidence is unavailable or already linked. Check the attachments and try again.");
  }
}
