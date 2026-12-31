import { linkEvidence, UNLINKED_FILE } from "@/lib/evidence-links";
import { getTodayISTIso } from "@/lib/constants";
import { z } from "zod";
import type { DisposalType, PropertyStatus } from "@/generated/prisma/client";
import { apiError, apiOk, handleApiError, NotFoundError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { assertCanDisposeProperty, requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { computeCustodyRecordHash, GENESIS_HASH } from "@/lib/hash-chain";


const disposalSchema = z
  .object({
    propertyId: z.string().uuid("Valid propertyId is required"),
    disposalType: z.enum(["RETURNED", "DESTROYED", "AUCTIONED", "COURT_CUSTODY", "JIMMENAMA"]),
    courtOrderReference: z.string().trim().min(3, "Court order reference / GD number is required").max(150),
    disposalDate: z.iso.date(),
    disposalAuthority: z.string().trim().min(3, "Magistrate / Authority name is required").max(150),
    remarks: z.string().trim().max(1000).optional().nullable(),
    disposalPhotoFileId: z.string().uuid().optional().nullable(),
    courtOrderPdfFileId: z.string().uuid().optional().nullable(),
    receiverName: z.string().trim().max(150).optional().nullable(),
    receiverMobile: z.string().trim().max(20).optional().nullable(),
    receiverAadhaar: z.string().trim().max(20).optional().nullable(),
    receiverAddress: z.string().trim().max(500).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.disposalType !== "JIMMENAMA") return;

    if (!data.receiverName || data.receiverName.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["receiverName"],
        message: "Receiver name is required for Jimmenama",
      });
    }

    const normalizedMobile = (data.receiverMobile || "").replace(/[\s-]/g, "");
    if (!/^\d{10,15}$/.test(normalizedMobile)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["receiverMobile"],
        message: "Valid 10-digit receiver mobile number is required for Jimmenama",
      });
    }

    const normalizedAadhaar = (data.receiverAadhaar || "").replace(/[\s-]/g, "");
    if (!/^\d{12}$/.test(normalizedAadhaar)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["receiverAadhaar"],
        message: "Valid 12-digit Aadhaar number is required for Jimmenama",
      });
    }

    if (!data.receiverAddress || data.receiverAddress.trim().length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["receiverAddress"],
        message: "Receiver full address is required for Jimmenama",
      });
    }
  });

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["ADMIN", "SHO"]);
    const body = await request.json().catch(() => null);
    const parsed = disposalSchema.parse(body);

    const disposalDate = new Date(`${parsed.disposalDate}T00:00:00.000Z`);
    const todayEnd = new Date(`${getTodayISTIso()}T23:59:59.999Z`);
    if (disposalDate > todayEnd) {
      return apiError("Disposal date cannot be in the future", 400, "FUTURE_DISPOSAL_DATE");
    }

    if (parsed.disposalPhotoFileId) {
      const photo = await prisma.mediaFile.findFirst({
        where: {
          id: parsed.disposalPhotoFileId,
          entityType: "DISPOSAL_PHOTO",
          uploadedBy: user.id,
          entityId: UNLINKED_FILE,
        },
        select: { id: true },
      });
      if (!photo) return apiError("Invalid or already-linked disposal photo file ID", 400, "INVALID_PHOTO_FILE");
    }

    if (parsed.courtOrderPdfFileId) {
      const pdf = await prisma.mediaFile.findFirst({
        where: {
          id: parsed.courtOrderPdfFileId,
          entityType: "COURT_ORDER_PDF",
          uploadedBy: user.id,
          entityId: UNLINKED_FILE,
        },
        select: { id: true },
      });
      if (!pdf) return apiError("Invalid or already-linked court order PDF file ID", 400, "INVALID_PDF_FILE");
    }

    const result = await prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<
        Array<{
          id: string;
          case_id: string | null;
          police_station_id: string;
          status: PropertyStatus;
          storage_location: string;
          current_officer_id: string;
          property_tag: string;
        }>
      >`
        SELECT id, case_id, police_station_id, status, storage_location, current_officer_id, property_tag
        FROM properties
        WHERE id = ${parsed.propertyId}::uuid
        FOR UPDATE
      `;

      const locked = lockedRows[0];
      if (!locked) {
        throw new NotFoundError("Property not found");
      }

      assertCanDisposeProperty(user, {
        policeStationId: locked.police_station_id,
        status: locked.status,
      });

      const currentCustodian = await tx.user.findUnique({
        where: { id: locked.current_officer_id },
        select: { fullName: true, officerId: true },
      });

      const isJimmenama = parsed.disposalType === "JIMMENAMA";
      const cleanMobile = isJimmenama && parsed.receiverMobile ? parsed.receiverMobile.replace(/[\s-]/g, "") : null;
      const cleanAadhaar = isJimmenama && parsed.receiverAadhaar ? parsed.receiverAadhaar.replace(/[\s-]/g, "") : null;

      const disposal = await tx.disposal.create({
        data: {
          propertyId: locked.id,
          disposalType: parsed.disposalType as DisposalType,
          courtOrderReference: parsed.courtOrderReference,
          disposalDate,
          disposalAuthority: parsed.disposalAuthority,
          remarks: parsed.remarks ?? null,
          disposalPhotoFileId: parsed.disposalPhotoFileId ?? null,
          courtOrderPdfFileId: parsed.courtOrderPdfFileId ?? null,
          receiverName: isJimmenama ? parsed.receiverName?.trim() ?? null : null,
          receiverMobile: cleanMobile,
          receiverAadhaar: cleanAadhaar,
          receiverAddress: isJimmenama ? parsed.receiverAddress?.trim() ?? null : null,
          handledBy: user.id,
        },
      });

      if (parsed.disposalPhotoFileId) {
        await linkEvidence(tx, locked.id, user.id, "DISPOSAL_PHOTO", [parsed.disposalPhotoFileId]);
      }
      if (parsed.courtOrderPdfFileId) {
        await linkEvidence(tx, locked.id, user.id, "COURT_ORDER_PDF", [parsed.courtOrderPdfFileId]);
      }

      const now = new Date();
      await tx.property.update({
        where: { id: locked.id },
        data: {
          status: "DISPOSED",
          lastMovementAt: now,
        },
      });

      // Close any pending transfer items referencing this now-disposed property
      const pendingItems = await tx.transferRequestItem.findMany({
        where: { propertyId: locked.id, status: "PENDING" },
        select: { id: true, transferRequestId: true },
      });
      if (pendingItems.length > 0) {
        await tx.transferRequestItem.updateMany({
          where: { id: { in: pendingItems.map((i) => i.id) } },
          data: { status: "REJECTED", actedAt: now },
        });
        const affectedReqIds = Array.from(new Set(pendingItems.map((i) => i.transferRequestId)));
        for (const reqId of affectedReqIds) {
          const remaining = await tx.transferRequestItem.count({
            where: { transferRequestId: reqId, status: "PENDING" },
          });
          if (remaining === 0) {
            await tx.transferRequest.update({
              where: { id: reqId },
              data: { status: "COMPLETED" },
            });
          }
        }
      }

      const latestLog = await tx.custodyLog.findFirst({
        where: { propertyId: locked.id },
        orderBy: [{ movementTimestamp: "desc" }, { createdAt: "desc" }],
        select: { recordHash: true },
      });
      const prevHash = latestLog ? latestLog.recordHash.trim() : GENESIS_HASH;
      const fromOfficerCode = currentCustodian?.officerId ?? user.officerId;
      const recordHash = computeCustodyRecordHash({
        prevHash,
        propertyId: locked.id,
        action: "DISPOSED",
        purpose: "DISPOSAL",
        fromOfficerId: fromOfficerCode,
        toOfficerId: user.officerId,
        fromLocation: locked.storage_location,
        toLocation: `Court Disposal (${parsed.disposalType})`,
        movementTimestamp: now,
        handlerUserId: user.id,
      });

      await tx.custodyLog.create({
        data: {
          propertyId: locked.id,
          fromOfficerName: currentCustodian?.fullName ?? user.fullName,
          fromOfficerId: fromOfficerCode,
          toOfficerName: user.fullName,
          toOfficerId: user.officerId,
          fromLocation: locked.storage_location,
          toLocation: `Court Disposal (${parsed.disposalType})`,
          purpose: "DISPOSAL",
          action: "DISPOSED",
          remarks: `Court Order: ${parsed.courtOrderReference} (${parsed.disposalAuthority})`,
          handlerUserId: user.id,
          movementTimestamp: now,
          prevHash,
          recordHash,
        },
      });

      let caseClosed = false;
      if (locked.case_id) {
        // Serialize the final count when two exhibits of one case are disposed together.
        await tx.$queryRaw`SELECT id FROM cases WHERE id = ${locked.case_id}::uuid FOR NO KEY UPDATE`;
        const remainingActive = await tx.property.count({
          where: {
            caseId: locked.case_id,
            status: { not: "DISPOSED" },
          },
        });
        if (remainingActive === 0) {
          await tx.case.update({
            where: { id: locked.case_id },
            data: {
              status: "DISPOSED",
              statusUpdatedAt: now,
              disposalNarrative: `All seized exhibits disposed. Final order ref: ${parsed.courtOrderReference}`,
            },
          });
          caseClosed = true;
        }
      }

      return { disposal, propertyTag: locked.property_tag, caseClosed };
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "PROPERTY_DISPOSE",
      resourceType: "PROPERTY",
      resourceId: parsed.propertyId,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        disposalType: parsed.disposalType,
        courtOrderReference: parsed.courtOrderReference,
        caseClosed: result.caseClosed,
      },
    });

    return apiOk(
      result,
      result.caseClosed
        ? `Property ${result.propertyTag} disposed and parent case automatically closed`
        : `Property ${result.propertyTag} marked DISPOSED`,
      201
    );
  } catch (err) {
    return handleApiError(err, { route: "POST /api/disposal" });
  }
}
