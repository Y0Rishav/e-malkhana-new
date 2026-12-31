import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { apiError, apiOk, ForbiddenError, handleApiError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";

const createTransferSchema = z
  .object({
    toOfficerId: z.string().uuid("Valid recipient officer ID is required"),
    transferDate: z.iso.date().optional(),
    gdNumber: z.string().trim().max(64).optional().nullable(),
    remarks: z.string().trim().max(500).optional().nullable(),
    caseIds: z.array(z.string().uuid()).optional().default([]),
    propertyIds: z.array(z.string().uuid()).optional().default([]),
  })
  .refine((data) => data.caseIds.length + data.propertyIds.length > 0, {
    message: "Select at least one case or property to transfer",
  });

export async function GET(request: Request) {
  try {
    const user = await requireApiAuth(["SHO", "OFFICER"]);
    const { searchParams } = new URL(request.url);
    const direction = searchParams.get("direction")?.toLowerCase() || "all";
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "25", 10) || 25));

    const where: Prisma.TransferRequestWhereInput =
      direction === "received"
        ? { toOfficerId: user.id }
        : direction === "sent"
          ? { fromOfficerId: user.id }
          : { OR: [{ fromOfficerId: user.id }, { toOfficerId: user.id }] };

    const [items, totalCount] = await Promise.all([
      prisma.transferRequest.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          fromOfficer: {
            select: {
              id: true,
              fullName: true,
              officerId: true,
              policeStation: { select: { name: true, district: true } },
            },
          },
          toOfficer: {
            select: {
              id: true,
              fullName: true,
              officerId: true,
              policeStation: { select: { name: true, district: true } },
            },
          },
          items: {
            include: {
              case: { select: { id: true, caseNumber: true, crimeType: true, status: true } },
              property: { select: { id: true, propertyTag: true, natureOfProperty: true, status: true } },
            },
          },
        },
      }),
      prisma.transferRequest.count({ where }),
    ]);

    return apiOk(
      {
        items,
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
      "Transfer requests retrieved"
    );
  } catch (err) {
    return handleApiError(err, { route: "GET /api/transfers" });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["SHO", "OFFICER"]);
    const body = await request.json().catch(() => null);
    const parsed = createTransferSchema.parse(body);

    if (parsed.toOfficerId === user.id) {
      return apiError("Cannot initiate a transfer to yourself", 400, "SELF_TRANSFER");
    }

    const toOfficer = await prisma.user.findUnique({
      where: { id: parsed.toOfficerId },
      select: { id: true, fullName: true, officerId: true, status: true, role: true },
    });

    if (!toOfficer || toOfficer.status !== "ACTIVE" || toOfficer.role === "ADMIN") {
      return apiError("Recipient must be an active operational officer or SHO", 400, "INVALID_RECIPIENT");
    }

    const uniqueCaseIds = Array.from(new Set(parsed.caseIds));
    const uniquePropertyIds = Array.from(new Set(parsed.propertyIds));
    const transferDate = parsed.transferDate
      ? new Date(`${parsed.transferDate}T00:00:00.000Z`)
      : new Date();

    const created = await prisma.$transaction(async (tx) => {
      if (uniqueCaseIds.length > 0) {
        const cases = await tx.case.findMany({
          where: { id: { in: uniqueCaseIds } },
          select: { id: true, caseNumber: true, status: true, reportingOfficerId: true, reportedOfficerId: true },
        });
        if (cases.length !== uniqueCaseIds.length) {
          return { error: "One or more selected cases do not exist" };
        }
        for (const c of cases) {
          if (c.reportingOfficerId !== user.id && c.reportedOfficerId !== user.id) {
            throw new ForbiddenError(`You do not own Case ${c.caseNumber} for transfer`);
          }
          if (c.status === "DISPOSED") {
            return { error: `Case ${c.caseNumber} is already disposed and cannot be transferred` };
          }
        }
      }

      if (uniquePropertyIds.length > 0) {
        const properties = await tx.property.findMany({
          where: { id: { in: uniquePropertyIds } },
          select: { id: true, caseId: true, propertyTag: true, status: true, currentOfficerId: true },
        });
        if (properties.length !== uniquePropertyIds.length) {
          return { error: "One or more selected properties do not exist" };
        }
        const selectedCaseSet = new Set(uniqueCaseIds);
        for (const p of properties) {
          if (p.currentOfficerId !== user.id) {
            throw new ForbiddenError(`You do not hold custody of Property ${p.propertyTag}`);
          }
          if (p.status === "DISPOSED" || p.status === "RELEASED") {
            return { error: `Property ${p.propertyTag} is already ${p.status}` };
          }
          if (p.caseId && selectedCaseSet.has(p.caseId)) {
            return {
              error: `Property ${p.propertyTag} is already included via its selected parent case; remove it or transfer individually`,
            };
          }
        }
      }

      const normalizedGd = parsed.gdNumber ? parsed.gdNumber.trim().toUpperCase() : null;

      const transferReq = await tx.transferRequest.create({
        data: {
          fromOfficerId: user.id,
          toOfficerId: toOfficer.id,
          transferDate,
          gdNumber: normalizedGd || null,
          status: "PENDING",
          remarks: parsed.remarks ?? null,
          items: {
            create: [
              ...uniqueCaseIds.map((caseId) => ({
                itemType: "CASE" as const,
                caseId,
                status: "PENDING" as const,
              })),
              ...uniquePropertyIds.map((propertyId) => ({
                itemType: "PROPERTY" as const,
                propertyId,
                status: "PENDING" as const,
              })),
            ],
          },
        },
        include: { items: true },
      });

      return { transferReq };
    });

    if ("error" in created && created.error) {
      return apiError(created.error, 400, "TRANSFER_VALIDATION_ERROR");
    }

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "TRANSFER_CREATE",
      resourceType: "TRANSFER_REQUEST",
      resourceId: created.transferReq!.id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        toOfficerId: toOfficer.id,
        gdNumber: created.transferReq!.gdNumber,
        caseCount: uniqueCaseIds.length,
        propertyCount: uniquePropertyIds.length,
      },
    });

    return apiOk(created.transferReq, "Transfer request initiated and awaiting recipient acceptance", 201);
  } catch (err) {
    return handleApiError(err, { route: "POST /api/transfers" });
  }
}
