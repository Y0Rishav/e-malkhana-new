import { z } from "zod";
import { apiError, apiOk, handleApiError, NotFoundError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { requireApiAuth } from "@/lib/authz";
import { prisma, SAFE_USER_SELECT } from "@/lib/db";

const statusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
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
    const parsed = statusSchema.parse(body);

    if (actor.id === id && parsed.status === "SUSPENDED") {
      return apiError("Administrators cannot suspend their own active account", 400, "SELF_SUSPEND_BLOCKED");
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("User not found");

    const updated = await prisma.user.update({
      where: { id },
      data: {
        status: parsed.status,
        tokenVersion: { increment: 1 },
      },
      select: SAFE_USER_SELECT,
    });

    await writeAuditLog({
      actorUserId: actor.id,
      actorRole: actor.role,
      action: parsed.status === "SUSPENDED" ? "USER_SUSPEND" : "USER_ACTIVATE",
      resourceType: "USER",
      resourceId: id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        beforeStatus: existing.status,
        afterStatus: updated.status,
        tokenVersion: updated.tokenVersion,
      },
    });

    return apiOk(updated, `Account ${parsed.status === "SUSPENDED" ? "suspended" : "activated"}`);
  } catch (err) {
    return handleApiError(err, { route: "PATCH /api/users/[id]/status" });
  }
}
