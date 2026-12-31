import { linkEvidence } from "@/lib/evidence-links";
import { getTodayISTIso } from "@/lib/constants";
import { z } from "zod";
import type { BelongingTo, DisposalType, PropertyStatus, PropertyType } from "@/generated/prisma/client";
import { apiError, apiOk, handleApiError, NotFoundError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { assertCanAccessProperty, requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";

const updatePropertySchema = z.object({
  policeStationId: z.string().uuid("Valid police station is required"),
  propertyType: z.enum(["CASE_RELATED", "KURKI", "UNCLAIMED"]),
  gdNumber: z.string().trim().max(64).optional().nullable(),
  gdDate: z.iso.date().optional().nullable(),
  seizureDate: z.iso.date(),
  category: z.string().trim().min(2).max(100),
  belongingTo: z.enum(["ACCUSED", "COMPLAINANT", "UNKNOWN"]),
  natureOfProperty: z.string().trim().min(2).max(150),
  quantity: z.coerce.number().min(0).max(1_000_000_000),
  units: z.string().trim().min(1).max(50),
  storageLocation: z.string().trim().min(2).max(200),
  serialNumber: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().min(5).max(2000),
  status: z.enum(["SEIZED", "IN_TRANSIT", "IN_LAB", "IN_COURT", "DISPOSED", "RELEASED"]),
  currentOfficerId: z.string().uuid("Valid current custodian officer is required"),
  additionalMediaFileIds: z.array(z.string().uuid()).max(5).optional().default([]),
  disposalEdit: z
    .object({
      disposalType: z.enum(["RETURNED", "DESTROYED", "AUCTIONED", "COURT_CUSTODY", "JIMMENAMA"]),
      courtOrderReference: z.string().trim().min(3).max(150),
      disposalDate: z.iso.date(),
      disposalAuthority: z.string().trim().min(3).max(150),
      remarks: z.string().trim().max(1000).optional().nullable(),
      receiverName: z.string().trim().max(150).optional().nullable(),
      receiverMobile: z.string().trim().max(20).optional().nullable(),
      receiverAadhaar: z.string().trim().max(20).optional().nullable(),
      receiverAddress: z.string().trim().max(500).optional().nullable(),
    })
    .optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiAuth();
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new NotFoundError("Invalid property ID");
    }
    const property = await assertCanAccessProperty(user, id);
    return apiOk(property, "Property details loaded");
  } catch (err) {
    return handleApiError(err, { route: "GET /api/properties/[id]" });
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth(["ADMIN"]);
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new NotFoundError("Invalid property ID");
    }

    const body = await request.json().catch(() => null);
    const parsed = updatePropertySchema.parse(body);

    const seizureDate = new Date(`${parsed.seizureDate}T00:00:00.000Z`);
    const todayEnd = new Date(`${getTodayISTIso()}T23:59:59.999Z`);
    if (seizureDate > todayEnd) {
      return apiError("Seizure date cannot be in the future", 400, "FUTURE_SEIZURE_DATE");
    }

    if (parsed.gdDate && parsed.gdDate > getTodayISTIso()) {
      return apiError("GD date cannot be in the future", 400, "FUTURE_GD_DATE");
    }
    if (parsed.disposalEdit && parsed.disposalEdit.disposalDate > getTodayISTIso()) {
      return apiError("Disposal date cannot be in the future", 400, "FUTURE_DISPOSAL_DATE");
    }

    const [existing, station, custodian] = await Promise.all([
      prisma.property.findUnique({
        where: { id },
        include: { disposal: true },
      }),
      prisma.policeStation.findUnique({
        where: { id: parsed.policeStationId },
        select: { id: true, status: true },
      }),
      prisma.user.findUnique({
        where: { id: parsed.currentOfficerId },
        select: { id: true, status: true },
      }),
    ]);

    if (!existing) throw new NotFoundError("Property not found");
    if ((existing.status === "DISPOSED") !== (parsed.status === "DISPOSED")) {
      return apiError("Final disposal must be recorded through the disposal form.", 409, "DISPOSAL_REQUIRED");
    }
    if (!station || station.status !== "ACTIVE") {
      return apiError("Selected police station does not exist or is inactive", 400, "INVALID_STATION");
    }
    if (!custodian || custodian.status !== "ACTIVE") {
      return apiError("Selected custodian officer does not exist or is suspended", 400, "INVALID_CUSTODIAN");
    }

    if (parsed.disposalEdit && existing.disposal && parsed.disposalEdit.disposalType === "JIMMENAMA") {
      const mobile = (parsed.disposalEdit.receiverMobile || "").replace(/[\s-]/g, "");
      const aadhaar = (parsed.disposalEdit.receiverAadhaar || "").replace(/[\s-]/g, "");
      if (!parsed.disposalEdit.receiverName || parsed.disposalEdit.receiverName.trim().length < 2) {
        return apiError("Receiver name is required for Jimmenama", 400, "VALIDATION_ERROR");
      }
      if (!/^\d{10,15}$/.test(mobile)) {
        return apiError("Valid 10-digit receiver mobile is required for Jimmenama", 400, "VALIDATION_ERROR");
      }
      if (!/^\d{12}$/.test(aadhaar)) {
        return apiError("Valid 12-digit Aadhaar number is required for Jimmenama", 400, "VALIDATION_ERROR");
      }
      if (!parsed.disposalEdit.receiverAddress || parsed.disposalEdit.receiverAddress.trim().length < 5) {
        return apiError("Receiver address is required for Jimmenama", 400, "VALIDATION_ERROR");
      }
    }

    if (parsed.additionalMediaFileIds.length > 0) {
      const foundMedia = await prisma.mediaFile.findMany({
        where: {
          id: { in: parsed.additionalMediaFileIds },
          uploadedBy: actor.id,
          entityType: "PROPERTY_IMAGE",
        },
        select: { id: true },
      });
      if (foundMedia.length !== parsed.additionalMediaFileIds.length) {
        return apiError("One or more uploaded image IDs are invalid", 400, "INVALID_MEDIA_FILES");
      }
    }

    const gdNumber =
      parsed.propertyType === "UNCLAIMED" && parsed.gdNumber ? parsed.gdNumber.trim().toUpperCase() : null;
    const gdDate =
      parsed.propertyType === "UNCLAIMED" && parsed.gdDate
        ? new Date(`${parsed.gdDate}T00:00:00.000Z`)
        : null;

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.property.update({
        where: { id, updatedAt: existing.updatedAt },
        data: {
          policeStationId: parsed.policeStationId,
          propertyType: parsed.propertyType as PropertyType,
          gdNumber,
          gdDate,
          seizureDate,
          category: parsed.category,
          belongingTo: parsed.belongingTo as BelongingTo,
          natureOfProperty: parsed.natureOfProperty,
          quantity: parsed.quantity,
          units: parsed.units,
          storageLocation: parsed.storageLocation,
          serialNumber: parsed.serialNumber ? parsed.serialNumber.trim().toUpperCase() : null,
          description: parsed.description,
          status: parsed.status as PropertyStatus,
          currentOfficerId: parsed.currentOfficerId,
        },
      });

      if (parsed.additionalMediaFileIds.length > 0) {
        const currentCount = await tx.propertyImage.count({ where: { propertyId: id } });
        await tx.propertyImage.createMany({
          data: parsed.additionalMediaFileIds.map((fileId, idx) => ({
            propertyId: id,
            mediaFileId: fileId,
            sortOrder: currentCount + idx,
          })),
          skipDuplicates: true,
        });
        await linkEvidence(tx, id, actor.id, "PROPERTY_IMAGE", parsed.additionalMediaFileIds);
      }

      if (parsed.disposalEdit && existing.disposal) {
        const isJimmenama = parsed.disposalEdit.disposalType === "JIMMENAMA";
        await tx.disposal.update({
          where: { id: existing.disposal.id },
          data: {
            disposalType: parsed.disposalEdit.disposalType as DisposalType,
            courtOrderReference: parsed.disposalEdit.courtOrderReference,
            disposalDate: new Date(`${parsed.disposalEdit.disposalDate}T00:00:00.000Z`),
            disposalAuthority: parsed.disposalEdit.disposalAuthority,
            remarks: parsed.disposalEdit.remarks ? parsed.disposalEdit.remarks : null,
            receiverName: isJimmenama ? parsed.disposalEdit.receiverName?.trim() ?? null : null,
            receiverMobile:
              isJimmenama && parsed.disposalEdit.receiverMobile
                ? parsed.disposalEdit.receiverMobile.replace(/[\s-]/g, "")
                : null,
            receiverAadhaar:
              isJimmenama && parsed.disposalEdit.receiverAadhaar
                ? parsed.disposalEdit.receiverAadhaar.replace(/[\s-]/g, "")
                : null,
            receiverAddress: isJimmenama ? parsed.disposalEdit.receiverAddress?.trim() ?? null : null,
          },
        });
      }

      return saved;
    });

    await writeAuditLog({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "PROPERTY_ADMIN_UPDATE",
      resourceType: "PROPERTY",
      resourceId: updated.id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        propertyTag: updated.propertyTag,
        beforeStatus: existing.status,
        afterStatus: updated.status,
        beforeCustodian: existing.currentOfficerId,
        afterCustodian: updated.currentOfficerId,
      },
    });

    return apiOk(updated, `Property ${updated.propertyTag} updated`);
  } catch (err) {
    return handleApiError(err, { route: "PUT /api/properties/[id]" });
  }
}
