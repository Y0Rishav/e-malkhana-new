import { linkEvidence, UNLINKED_FILE } from "@/lib/evidence-links";
import { getTodayISTIso } from "@/lib/constants";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { Prisma, PropertyStatus } from "@/generated/prisma/client";
import { apiError, apiOk, handleApiError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { assertCanAccessCase, getScopedPropertyWhere, requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { computeCustodyRecordHash, GENESIS_HASH } from "@/lib/hash-chain";

const createPropertySchema = z.object({
  caseId: z.string().uuid().nullable().optional(),
  propertyType: z.enum(["CASE_RELATED", "KURKI", "UNCLAIMED"]),
  gdNumber: z.string().trim().max(64).optional().nullable(),
  gdDate: z.iso.date().optional().nullable(),
  seizureDate: z.iso.date(),
  category: z.string().trim().min(2, "Category is required").max(100),
  belongingTo: z.enum(["ACCUSED", "COMPLAINANT", "UNKNOWN"]),
  natureOfProperty: z.string().trim().min(2, "Nature of property is required").max(150),
  quantity: z.coerce.number().min(0, "Quantity cannot be negative").max(1_000_000_000),
  units: z.string().trim().min(1, "Units are required").max(50),
  description: z.string().trim().min(5, "Physical description is required").max(2000),
  storageLocation: z.string().trim().min(2, "Storage location is required").max(200),
  serialNumber: z.string().trim().max(120).optional().nullable(),
  mediaFileIds: z.array(z.string().uuid()).min(1, "At least one property photograph is required").max(5),
});

function generatePropertyTag(): string {
  return `PROP-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function GET(request: Request) {
  try {
    const user = await requireApiAuth();
    const { searchParams } = new URL(request.url);

    const mode = searchParams.get("mode")?.trim().toUpperCase() || "ALL";
    const q = searchParams.get("q")?.trim() || "";
    const propertyTag = searchParams.get("propertyTag")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";
    const status = searchParams.get("status")?.trim().toUpperCase() || "";
    const seizureDateFrom = searchParams.get("seizureDateFrom")?.trim() || "";
    const seizureDateTo = searchParams.get("seizureDateTo")?.trim() || "";
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "25", 10) || 25));

    const filters: Prisma.PropertyWhereInput[] = [getScopedPropertyWhere(user)];

    if (mode === "CASE_PROPERTY") {
      filters.push({ caseId: { not: null } });
    } else if (mode === "UNCLAIMED") {
      filters.push({ caseId: null });
    }

    if (propertyTag) {
      filters.push({ propertyTag: { contains: propertyTag, mode: "insensitive" } });
    }
    if (category) {
      filters.push({ category: { equals: category, mode: "insensitive" } });
    }
    if (
      status === "SEIZED" ||
      status === "IN_TRANSIT" ||
      status === "IN_LAB" ||
      status === "IN_COURT" ||
      status === "DISPOSED" ||
      status === "RELEASED"
    ) {
      filters.push({ status: status as PropertyStatus });
    }
    if (seizureDateFrom || seizureDateTo) {
      const range: Prisma.DateTimeFilter = {};
      if (seizureDateFrom) {
        if (!z.iso.date().safeParse(seizureDateFrom).success) {
          return apiError("Invalid seizureDateFrom filter (expected YYYY-MM-DD)", 400, "INVALID_DATE_FILTER");
        }
        range.gte = new Date(`${seizureDateFrom}T00:00:00.000Z`);
      }
      if (seizureDateTo) {
        if (!z.iso.date().safeParse(seizureDateTo).success) {
          return apiError("Invalid seizureDateTo filter (expected YYYY-MM-DD)", 400, "INVALID_DATE_FILTER");
        }
        range.lte = new Date(`${seizureDateTo}T23:59:59.999Z`);
      }
      filters.push({ seizureDate: range });
    }
    if (q) {
      filters.push({
        OR: [
          { propertyTag: { contains: q, mode: "insensitive" } },
          { natureOfProperty: { contains: q, mode: "insensitive" } },
          { serialNumber: { contains: q, mode: "insensitive" } },
          { storageLocation: { contains: q, mode: "insensitive" } },
          { gdNumber: { contains: q, mode: "insensitive" } },
        ],
      });
    }

    const where: Prisma.PropertyWhereInput = { AND: filters };

    const [items, totalCount] = await Promise.all([
      prisma.property.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          case: { select: { id: true, caseNumber: true, crimeType: true, status: true } },
          policeStation: { select: { id: true, name: true, district: true } },
          currentOfficer: { select: { id: true, fullName: true, officerId: true } },
        },
      }),
      prisma.property.count({ where }),
    ]);

    return apiOk(
      {
        items,
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
      "Properties retrieved"
    );
  } catch (err) {
    return handleApiError(err, { route: "GET /api/properties" });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["SHO", "OFFICER"]);
    const body = await request.json().catch(() => null);
    const parsed = createPropertySchema.parse(body);

    const seizureDate = new Date(`${parsed.seizureDate}T00:00:00.000Z`);
    const todayEnd = new Date(`${getTodayISTIso()}T23:59:59.999Z`);
    if (seizureDate > todayEnd) {
      return apiError("Seizure date cannot be in the future", 400, "FUTURE_SEIZURE_DATE");
    }

    let policeStationId = user.policeStationId;
    let resolvedCaseId: string | null = null;

    if (parsed.caseId) {
      const parentCase = await assertCanAccessCase(user, parsed.caseId);
      if (parentCase.status === "DISPOSED") {
        return apiError("Cannot attach new property to an already disposed case", 400, "CASE_DISPOSED");
      }
      resolvedCaseId = parentCase.id;
      policeStationId = parentCase.policeStationId;
    }

    if (parsed.propertyType === "UNCLAIMED" && resolvedCaseId) {
      return apiError("Unclaimed property cannot be linked directly at standalone intake; use CASE_RELATED or KURKI for case exhibits", 400, "INVALID_PROPERTY_TYPE");
    }

    // Verify all referenced media files exist, are unlinked, and were uploaded by this user
    const mediaFiles = await prisma.mediaFile.findMany({
      where: {
        id: { in: parsed.mediaFileIds },
        uploadedBy: user.id,
        entityType: "PROPERTY_IMAGE",
        entityId: UNLINKED_FILE,
      },
      select: { id: true },
    });
    if (mediaFiles.length !== parsed.mediaFileIds.length) {
      return apiError("One or more uploaded evidence image IDs are invalid or already linked", 400, "INVALID_MEDIA_FILES");
    }

    const gdNumber =
      parsed.propertyType === "UNCLAIMED" && parsed.gdNumber ? parsed.gdNumber.trim().toUpperCase() : null;
    const gdDate =
      parsed.propertyType === "UNCLAIMED" && parsed.gdDate
        ? new Date(`${parsed.gdDate}T00:00:00.000Z`)
        : null;
    if (gdDate && gdDate > todayEnd) {
      return apiError("GD date cannot be in the future", 400, "FUTURE_GD_DATE");
    }

    const createWithTagRetry = async (attempt = 0): Promise<Awaited<ReturnType<typeof prisma.property.create>>> => {
      try {
        return await prisma.$transaction(async (tx) => {
          const propertyTag = generatePropertyTag();
          const qrToken = randomBytes(24).toString("hex");

          const property = await tx.property.create({
            data: {
              caseId: resolvedCaseId,
              policeStationId,
              propertyTag,
              propertyType: parsed.propertyType,
              gdNumber,
              gdDate,
              seizureDate,
              category: parsed.category,
              belongingTo: parsed.belongingTo,
              natureOfProperty: parsed.natureOfProperty,
              quantity: parsed.quantity,
              units: parsed.units,
              description: parsed.description,
              storageLocation: parsed.storageLocation,
              serialNumber: parsed.serialNumber ? parsed.serialNumber.trim().toUpperCase() : null,
              qrToken,
              status: "SEIZED",
              seizingOfficerId: user.id,
              currentOfficerId: user.id,
            },
          });

          await tx.propertyImage.createMany({
            data: parsed.mediaFileIds.map((fileId, idx) => ({
              propertyId: property.id,
              mediaFileId: fileId,
              sortOrder: idx,
            })),
          });

          await linkEvidence(tx, property.id, user.id, "PROPERTY_IMAGE", parsed.mediaFileIds);

          const movementTimestamp = new Date();
          const recordHash = computeCustodyRecordHash({
            prevHash: GENESIS_HASH,
            propertyId: property.id,
            action: "RECEIVED",
            purpose: "STORAGE",
            fromOfficerId: user.officerId,
            toOfficerId: user.officerId,
            fromLocation: "Seizure Spot / Panchnama",
            toLocation: parsed.storageLocation,
            movementTimestamp,
            handlerUserId: user.id,
          });

          await tx.custodyLog.create({
            data: {
              propertyId: property.id,
              fromOfficerName: user.fullName,
              fromOfficerId: user.officerId,
              toOfficerName: user.fullName,
              toOfficerId: user.officerId,
              fromLocation: "Seizure Spot / Panchnama",
              toLocation: parsed.storageLocation,
              purpose: "STORAGE",
              action: "RECEIVED",
              remarks: "Initial Malkhana property registration and seal verification.",
              handlerUserId: user.id,
              movementTimestamp,
              prevHash: GENESIS_HASH,
              recordHash,
            },
          });

          return property;
        });
      } catch (err) {
        const isTagCollision =
          typeof err === "object" &&
          err !== null &&
          (err as { code?: string; meta?: { target?: unknown } }).code === "P2002" &&
          String((err as { meta?: { target?: unknown } }).meta?.target ?? "").includes("property_tag");
        if (isTagCollision && attempt < 3) {
          return createWithTagRetry(attempt + 1);
        }
        throw err;
      }
    };

    const created = await createWithTagRetry();

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "PROPERTY_CREATE",
      resourceType: "PROPERTY",
      resourceId: created.id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        propertyTag: created.propertyTag,
        caseId: created.caseId,
        propertyType: created.propertyType,
      },
    });

    return apiOk(created, `Property ${created.propertyTag} registered`, 201);
  } catch (err) {
    return handleApiError(err, { route: "POST /api/properties" });
  }
}
