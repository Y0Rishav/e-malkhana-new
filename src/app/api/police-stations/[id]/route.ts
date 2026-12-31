import { revalidateTag } from "next/cache";
import { z } from "zod";
import { apiError, apiOk, handleApiError, NotFoundError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { requireApiAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";

const updateStationSchema = z.object({
  name: z.string().trim().min(3).max(150),
  sarkariId: z.string().trim().min(3).max(64),
  district: z.string().trim().min(2).max(100),
  address: z.string().trim().min(5).max(500),
  phone: z.string().trim().max(20).optional().nullable(),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiAuth();
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return apiError("Valid Police Station ID is required", 400, "INVALID_STATION_ID");
    }

    const station = await prisma.policeStation.findUnique({
      where: { id },
      include: {
        _count: { select: { users: true, cases: true, properties: true } },
      },
    });
    if (!station) throw new NotFoundError("Police station not found");

    return apiOk(station, "Police station details");
  } catch (err) {
    return handleApiError(err, { route: "GET /api/police-stations/[id]" });
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth(["ADMIN"]);
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return apiError("Valid Police Station ID is required", 400, "INVALID_STATION_ID");
    }
    const body = await request.json().catch(() => null);
    const parsed = updateStationSchema.parse(body);

    const existing = await prisma.policeStation.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Police station not found");

    const updated = await prisma.policeStation.update({
      where: { id },
      data: {
        name: parsed.name.toUpperCase(),
        sarkariId: parsed.sarkariId.toUpperCase(),
        district: parsed.district.toUpperCase(),
        address: parsed.address,
        phone: parsed.phone ? parsed.phone : null,
        status: parsed.status,
      },
    });

    revalidateTag("police-stations", "max");

    await writeAuditLog({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "STATION_UPDATE",
      resourceType: "POLICE_STATION",
      resourceId: id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: { beforeStatus: existing.status, afterStatus: updated.status },
    });

    return apiOk(updated, "Police station updated");
  } catch (err) {
    return handleApiError(err, { route: "PUT /api/police-stations/[id]" });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireApiAuth(["ADMIN"]);
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return apiError("Valid Police Station ID is required", 400, "INVALID_STATION_ID");
    }

    const station = await prisma.policeStation.findUnique({
      where: { id },
      include: {
        _count: { select: { users: true, cases: true, properties: true } },
      },
    });
    if (!station) throw new NotFoundError("Police station not found");

    if (station._count.users > 0 || station._count.cases > 0 || station._count.properties > 0) {
      return apiError(
        "Cannot delete police station with linked officers, cases, or properties. Deactivate it instead.",
        409,
        "STATION_IN_USE"
      );
    }

    await prisma.policeStation.delete({ where: { id } });
    revalidateTag("police-stations", "max");

    await writeAuditLog({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "STATION_DELETE",
      resourceType: "POLICE_STATION",
      resourceId: id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: { sarkariId: station.sarkariId },
    });

    return apiOk({ deleted: true }, "Police station deleted");
  } catch (err) {
    return handleApiError(err, { route: "DELETE /api/police-stations/[id]" });
  }
}
