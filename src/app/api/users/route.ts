import bcrypt from "bcryptjs";
import { z } from "zod";
import type { Prisma, UserRole, UserStatus } from "@/generated/prisma/client";
import { apiError, apiOk, handleApiError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { requireApiAuth } from "@/lib/authz";
import { prisma, SAFE_USER_SELECT } from "@/lib/db";

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(64)
    .regex(/^[a-zA-Z0-9._-]+$/, "Username may contain only letters, digits, dots, underscores, or hyphens"),
  email: z.string().trim().email("Valid official email is required").max(255),
  fullName: z.string().trim().min(2, "Full name is required").max(150),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  role: z.enum(["ADMIN", "SHO", "OFFICER"]),
  officerId: z.string().trim().min(3, "Officer Service ID is required").max(64),
  policeStationId: z.string().uuid("Valid police station is required"),
});

export async function GET(request: Request) {
  try {
    const actor = await requireApiAuth(["ADMIN", "SHO"]);
    const { searchParams } = new URL(request.url);

    const q = searchParams.get("q")?.trim() || "";
    const role = searchParams.get("role")?.trim().toUpperCase() || "";
    const status = searchParams.get("status")?.trim().toUpperCase() || "";
    const stationFilter = searchParams.get("policeStationId")?.trim() || "";
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "25", 10) || 25));

    const where: Prisma.UserWhereInput = {};
    if (actor.role === "SHO") {
      where.policeStationId = actor.policeStationId;
    } else if (stationFilter) {
      where.policeStationId = stationFilter;
    }

    if (role === "ADMIN" || role === "SHO" || role === "OFFICER") {
      where.role = role as UserRole;
    }
    if (status === "ACTIVE" || status === "SUSPENDED") {
      where.status = status as UserStatus;
    }
    if (q) {
      where.OR = [
        { fullName: { contains: q, mode: "insensitive" } },
        { officerId: { contains: q, mode: "insensitive" } },
        { username: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ];
    }

    const [items, totalCount] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          ...SAFE_USER_SELECT,
          policeStation: {
            select: { id: true, name: true, sarkariId: true, district: true },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return apiOk(
      {
        items,
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
      "Users retrieved"
    );
  } catch (err) {
    return handleApiError(err, { route: "GET /api/users" });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiAuth(["ADMIN"]);
    const body = await request.json().catch(() => null);
    const parsed = createUserSchema.parse(body);

    const station = await prisma.policeStation.findUnique({
      where: { id: parsed.policeStationId },
      select: { id: true, status: true, name: true },
    });
    if (!station) {
      return apiError("Selected police station does not exist", 404, "STATION_NOT_FOUND");
    }
    if (station.status !== "ACTIVE") {
      return apiError("Cannot assign personnel to an inactive police station", 400, "STATION_INACTIVE");
    }

    const username = parsed.username.toLowerCase();
    const email = parsed.email.toLowerCase();
    const officerId = parsed.officerId.toUpperCase();
    const passwordHash = await bcrypt.hash(parsed.password, 12);

    const created = await prisma.user.create({
      data: {
        username,
        email,
        fullName: parsed.fullName,
        passwordHash,
        role: parsed.role,
        officerId,
        policeStationId: parsed.policeStationId,
        status: "ACTIVE",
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
      action: "USER_CREATE",
      resourceType: "USER",
      resourceId: created.id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        createdUsername: created.username,
        role: created.role,
        officerId: created.officerId,
        policeStationId: created.policeStationId,
      },
    });

    return apiOk(created, "Personnel account created", 201);
  } catch (err) {
    return handleApiError(err, { route: "POST /api/users" });
  }
}
