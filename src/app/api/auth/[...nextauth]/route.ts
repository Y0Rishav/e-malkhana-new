import { apiError, apiOk, handleApiError } from "@/lib/api-response";
import { getSessionUser } from "@/lib/auth";
import { POST as loginPost } from "../login/route";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return apiError("Not authenticated", 401, "UNAUTHORIZED");
    }
    return apiOk({ user }, "Session active");
  } catch (err) {
    return handleApiError(err, { route: "/api/auth/[...nextauth]" });
  }
}

export async function POST(request: Request) {
  return loginPost(request);
}
