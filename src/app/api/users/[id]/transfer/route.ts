import { z } from "zod";
import { apiError, apiOk, handleApiError, NotFoundError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { requireApiAuth } from "@/lib/authz";
import { prisma, SAFE_USER_SELECT } from "@/lib/db";

const transferStationSchema = z.object({
  policeStationId: z.string().uuid("Valid target police station ID is required"),
  remarks: z.string().trim().max(300).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth(["ADMIN"]);
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return apiError("Valid User ID is required", 400, "INVALID_USER_ID");
    }
    const body = await request.json().catch(() => null);
    const parsed = transferStationSchema.parse(body);

    const [existingUser, targetStation] = await Promise.all([
      prisma.user.findUnique({
        where: { id },
        select: { id: true, policeStationId: true, officerId: true },
      }),
      prisma.policeStation.findUnique({
        where: { id: parsed.policeStationId },
        select: { id: true, name: true, district: true, status: true },
      }),
    ]);

    if (!existingUser) throw new NotFoundError("Officer not found");
    if (!targetStation) throw new NotFoundError("Target police station not found");
    if (targetStation.status !== "ACTIVE") {
      return apiError("Cannot transfer officer to an inactive police station", 400, "STATION_INACTIVE");
    }
    if (existingUser.policeStationId === targetStation.id) {
      return apiError("Officer is already posted at the selected police station", 400, "SAME_STATION");
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        policeStationId: targetStation.id,
        tokenVersion: { increment: 1 },
      },
      select: {
        ...SAFE_USER_SELECT,
        policeStation: {
          select: { id: true, name: true, sarkariId: true, district: true },
        },
      },
    });

    await writeAuditLog({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "USER_STATION_TRANSFER",
      resourceType: "USER",
      resourceId: id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        fromStationId: existingUser.policeStationId,
        toStationId: targetStation.id,
        remarks: parsed.remarks ?? null,
        tokenVersion: updated.tokenVersion,
      },
    });

    return apiOk(updated, `Officer transferred to ${targetStation.name}`);
  } catch (err) {
    return handleApiError(err, { route: "PATCH /api/users/[id]/transfer" });
  }
}
