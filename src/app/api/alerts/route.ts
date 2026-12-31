import { apiOk, handleApiError } from "@/lib/api-response";
import { getScopedCaseWhere, requireApiAuth } from "@/lib/authz";
import { getPendingAlertCutoffDate } from "@/lib/constants";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const user = await requireApiAuth();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "25", 10) || 25));

    const cutoff = getPendingAlertCutoffDate();
    const where = {
      AND: [
        getScopedCaseWhere(user),
        {
          status: "PENDING" as const,
          createdAt: { lt: cutoff },
        },
      ],
    };

    const [items, totalCount] = await Promise.all([
      prisma.case.findMany({
        where,
        orderBy: [{ createdAt: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          policeStation: { select: { id: true, name: true, district: true, sarkariId: true } },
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
      "Pending (>7 days) case alerts retrieved"
    );
  } catch (err) {
    return handleApiError(err, { route: "GET /api/alerts" });
  }
}
