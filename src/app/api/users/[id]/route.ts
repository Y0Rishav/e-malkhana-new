import bcrypt from "bcryptjs";
import { z } from "zod";
import { apiError, apiOk, handleApiError, NotFoundError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { requireApiAuth } from "@/lib/authz";
import { prisma, SAFE_USER_SELECT } from "@/lib/db";

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(150),
  email: z.string().trim().email("Valid email is required").max(255),
  officerId: z.string().trim().min(3, "Officer Service ID is required").max(64),
  role: z.enum(["ADMIN", "SHO", "OFFICER"]),
  policeStationId: z.string().uuid("Valid police station is required"),
  status: z.enum(["ACTIVE", "SUSPENDED"]),
  newPassword: z.string().min(8, "Password must be at least 8 characters").max(128).optional().or(z.literal("")),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiAuth(["ADMIN"]);
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new NotFoundError("Invalid user ID");
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        ...SAFE_USER_SELECT,
        policeStation: { select: { id: true, name: true, district: true, sarkariId: true } },
      },
    });
    if (!user) throw new NotFoundError("User not found");

    return apiOk(user, "User details loaded");
  } catch (err) {
    return handleApiError(err, { route: "GET /api/users/[id]" });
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
      throw new NotFoundError("Invalid user ID");
    }

    const body = await request.json().catch(() => null);
    const parsed = updateUserSchema.parse(body);

    if (actor.id === id && (parsed.role !== "ADMIN" || parsed.status !== "ACTIVE")) {
      return apiError("Administrators cannot demote or suspend their own active account", 400, "SELF_DEMOTE_BLOCKED");
    }

    const [existing, station] = await Promise.all([
      prisma.user.findUnique({ where: { id } }),
      prisma.policeStation.findUnique({
        where: { id: parsed.policeStationId },
        select: { id: true, status: true },
      }),
    ]);

    if (!existing) throw new NotFoundError("User not found");
    if (!station || station.status !== "ACTIVE") {
      return apiError("Selected police station does not exist or is inactive", 400, "INVALID_STATION");
    }

    const shouldRotateToken =
      existing.role !== parsed.role ||
      existing.status !== parsed.status ||
      existing.policeStationId !== parsed.policeStationId ||
      Boolean(parsed.newPassword);

    const passwordHash =
      parsed.newPassword && parsed.newPassword.length >= 8
        ? await bcrypt.hash(parsed.newPassword, 12)
        : undefined;

    const updated = await prisma.user.update({
      where: { id },
      data: {
        fullName: parsed.fullName,
        email: parsed.email.toLowerCase(),
        officerId: parsed.officerId.toUpperCase(),
        role: parsed.role,
        policeStationId: parsed.policeStationId,
        status: parsed.status,
        ...(passwordHash ? { passwordHash } : {}),
        ...(shouldRotateToken ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: {
        ...SAFE_USER_SELECT,
        policeStation: { select: { id: true, name: true, district: true, sarkariId: true } },
      },
    });

    await writeAuditLog({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: "USER_ADMIN_UPDATE",
      resourceType: "USER",
      resourceId: updated.id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        beforeRole: existing.role,
        afterRole: updated.role,
        beforeStatus: existing.status,
        afterStatus: updated.status,
        passwordReset: Boolean(passwordHash),
      },
    });

    return apiOk(updated, `Personnel ${updated.fullName} updated`);
  } catch (err) {
    return handleApiError(err, { route: "PUT /api/users/[id]" });
  }
}
