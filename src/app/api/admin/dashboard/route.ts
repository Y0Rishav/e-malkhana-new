import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { apiOk, handleApiError } from "@/lib/api-response";
import { requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";

const dashboardFilterSchema = z.object({
  policeStationId: z.string().uuid().optional(),
  district: z.string().trim().optional(),
  status: z.enum(["PENDING", "UNDER_INVESTIGATION", "IN_COURT", "DISPOSED"]).optional(),
  crimeType: z
    .enum([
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
    ])
    .optional(),
  dateFrom: z.iso.date().optional(),
  dateTo: z.iso.date().optional(),
  propertyCategory: z.string().trim().optional(),
  propertyStatus: z
    .enum(["SEIZED", "IN_TRANSIT", "IN_LAB", "IN_COURT", "DISPOSED", "RELEASED"])
    .optional(),
});

export async function GET(request: Request) {
  try {
    await requireApiAuth(["ADMIN"]);
    const { searchParams } = new URL(request.url);

    const filters = dashboardFilterSchema.parse({
      policeStationId: searchParams.get("policeStationId") || undefined,
      district: searchParams.get("district") || undefined,
      status: searchParams.get("status") || undefined,
      crimeType: searchParams.get("crimeType") || undefined,
      dateFrom: searchParams.get("dateFrom") || undefined,
      dateTo: searchParams.get("dateTo") || undefined,
      propertyCategory: searchParams.get("propertyCategory") || undefined,
      propertyStatus: searchParams.get("propertyStatus") || undefined,
    });

    const caseFilters: Prisma.CaseWhereInput[] = [];
    if (filters.policeStationId) {
      caseFilters.push({ policeStationId: filters.policeStationId });
    }
    if (filters.district) {
      caseFilters.push({
        policeStation: { district: { contains: filters.district, mode: "insensitive" } },
      });
    }
    if (filters.status) {
      caseFilters.push({ status: filters.status });
    }
    if (filters.crimeType) {
      caseFilters.push({ crimeType: filters.crimeType });
    }
    if (filters.dateFrom || filters.dateTo) {
      const dateRange: Prisma.DateTimeFilter = {};
      if (filters.dateFrom) dateRange.gte = new Date(`${filters.dateFrom}T00:00:00.000Z`);
      if (filters.dateTo) dateRange.lte = new Date(`${filters.dateTo}T23:59:59.999Z`);
      caseFilters.push({ firDate: dateRange });
    }
    const caseWhere: Prisma.CaseWhereInput = caseFilters.length > 0 ? { AND: caseFilters } : {};

    const propertyFilters: Prisma.PropertyWhereInput[] = [];
    if (filters.policeStationId) {
      propertyFilters.push({ policeStationId: filters.policeStationId });
    }
    if (filters.district) {
      propertyFilters.push({
        policeStation: { district: { contains: filters.district, mode: "insensitive" } },
      });
    }
    if (filters.propertyCategory) {
      propertyFilters.push({
        category: { contains: filters.propertyCategory, mode: "insensitive" },
      });
    }
    if (filters.propertyStatus) {
      propertyFilters.push({ status: filters.propertyStatus });
    }
    if (filters.dateFrom || filters.dateTo) {
      const dateRange: Prisma.DateTimeFilter = {};
      if (filters.dateFrom) dateRange.gte = new Date(`${filters.dateFrom}T00:00:00.000Z`);
      if (filters.dateTo) dateRange.lte = new Date(`${filters.dateTo}T23:59:59.999Z`);
      propertyFilters.push({ seizureDate: dateRange });
    }
    const propertyWhere: Prisma.PropertyWhereInput =
      propertyFilters.length > 0 ? { AND: propertyFilters } : {};

    const stationWhere: Prisma.PoliceStationWhereInput = { status: "ACTIVE" };
    if (filters.policeStationId) stationWhere.id = filters.policeStationId;
    if (filters.district) {
      stationWhere.district = { contains: filters.district, mode: "insensitive" };
    }

    const [
      allStations,
      totalCases,
      casesWithSeizedProperty,
      pendingCases,
      underInvestigationCases,
      inCourtCases,
      disposedCases,
      totalProperties,
      seizedProperties,
      disposedProperties,
      releasedProperties,
      unclaimedProperties,
      casesByStationRaw,
      casesWithPropByStationRaw,
      propsByStationAndStatusRaw,
      disposalsRaw,
      casesByCrimeType,
      propertiesByCategory,
      propertiesByStatus,
      recentCases,
      recentProperties,
    ] = await Promise.all([
      prisma.policeStation.findMany({
        where: stationWhere,
        orderBy: [{ district: "asc" }, { name: "asc" }],
        select: { id: true, name: true, district: true, sarkariId: true },
      }),

      prisma.case.count({ where: caseWhere }),
      prisma.case.count({ where: { ...caseWhere, properties: { some: {} } } }),
      prisma.case.count({ where: { ...caseWhere, status: "PENDING" } }),
      prisma.case.count({ where: { ...caseWhere, status: "UNDER_INVESTIGATION" } }),
      prisma.case.count({ where: { ...caseWhere, status: "IN_COURT" } }),
      prisma.case.count({ where: { ...caseWhere, status: "DISPOSED" } }),

      prisma.property.count({ where: propertyWhere }),
      prisma.property.count({ where: { ...propertyWhere, status: "SEIZED" } }),
      prisma.property.count({ where: { ...propertyWhere, status: "DISPOSED" } }),
      prisma.property.count({ where: { ...propertyWhere, status: "RELEASED" } }),
      prisma.property.count({ where: { ...propertyWhere, caseId: null } }),

      prisma.case.groupBy({
        by: ["policeStationId"],
        where: caseWhere,
        _count: { id: true },
      }),

      prisma.case.groupBy({
        by: ["policeStationId"],
        where: { ...caseWhere, properties: { some: {} } },
        _count: { id: true },
      }),

      prisma.property.groupBy({
        by: ["policeStationId", "status"],
        where: propertyWhere,
        _count: { id: true },
      }),

      prisma.disposal.findMany({
        where: { property: propertyWhere },
        select: {
          disposalType: true,
          property: { select: { policeStationId: true } },
        },
      }),

      prisma.case.groupBy({
        by: ["crimeType"],
        where: caseWhere,
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
      }),

      prisma.property.groupBy({
        by: ["category"],
        where: propertyWhere,
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
        take: 10,
      }),

      prisma.property.groupBy({
        by: ["status"],
        where: propertyWhere,
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
      }),

      prisma.case.findMany({
        where: caseWhere,
        orderBy: { createdAt: "desc" },
        take: 8,
        include: {
          policeStation: { select: { name: true, district: true, sarkariId: true } },
          reportingOfficer: { select: { fullName: true, officerId: true } },
          _count: { select: { properties: true } },
        },
      }),

      prisma.property.findMany({
        where: propertyWhere,
        orderBy: { createdAt: "desc" },
        take: 8,
        include: {
          policeStation: { select: { name: true, district: true } },
          currentOfficer: { select: { fullName: true, officerId: true } },
          case: { select: { caseNumber: true, crimeType: true } },
        },
      }),
    ]);

    const caseCountByStation = new Map<string, number>();
    for (const row of casesByStationRaw) {
      caseCountByStation.set(row.policeStationId, row._count.id);
    }

    const casesWithPropByStation = new Map<string, number>();
    for (const row of casesWithPropByStationRaw) {
      casesWithPropByStation.set(row.policeStationId, row._count.id);
    }

    const propStatsByStation = new Map<
      string,
      { total: number; active: number; disposedStatus: number }
    >();
    for (const row of propsByStationAndStatusRaw) {
      const current = propStatsByStation.get(row.policeStationId) ?? {
        total: 0,
        active: 0,
        disposedStatus: 0,
      };
      current.total += row._count.id;
      if (row.status === "DISPOSED" || row.status === "RELEASED") {
        current.disposedStatus += row._count.id;
      } else {
        current.active += row._count.id;
      }
      propStatsByStation.set(row.policeStationId, current);
    }

    const disposalCountsByMode = {
      DESTROYED: 0,
      JIMMENAMA: 0,
      RETURNED: 0,
      AUCTIONED: 0,
      COURT_CUSTODY: 0,
    };
    const disposalStatsByStation = new Map<string, { destroyed: number; totalDisposals: number }>();

    for (const d of disposalsRaw) {
      disposalCountsByMode[d.disposalType] = (disposalCountsByMode[d.disposalType] ?? 0) + 1;
      const stId = d.property.policeStationId;
      const prev = disposalStatsByStation.get(stId) ?? { destroyed: 0, totalDisposals: 0 };
      prev.totalDisposals += 1;
      if (d.disposalType === "DESTROYED") {
        prev.destroyed += 1;
      }
      disposalStatsByStation.set(stId, prev);
    }

    const thanaBreakdown = allStations
      .map((station) => {
        const totalCasesInStation = caseCountByStation.get(station.id) ?? 0;
        const seizedCasesInStation = casesWithPropByStation.get(station.id) ?? 0;
        const propStat = propStatsByStation.get(station.id) ?? {
          total: 0,
          active: 0,
          disposedStatus: 0,
        };
        const dispStat = disposalStatsByStation.get(station.id) ?? {
          destroyed: 0,
          totalDisposals: 0,
        };

        return {
          policeStation: station,
          totalCases: totalCasesInStation,
          casesWithSeizedProperty: seizedCasesInStation,
          totalProperties: propStat.total,
          activeProperties: propStat.active,
          binastikaranCount: dispStat.destroyed,
          disposedOffCount: Math.max(propStat.disposedStatus, dispStat.totalDisposals),
        };
      })
      .sort((a, b) => b.totalProperties - a.totalProperties || b.totalCases - a.totalCases);

    const districtMap = new Map<
      string,
      {
        district: string;
        stationCount: number;
        totalCases: number;
        casesWithSeizedProperty: number;
        totalProperties: number;
        activeProperties: number;
        binastikaranCount: number;
        disposedOffCount: number;
      }
    >();

    for (const row of thanaBreakdown) {
      const dist = row.policeStation.district;
      const current = districtMap.get(dist) ?? {
        district: dist,
        stationCount: 0,
        totalCases: 0,
        casesWithSeizedProperty: 0,
        totalProperties: 0,
        activeProperties: 0,
        binastikaranCount: 0,
        disposedOffCount: 0,
      };
      current.stationCount += 1;
      current.totalCases += row.totalCases;
      current.casesWithSeizedProperty += row.casesWithSeizedProperty;
      current.totalProperties += row.totalProperties;
      current.activeProperties += row.activeProperties;
      current.binastikaranCount += row.binastikaranCount;
      current.disposedOffCount += row.disposedOffCount;
      districtMap.set(dist, current);
    }

    const districtBreakdown = Array.from(districtMap.values()).sort(
      (a, b) => b.totalProperties - a.totalProperties || b.totalCases - a.totalCases
    );

    const totalDisposedOff = Math.max(disposedProperties + releasedProperties, disposalsRaw.length);

    return apiOk(
      {
        summary: {
          cases: {
            total: totalCases,
            withSeizedProperty: casesWithSeizedProperty,
            pending: pendingCases,
            underInvestigation: underInvestigationCases,
            inCourt: inCourtCases,
            disposed: disposedCases,
          },
          properties: {
            total: totalProperties,
            seized: seizedProperties,
            active: totalProperties - (disposedProperties + releasedProperties),
            disposed: disposedProperties,
            released: releasedProperties,
            disposedOffTotal: totalDisposedOff,
            binastikaran: disposalCountsByMode.DESTROYED,
            unclaimed: unclaimedProperties,
          },
          disposalsByType: [
            { type: "DESTROYED", label: "Binastikaran (Destroyed)", count: disposalCountsByMode.DESTROYED },
            { type: "JIMMENAMA", label: "Jimmenama", count: disposalCountsByMode.JIMMENAMA },
            { type: "RETURNED", label: "Returned to Owner", count: disposalCountsByMode.RETURNED },
            { type: "AUCTIONED", label: "Auctioned", count: disposalCountsByMode.AUCTIONED },
            { type: "COURT_CUSTODY", label: "Court Custody", count: disposalCountsByMode.COURT_CUSTODY },
          ],
        },
        analytics: {
          thanaBreakdown,
          districtBreakdown,
          casesByStation: thanaBreakdown.slice(0, 10).map((t) => ({
            policeStation: t.policeStation,
            count: t.totalCases,
          })),
          casesByCrimeType: casesByCrimeType.map((item) => ({
            crimeType: item.crimeType,
            count: item._count.id,
          })),
          casesByDistrict: districtBreakdown.map((d) => ({
            district: d.district,
            count: d.totalCases,
          })),
          propertiesByCategory: propertiesByCategory.map((item) => ({
            category: item.category,
            count: item._count.id,
          })),
          propertiesByStatus: propertiesByStatus.map((item) => ({
            status: item.status,
            count: item._count.id,
          })),
        },
        recent: {
          cases: recentCases,
          properties: recentProperties,
        },
        appliedFilters: filters,
      },
      "Admin dashboard data retrieved"
    );
  } catch (err) {
    return handleApiError(err, { route: "GET /api/admin/dashboard" });
  }
}
