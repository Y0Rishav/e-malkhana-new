import type { Prisma } from "@/generated/prisma/client";
import { apiOk, handleApiError } from "@/lib/api-response";
import { getScopedPropertyWhere, requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const user = await requireApiAuth();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const unclaimedOnly = searchParams.get("unclaimedOnly") === "true";
    const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "25", 10) || 25));

    const filters: Prisma.PropertyWhereInput[] = [getScopedPropertyWhere(user)];
    if (unclaimedOnly) {
      filters.push({ caseId: null });
    }
    if (q.length >= 2) {
      filters.push({
        OR: [
          { propertyTag: { contains: q, mode: "insensitive" } },
          { natureOfProperty: { contains: q, mode: "insensitive" } },
          { category: { contains: q, mode: "insensitive" } },
          { serialNumber: { contains: q, mode: "insensitive" } },
          { gdNumber: { contains: q, mode: "insensitive" } },
        ],
      });
    }

    const items = await prisma.property.findMany({
      where: { AND: filters },
      orderBy: [{ createdAt: "desc" }],
      take: limit,
      select: {
        id: true,
        propertyTag: true,
        propertyType: true,
        category: true,
        natureOfProperty: true,
        status: true,
        caseId: true,
        seizureDate: true,
        storageLocation: true,
        case: { select: { id: true, caseNumber: true } },
      },
    });

    return apiOk({ items }, "Property search results");
  } catch (err) {
    return handleApiError(err, { route: "GET /api/properties/search" });
  }
}
