import { z } from "zod";
import { apiError, apiOk, ConflictError, ForbiddenError, handleApiError, NotFoundError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { computeCustodyRecordHash, GENESIS_HASH } from "@/lib/hash-chain";

const actOnItemSchema = z.object({
  action: z.enum(["ACCEPTED", "REJECTED"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const user = await requireApiAuth(["SHO", "OFFICER"]);
    const { id: transferId, itemId } = await context.params;
    if (!z.string().uuid().safeParse(transferId).success || !z.string().uuid().safeParse(itemId).success) {
      return apiError("Valid transfer and item IDs are required", 400, "INVALID_TRANSFER_ID");
    }
    const body = await request.json().catch(() => null);
    const parsed = actOnItemSchema.parse(body);

    const outcome = await prisma.$transaction(async (tx) => {
      // Lock TransferRequest and item rows
      const reqRows = await tx.$queryRaw<
        Array<{ id: string; from_officer_id: string; to_officer_id: string; gd_number: string | null; status: string }>
      >`
        SELECT id, from_officer_id, to_officer_id, gd_number, status
        FROM transfer_requests
        WHERE id = ${transferId}::uuid
        FOR UPDATE
      `;

      const transferReq = reqRows[0];
      if (!transferReq) throw new NotFoundError("Transfer request not found");
      if (transferReq.to_officer_id !== user.id) {
        throw new ForbiddenError("Only the designated receiving officer can accept or reject this transfer");
      }

      const itemRows = await tx.$queryRaw<
        Array<{ id: string; item_type: "CASE" | "PROPERTY"; case_id: string | null; property_id: string | null; status: string }>
      >`
        SELECT id, item_type, case_id, property_id, status
        FROM transfer_request_items
        WHERE id = ${itemId}::uuid AND transfer_request_id = ${transferId}::uuid
        FOR UPDATE
      `;

      const item = itemRows[0];
      if (!item) throw new NotFoundError("Transfer item not found");
      if (item.status !== "PENDING") {
        throw new ConflictError(`Transfer item has already been ${item.status}`);
      }

      const fromOfficer = await tx.user.findUnique({
        where: { id: transferReq.from_officer_id },
        select: { id: true, fullName: true, officerId: true },
      });
      if (!fromOfficer) throw new NotFoundError("Sending officer record not found");

      const now = new Date();

      const appendTransferCustodyLog = async (propertyId: string, storageLocation: string) => {
        const latest = await tx.custodyLog.findFirst({
          where: { propertyId },
          orderBy: [{ movementTimestamp: "desc" }, { createdAt: "desc" }],
          select: { recordHash: true },
        });
        const prevHash = latest ? latest.recordHash.trim() : GENESIS_HASH;
        const recordHash = computeCustodyRecordHash({
          prevHash,
          propertyId,
          action: "RECEIVED",
          purpose: "TRANSFER",
          fromOfficerId: fromOfficer.officerId,
          toOfficerId: user.officerId,
          fromLocation: storageLocation,
          toLocation: storageLocation,
          movementTimestamp: now,
          handlerUserId: user.id,
        });

        await tx.custodyLog.create({
          data: {
            propertyId,
            fromOfficerName: fromOfficer.fullName,
            fromOfficerId: fromOfficer.officerId,
            toOfficerName: user.fullName,
            toOfficerId: user.officerId,
            fromLocation: storageLocation,
            toLocation: storageLocation,
            purpose: "TRANSFER",
            action: "RECEIVED",
            remarks: transferReq.gd_number
              ? `Official handover accepted via Transfer Request ${transferId} (GD No: ${transferReq.gd_number}).`
              : `Official handover accepted via Transfer Request ${transferId}.`,
            handlerUserId: user.id,
            movementTimestamp: now,
            prevHash,
            recordHash,
          },
        });
      };

      if (parsed.action === "ACCEPTED") {
        if (item.item_type === "CASE" && item.case_id) {
          const changed = await tx.case.updateMany({
            where: {
              id: item.case_id,
              status: { not: "DISPOSED" },
              OR: [{ reportingOfficerId: fromOfficer.id }, { reportedOfficerId: fromOfficer.id }],
            },
            data: { reportingOfficerId: user.id, reportedOfficerId: null },
          });
          if (!changed.count) {
            throw new ConflictError("Case closed or reassigned since the transfer was requested");
          }

          // Only transfer exhibits currently in the sending officer's custody and not awaiting a separate property transfer
          const caseProps = await tx.property.findMany({
            where: {
              caseId: item.case_id,
              currentOfficerId: fromOfficer.id,
              status: { notIn: ["DISPOSED", "RELEASED"] },
              transferItems: { none: { status: "PENDING" } },
            },
            select: { id: true, storageLocation: true },
          });

          for (const cp of caseProps) {
            const moved = await tx.property.updateMany({
              where: {
                id: cp.id,
                caseId: item.case_id,
                currentOfficerId: fromOfficer.id,
                status: { notIn: ["DISPOSED", "RELEASED"] },
                transferItems: { none: { status: "PENDING" } },
              },
              data: {
                currentOfficerId: user.id,
                lastMovementAt: now,
              },
            });
            if (!moved.count) throw new ConflictError("Case exhibits changed. Refresh and try again.");
            await appendTransferCustodyLog(cp.id, cp.storageLocation);
          }
        } else if (item.item_type === "PROPERTY" && item.property_id) {
          const lockedProps = await tx.$queryRaw<
            Array<{ id: string; status: string; current_officer_id: string; storage_location: string }>
          >`
            SELECT id, status, current_officer_id, storage_location
            FROM properties
            WHERE id = ${item.property_id}::uuid
            FOR UPDATE
          `;
          const targetProp = lockedProps[0];
          if (!targetProp) {
            throw new ConflictError("Transferred property no longer exists");
          }
          if (targetProp.status === "DISPOSED" || targetProp.status === "RELEASED") {
            throw new ConflictError(`Cannot accept transfer: property is already ${targetProp.status}`);
          }
          if (targetProp.current_officer_id !== fromOfficer.id) {
            throw new ConflictError("Cannot accept transfer: sending officer no longer holds custody of this property");
          }

          await tx.property.update({
            where: { id: targetProp.id },
            data: {
              currentOfficerId: user.id,
              lastMovementAt: now,
            },
          });
          await appendTransferCustodyLog(targetProp.id, targetProp.storage_location);
        }
      }

      await tx.transferRequestItem.update({
        where: { id: item.id },
        data: { status: parsed.action, actedAt: now },
      });

      const remainingPending = await tx.transferRequestItem.count({
        where: { transferRequestId: transferId, status: "PENDING" },
      });
      if (remainingPending === 0) {
        await tx.transferRequest.update({
          where: { id: transferId },
          data: { status: "COMPLETED" },
        });
      }

      return {
        itemId: item.id,
        action: parsed.action,
        transferCompleted: remainingPending === 0,
      };
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: parsed.action === "ACCEPTED" ? "TRANSFER_ITEM_ACCEPTED" : "TRANSFER_ITEM_REJECTED",
      resourceType: "TRANSFER_REQUEST",
      resourceId: transferId,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: { itemId, action: parsed.action },
    });

    return apiOk(outcome, `Transfer item ${parsed.action.toLowerCase()}`);
  } catch (err) {
    return handleApiError(err, { route: "PATCH /api/transfers/[id]/items/[itemId]" });
  }
}
