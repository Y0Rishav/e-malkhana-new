import { cookies } from "next/headers";
import { apiOk, handleApiError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    const env = getEnv();
    const cookieStore = await cookies();
    cookieStore.delete(env.AUTH_COOKIE_NAME);

    if (user) {
      await prisma.user.update({
        where: { id: user.id },
        data: { tokenVersion: { increment: 1 } },
      });

      await writeAuditLog({
        actorUserId: user.id,
        actorRole: user.role,
        action: "AUTH_LOGOUT",
        resourceType: "USER",
        resourceId: user.id,
        ipAddress: extractClientIp(request.headers),
        userAgent: request.headers.get("user-agent"),
      });
    }

    return apiOk({ loggedOut: true }, "Logged out successfully");
  } catch (err) {
    return handleApiError(err, { route: "/api/auth/logout" });
  }
}
