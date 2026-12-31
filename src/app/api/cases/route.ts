import { getTodayISTIso } from "@/lib/constants";
import { z } from "zod";
import type { CaseStatus, CrimeType, Prisma } from "@/generated/prisma/client";
import { apiError, apiOk, handleApiError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { getScopedCaseWhere, requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";

const createCaseSchema = z.object({
  policeStationId: z.string().uuid().optional(),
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
});

export async function GET(request: Request) {
  try {
    const user = await requireApiAuth();
    const { searchParams } = new URL(request.url);

    const q = searchParams.get("q")?.trim() || "";
    const status = searchParams.get("status")?.trim().toUpperCase() || "";
    const crimeNumber = searchParams.get("crimeNumber")?.trim() || "";
    const policeStationId = searchParams.get("policeStationId")?.trim() || "";
    const firDateFrom = searchParams.get("firDateFrom")?.trim() || "";
    const firDateTo = searchParams.get("firDateTo")?.trim() || "";
    const actAndLaw = searchParams.get("actAndLaw")?.trim() || "";
    const section = searchParams.get("section")?.trim() || "";
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "25", 10) || 25));

    const filters: Prisma.CaseWhereInput[] = [getScopedCaseWhere(user)];

    if (status === "PENDING" || status === "UNDER_INVESTIGATION" || status === "IN_COURT" || status === "DISPOSED") {
      filters.push({ status: status as CaseStatus });
    }
    if (crimeNumber) {
      filters.push({ crimeNumber: { contains: crimeNumber, mode: "insensitive" } });
    }
    if (policeStationId && z.string().uuid().safeParse(policeStationId).success) {
      filters.push({ policeStationId });
    }
    if (firDateFrom || firDateTo) {
      const dateRange: Prisma.DateTimeFilter = {};
      if (firDateFrom) {
        if (!z.iso.date().safeParse(firDateFrom).success) {
          return apiError("Invalid firDateFrom filter (expected YYYY-MM-DD)", 400, "INVALID_DATE_FILTER");
        }
        dateRange.gte = new Date(`${firDateFrom}T00:00:00.000Z`);
      }
      if (firDateTo) {
        if (!z.iso.date().safeParse(firDateTo).success) {
          return apiError("Invalid firDateTo filter (expected YYYY-MM-DD)", 400, "INVALID_DATE_FILTER");
        }
        dateRange.lte = new Date(`${firDateTo}T23:59:59.999Z`);
      }
      filters.push({ firDate: dateRange });
    }
    if (actAndLaw) {
      filters.push({ actAndLaw: { has: actAndLaw } });
    }
    if (section) {
      filters.push({ section: { has: section } });
    }
    if (q) {
      const numericYear = /^\d{4}$/.test(q) ? Number.parseInt(q, 10) : null;
      const orClauses: Prisma.CaseWhereInput[] = [
        { caseNumber: { contains: q, mode: "insensitive" } },
        { crimeNumber: { contains: q, mode: "insensitive" } },
        { investigatingOfficerName: { contains: q, mode: "insensitive" } },
        { investigatingOfficerId: { contains: q, mode: "insensitive" } },
      ];
      if (numericYear) {
        orClauses.push({ crimeYear: numericYear });
      }
      filters.push({ OR: orClauses });
    }

    const where: Prisma.CaseWhereInput = { AND: filters };

    const [items, totalCount] = await Promise.all([
      prisma.case.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          policeStation: { select: { id: true, name: true, sarkariId: true, district: true } },
          reportingOfficer: { select: { id: true, fullName: true, officerId: true } },
          _count: { select: { properties: true } },
        },
      }),
      prisma.case.count({ where }),
    ]);

    return apiOk(
      {
        items,
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
      "Cases retrieved"
    );
  } catch (err) {
    return handleApiError(err, { route: "GET /api/cases" });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiAuth(["SHO", "OFFICER"]);
    const body = await request.json().catch(() => null);
    const parsed = createCaseSchema.parse(body);

    const firDate = new Date(`${parsed.firDate}T00:00:00.000Z`);
    const todayEnd = new Date(`${getTodayISTIso()}T23:59:59.999Z`);
    if (firDate > todayEnd) {
      return apiError("FIR date cannot be in the future", 400, "FUTURE_FIR_DATE");
    }

    // OFFICERS and SHOs are always locked to their assigned police station
    const stationId = user.policeStationId;
    const ioCode = parsed.investigatingOfficerId.toUpperCase();

    const ioUser = await prisma.user.findUnique({
      where: { officerId: ioCode },
      select: { id: true, fullName: true, officerId: true, status: true, role: true },
    });

    if (!ioUser || ioUser.status !== "ACTIVE" || ioUser.role === "ADMIN") {
      return apiError(
        `No active operational officer found with Service ID ${ioCode}`,
        400,
        "INVALID_IO"
      );
    }

    const normalizedCrimeNumber = parsed.crimeNumber.toUpperCase();
    const caseNumber = `${normalizedCrimeNumber}/${parsed.crimeYear}`;

    const created = await prisma.case.create({
      data: {
        caseNumber,
        crimeNumber: normalizedCrimeNumber,
        crimeYear: parsed.crimeYear,
        policeStationId: stationId,
        crimeType: parsed.crimeType as CrimeType,
        investigatingOfficerName: ioUser.fullName,
        investigatingOfficerId: ioUser.officerId,
        firDate,
        actAndLaw: Array.from(new Set(parsed.actAndLaw)),
        section: Array.from(new Set(parsed.section)),
        status: "PENDING",
        reportingOfficerId: user.id,
        reportedOfficerId: ioUser.id !== user.id ? ioUser.id : null,
      },
      include: {
        policeStation: { select: { id: true, name: true, district: true, sarkariId: true } },
      },
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "CASE_CREATE",
      resourceType: "CASE",
      resourceId: created.id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        caseNumber: created.caseNumber,
        policeStationId: created.policeStationId,
        crimeType: created.crimeType,
      },
    });

    return apiOk(created, `Case ${created.caseNumber} registered`, 201);
  } catch (err) {
    return handleApiError(err, { route: "POST /api/cases" });
  }
}
