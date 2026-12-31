import { cookies } from "next/headers";
import { z } from "zod";
import { apiError, apiOk, handleApiError } from "@/lib/api-response";
import { extractClientIp } from "@/lib/audit";
import { authenticateCredentials, getSessionCookieOptions } from "@/lib/auth";

const loginSchema = z.object({
  username: z.string().trim().min(2, "Username is required").max(64),
  password: z.string().min(1, "Password is required").max(200),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.parse(body);

    const ipAddress = extractClientIp(request.headers);
    const userAgent = request.headers.get("user-agent");

    const result = await authenticateCredentials({
      username: parsed.username,
      password: parsed.password,
      ipAddress,
      userAgent,
    });

    if (!result.ok) {
      const status =
        result.code === "LOCKED" ? 429 : result.code === "SUSPENDED" || result.code === "STATION_INACTIVE" ? 403 : 401;
      return apiError(result.message, status, result.code);
    }

    const cookieStore = await cookies();
    const opts = getSessionCookieOptions();
    cookieStore.set(opts.name, result.token, {
      httpOnly: opts.httpOnly,
      sameSite: opts.sameSite,
      secure: opts.secure,
      path: opts.path,
      maxAge: opts.maxAge,
    });

    return apiOk(
      {
        user: result.user,
      },
      "Signed in successfully"
    );
  } catch (err) {
    return handleApiError(err, { route: "/api/auth/login" });
  }
}
