import { revalidateTag } from "next/cache";
import { z } from "zod";
import type { Prisma, StationStatus } from "@/generated/prisma/client";
import { apiError, apiOk, handleApiError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { getActivePoliceStationsCached } from "@/lib/stations-cache";

const createStationSchema = z.object({
  name: z.string().trim().min(3, "Station name is required").max(150),
  sarkariId: z.string().trim().min(3, "Sarkari ID is required").max(64),
  district: z.string().trim().min(2, "District is required").max(100),
  address: z.string().trim().min(5, "Address is required").max(500),
  phone: z.string().trim().max(20).optional().nullable(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional().default("ACTIVE"),
});

export async function GET(request: Request) {
  try {
    await requireApiAuth();
    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("activeOnly") === "true";

    if (activeOnly) {
      const stations = await getActivePoliceStationsCached();
      return apiOk({ items: stations, totalCount: stations.length }, "Active police stations loaded");
    }

    const q = searchParams.get("q")?.trim() || "";
    const district = searchParams.get("district")?.trim().toUpperCase() || "";
    const status = searchParams.get("status")?.trim().toUpperCase() || "";
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "25", 10) || 25));

    const where: Prisma.PoliceStationWhereInput = {};
    if (district) where.district = district;
    if (status === "ACTIVE" || status === "INACTIVE") where.status = status as StationStatus;
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { sarkariId: { contains: q, mode: "insensitive" } },
        { district: { contains: q, mode: "insensitive" } },
      ];
    }

    const [items, totalCount] = await Promise.all([
      prisma.policeStation.findMany({
        where,
        orderBy: [{ district: "asc" }, { name: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: {
            select: { users: true, cases: true },
          },
        },
      }),
      prisma.policeStation.count({ where }),
    ]);

    return apiOk(
      {
        items,
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
      "Police stations retrieved"
    );
  } catch (err) {
    return handleApiError(err, { route: "GET /api/police-stations" });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiAuth(["ADMIN"]);
    const body = await request.json().catch(() => null);
    const parsed = createStationSchema.parse(body);

    const normalizedName = parsed.name.toUpperCase();
    const normalizedSarkariId = parsed.sarkariId.toUpperCase();
    const normalizedDistrict = parsed.district.toUpperCase();

    const existing = await prisma.policeStation.findFirst({
      where: {
        OR: [
          { sarkariId: normalizedSarkariId },
          { name: normalizedName, district: normalizedDistrict },
        ],
      },
    });
    if (existing) {
      return apiError(
        "A police station with this Sarkari ID or Name + District already exists.",
        409,
        "DUPLICATE_STATION"
      );
    }

    const created = await prisma.policeStation.create({
      data: {
        name: normalizedName,
        sarkariId: normalizedSarkariId,
        district: normalizedDistrict,
        address: parsed.address,
        phone: parsed.phone ? parsed.phone : null,
        status: parsed.status,
      },
    });

    revalidateTag("police-stations", "max");

    await writeAuditLog({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "STATION_CREATE",
      resourceType: "POLICE_STATION",
      resourceId: created.id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: { sarkariId: created.sarkariId, district: created.district },
    });

    return apiOk(created, "Police station registered", 201);
  } catch (err) {
    return handleApiError(err, { route: "POST /api/police-stations" });
  }
}
