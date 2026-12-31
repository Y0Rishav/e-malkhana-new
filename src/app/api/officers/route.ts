import type { Prisma } from "@/generated/prisma/client";
import { apiOk, handleApiError } from "@/lib/api-response";
import { requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const actor = await requireApiAuth();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const limit = Math.min(25, Math.max(1, Number.parseInt(searchParams.get("limit") || "20", 10) || 20));
    const excludeSelf = searchParams.get("excludeSelf") === "true";
    const stationId = searchParams.get("policeStationId")?.trim() || "";
    const includeAdmin = searchParams.get("includeAdmin") === "true";

    const where: Prisma.UserWhereInput = {
      status: "ACTIVE",
    };

    if (excludeSelf) {
      where.id = { not: actor.id };
    }
    if (!includeAdmin) {
      where.role = { in: ["SHO", "OFFICER"] };
    }
    if (stationId) {
      where.policeStationId = stationId;
    }

    if (q.length >= 2) {
      where.OR = [
        { fullName: { contains: q, mode: "insensitive" } },
        { officerId: { contains: q, mode: "insensitive" } },
        { username: { contains: q, mode: "insensitive" } },
      ];
    }

    const officers = await prisma.user.findMany({
      where,
      take: limit,
      orderBy: [{ fullName: "asc" }],
      select: {
        id: true,
        fullName: true,
        officerId: true,
        username: true,
        role: true,
        policeStationId: true,
        policeStation: {
          select: { id: true, name: true, district: true, sarkariId: true },
        },
      },
    });

    return apiOk({ items: officers }, "Active officers loaded");
  } catch (err) {
    return handleApiError(err, { route: "GET /api/officers" });
  }
}
