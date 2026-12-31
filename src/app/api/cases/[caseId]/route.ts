import { getTodayISTIso } from "@/lib/constants";
import { z } from "zod";
import type { CaseStatus, CrimeType } from "@/generated/prisma/client";
import { apiError, apiOk, handleApiError, NotFoundError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { assertCanAccessCase, requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";

const updateCaseSchema = z.object({
  policeStationId: z.string().uuid("Valid police station is required"),
  crimeNumber: z.string().trim().min(1, "Crime / FIR number is required").max(64),
  crimeYear: z.coerce.number().int().min(1950).max(2100),
  crimeType: z.enum([
    "THEFT",
    "ROBBERY",
    "BURGLARY",
    "MURDER",
    "ASSAULT",
    "FRAUD",
    "KIDNAPPING",
    "DACOITY",
    "CYBER_CRIME",
    "DRUG_OFFENCE",
    "ARMS_ACT",
    "DOMESTIC_VIOLENCE",
    "SEXUAL_OFFENCE",
    "CHEATING",
    "OTHER",
  ]),
  investigatingOfficerId: z.string().trim().min(2, "Investigating Officer ID is required").max(64),
  firDate: z.iso.date(),
  actAndLaw: z.array(z.string().trim().min(1).max(100)).min(1, "Select at least one Act/Law"),
  section: z.array(z.string().trim().min(1).max(100)).min(1, "Select at least one Section"),
  status: z.enum(["PENDING", "UNDER_INVESTIGATION", "IN_COURT", "DISPOSED"]),
  disposalNarrative: z.string().trim().max(2000).optional().nullable(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ caseId: string }> }
) {
  try {
    const user = await requireApiAuth();
    const { caseId } = await context.params;
    if (!z.string().uuid().safeParse(caseId).success) {
      throw new NotFoundError("Invalid case ID");
    }
    const caseRecord = await assertCanAccessCase(user, caseId);
    return apiOk(caseRecord, "Case details loaded");
  } catch (err) {
    return handleApiError(err, { route: "GET /api/cases/[caseId]" });
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ caseId: string }> }
) {
  try {
    const actor = await requireApiAuth(["ADMIN"]);
    const { caseId } = await context.params;
    if (!z.string().uuid().safeParse(caseId).success) {
      throw new NotFoundError("Invalid case ID");
    }

    const body = await request.json().catch(() => null);
    const parsed = updateCaseSchema.parse(body);

    const firDate = new Date(`${parsed.firDate}T00:00:00.000Z`);
    const todayEnd = new Date(`${getTodayISTIso()}T23:59:59.999Z`);
    if (firDate > todayEnd) {
      return apiError("FIR date cannot be in the future", 400, "FUTURE_FIR_DATE");
    }

    const ioCode = parsed.investigatingOfficerId.toUpperCase();
    const [existing, station, ioUser] = await Promise.all([
      prisma.case.findUnique({ where: { id: caseId } }),
      prisma.policeStation.findUnique({
        where: { id: parsed.policeStationId },
        select: { id: true, status: true },
      }),
      prisma.user.findUnique({
        where: { officerId: ioCode },
        select: { id: true, fullName: true, officerId: true, status: true },
      }),
    ]);

    if (!existing) throw new NotFoundError("Case not found");
    if (!station || station.status !== "ACTIVE") {
      return apiError("Selected police station does not exist or is inactive", 400, "INVALID_STATION");
    }
    if (!ioUser || ioUser.status !== "ACTIVE") {
      return apiError(`No active officer found with Service ID ${ioCode}`, 400, "INVALID_IO");
    }

    const normalizedCrimeNumber = parsed.crimeNumber.toUpperCase();
    const caseNumber = `${normalizedCrimeNumber}/${parsed.crimeYear}`;
    const statusChanged = existing.status !== parsed.status;

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.case.update({
        where: { id: caseId },
        data: {
          policeStationId: parsed.policeStationId,
          crimeNumber: normalizedCrimeNumber,
          crimeYear: parsed.crimeYear,
          caseNumber,
          crimeType: parsed.crimeType as CrimeType,
          investigatingOfficerId: ioUser.officerId,
          investigatingOfficerName: ioUser.fullName,
          firDate,
          actAndLaw: Array.from(new Set(parsed.actAndLaw)),
          section: Array.from(new Set(parsed.section)),
          status: parsed.status as CaseStatus,
          statusUpdatedAt: statusChanged ? new Date() : existing.statusUpdatedAt,
          disposalNarrative: parsed.disposalNarrative ? parsed.disposalNarrative : null,
        },
      });

      // Keep linked properties' policeStationId aligned if Admin reassigned station
      if (existing.policeStationId !== parsed.policeStationId) {
        await tx.property.updateMany({
          where: { caseId },
          data: { policeStationId: parsed.policeStationId },
        });
      }

      return saved;
    });

    await writeAuditLog({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "CASE_ADMIN_UPDATE",
      resourceType: "CASE",
      resourceId: updated.id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        beforeCaseNumber: existing.caseNumber,
        afterCaseNumber: updated.caseNumber,
        beforeStatus: existing.status,
        afterStatus: updated.status,
        beforeStationId: existing.policeStationId,
        afterStationId: updated.policeStationId,
      },
    });

    return apiOk(updated, `Case ${updated.caseNumber} updated`);
  } catch (err) {
    return handleApiError(err, { route: "PUT /api/cases/[caseId]" });
  }
}
