import { z } from "zod";
import type { CustodyAction, CustodyPurpose, PropertyStatus } from "@/generated/prisma/client";
import { apiError, apiOk, AppError, handleApiError, NotFoundError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import {
  assertCanAccessProperty,
  assertCanMutateCustody,
  requireApiAuth,
} from "@/lib/authz";
import { prisma } from "@/lib/db";
import { computeCustodyRecordHash, GENESIS_HASH, verifyCustodyChain } from "@/lib/hash-chain";

const createCustodySchema = z.object({
  propertyId: z.string().uuid("Valid propertyId is required"),
  fromOfficerId: z.string().trim().min(2, "Handing-over officer Service ID is required").max(64),
  toOfficerId: z.string().trim().max(64).optional().nullable(),
  fromLocation: z.string().trim().min(2, "Origin location is required").max(200),
  toLocation: z.string().trim().min(2, "Destination location is required").max(200),
  purpose: z.enum(["COURT", "FSL", "ANALYSIS", "STORAGE", "DISPOSAL", "RELEASE", "TRANSFER"]),
  action: z.enum(["MOVED", "RECEIVED", "DISPOSED", "RELEASED"]),
  remarks: z.string().trim().max(1000).optional().nullable(),
  movementTimestamp: z.string().datetime().optional(),
});

function resolveNextPropertyStatus(action: CustodyAction, purpose: CustodyPurpose): PropertyStatus {
  if (action === "DISPOSED") return "DISPOSED";
  if (action === "RELEASED") return "RELEASED";
  if (action === "MOVED") return "IN_TRANSIT";
  // RECEIVED
  if (purpose === "FSL" || purpose === "ANALYSIS") return "IN_LAB";
  if (purpose === "COURT") return "IN_COURT";
  return "SEIZED";
}

export async function GET(request: Request) {
  try {
    const user = await requireApiAuth();
    const { searchParams } = new URL(request.url);
    const propertyId = searchParams.get("propertyId")?.trim() || "";

    if (!z.string().uuid().safeParse(propertyId).success) {
      return apiError("Valid propertyId query parameter is required", 400, "INVALID_PROPERTY_ID");
    }

    await assertCanAccessProperty(user, propertyId);

    const logs = await prisma.custodyLog.findMany({
      where: { propertyId },
      orderBy: [{ movementTimestamp: "asc" }, { createdAt: "asc" }],
      include: {
        handler: { select: { id: true, fullName: true, officerId: true, role: true } },
      },
    });

    const verification = verifyCustodyChain(
      logs.map((l) => ({
        id: l.id,
        prevHash: l.prevHash,
        recordHash: l.recordHash,
        propertyId: l.propertyId,
        action: l.action,
        purpose: l.purpose,
        fromOfficerId: l.fromOfficerId,
        toOfficerId: l.toOfficerId,
        fromLocation: l.fromLocation,
        toLocation: l.toLocation,
        movementTimestamp: l.movementTimestamp,
        handlerUserId: l.handlerUserId,
      }))
    );

    return apiOk({ logs, verification }, "Custody trail retrieved");
  } catch (err) {
    return handleApiError(err, { route: "GET /api/custody" });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth();
    const body = await request.json().catch(() => null);
    const parsed = createCustodySchema.parse(body);

    if (parsed.action === "DISPOSED") {
      return apiError("Use the Court Disposal workflow (/api/disposal) for final disposal", 400, "USE_DISPOSAL_API");
    }

    const fromCode = parsed.fromOfficerId.toUpperCase();
    const toCode = parsed.toOfficerId ? parsed.toOfficerId.trim().toUpperCase() : null;

    const [fromUser, toUser] = await Promise.all([
      prisma.user.findUnique({
        where: { officerId: fromCode },
        select: { id: true, fullName: true, officerId: true, status: true },
      }),
      toCode
        ? prisma.user.findUnique({
            where: { officerId: toCode },
            select: { id: true, fullName: true, officerId: true, status: true },
          })
        : Promise.resolve(null),
    ]);

    if (!fromUser || fromUser.status !== "ACTIVE") {
      return apiError(`Invalid or inactive handing-over officer ID: ${fromCode}`, 400, "INVALID_FROM_OFFICER");
    }
    if (toCode && (!toUser || toUser.status !== "ACTIVE")) {
      return apiError(`Invalid or inactive receiving officer ID: ${toCode}`, 400, "INVALID_TO_OFFICER");
    }

    const movementTimestamp = parsed.movementTimestamp ? new Date(parsed.movementTimestamp) : new Date();
    if (movementTimestamp.getTime() > Date.now() + 60_000) {
      return apiError("Custody movement timestamp cannot be in the future", 400, "FUTURE_MOVEMENT_TIMESTAMP");
    }

    const result = await prisma.$transaction(async (tx) => {
      // Row-level lock prevents concurrent hash-chain forks on the same property
      const lockedRows = await tx.$queryRaw<
        Array<{ id: string; status: PropertyStatus; current_officer_id: string; police_station_id: string }>
      >`
        SELECT id, status, current_officer_id, police_station_id
        FROM properties
        WHERE id = ${parsed.propertyId}::uuid
        FOR UPDATE
      `;

      const locked = lockedRows[0];
      if (!locked) {
        throw new NotFoundError("Property not found");
      }

      assertCanMutateCustody(user, {
        currentOfficerId: locked.current_officer_id,
        policeStationId: locked.police_station_id,
        status: locked.status,
      });

      const latestLog = await tx.custodyLog.findFirst({
        where: { propertyId: locked.id },
        orderBy: [{ movementTimestamp: "desc" }, { createdAt: "desc" }],
        select: { recordHash: true, movementTimestamp: true },
      });

      if (latestLog && movementTimestamp < latestLog.movementTimestamp) {
        throw new AppError(
          "Movement timestamp cannot precede the previous custody entry",
          400,
          "BACKDATED_MOVEMENT_TIMESTAMP"
        );
      }

      const prevHash = latestLog ? latestLog.recordHash.trim() : GENESIS_HASH;
      const recordHash = computeCustodyRecordHash({
        prevHash,
        propertyId: locked.id,
        action: parsed.action,
        purpose: parsed.purpose,
        fromOfficerId: fromUser.officerId,
        toOfficerId: toUser?.officerId ?? null,
        fromLocation: parsed.fromLocation,
        toLocation: parsed.toLocation,
        movementTimestamp,
        handlerUserId: user.id,
      });

      const createdLog = await tx.custodyLog.create({
        data: {
          propertyId: locked.id,
          fromOfficerName: fromUser.fullName,
          fromOfficerId: fromUser.officerId,
          toOfficerName: toUser?.fullName ?? null,
          toOfficerId: toUser?.officerId ?? null,
          fromLocation: parsed.fromLocation,
          toLocation: parsed.toLocation,
          purpose: parsed.purpose as CustodyPurpose,
          action: parsed.action as CustodyAction,
          remarks: parsed.remarks ?? null,
          handlerUserId: user.id,
          movementTimestamp,
          prevHash,
          recordHash,
        },
      });

      const nextStatus = resolveNextPropertyStatus(
        parsed.action as CustodyAction,
        parsed.purpose as CustodyPurpose
      );

      const nextOfficerId =
        toUser && (parsed.purpose === "TRANSFER" || parsed.action === "RECEIVED")
          ? toUser.id
          : locked.current_officer_id;

      const updatedProperty = await tx.property.update({
        where: { id: locked.id },
        data: {
          status: nextStatus,
          lastMovementAt: movementTimestamp,
          currentOfficerId: nextOfficerId,
          storageLocation: parsed.action === "RECEIVED" ? parsed.toLocation : undefined,
        },
      });

      return { createdLog, updatedProperty };
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "CUSTODY_LOG_CREATE",
      resourceType: "PROPERTY",
      resourceId: parsed.propertyId,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        custodyLogId: result.createdLog.id,
        action: parsed.action,
        purpose: parsed.purpose,
        recordHash: result.createdLog.recordHash,
      },
    });

    return apiOk(result, "Hash-chained custody entry recorded", 201);
  } catch (err) {
    return handleApiError(err, { route: "POST /api/custody" });
  }
}
