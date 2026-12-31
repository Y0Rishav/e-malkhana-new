import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import type { StationStatus, UserRole, UserStatus } from "@/generated/prisma/client";
import { prisma } from "./db";
import { getEnv } from "./env";
import { writeAuditLog } from "./audit";

export interface SessionPayload {
  sub: string;
  tv: number;
  role: UserRole;
  psId: string;
}

export interface SessionUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  officerId: string;
  policeStationId: string;
  status: UserStatus;
  tokenVersion: number;
  policeStation: {
    id: string;
    name: string;
    sarkariId: string;
    district: string;
    status: StationStatus;
  };
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

function getJwtSecretBytes(): Uint8Array {
  return new TextEncoder().encode(getEnv().AUTH_SECRET);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const env = getEnv();
  return new SignJWT({
    tv: payload.tv,
    role: payload.role,
    psId: payload.psId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${env.AUTH_SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecretBytes());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.tv !== "number" ||
      typeof payload.role !== "string" ||
      typeof payload.psId !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      tv: payload.tv,
      role: payload.role as UserRole,
      psId: payload.psId,
    };
  } catch {
    return null;
  }
}

/**
 * Validates the current HTTP-only session cookie against PostgreSQL `users` table
 * (`status === 'ACTIVE'` and `token_version` match) for instant revocation.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const env = getEnv();
  const token = cookieStore.get(env.AUTH_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      username: true,
      email: true,
      fullName: true,
      role: true,
      officerId: true,
      policeStationId: true,
      status: true,
      tokenVersion: true,
      policeStation: {
        select: {
          id: true,
          name: true,
          sarkariId: true,
          district: true,
          status: true,
        },
      },
    },
  });

  if (!user) return null;
  if (user.status !== "ACTIVE") return null;
  if (user.tokenVersion !== payload.tv) return null;
  if (user.role !== "ADMIN" && user.policeStation.status !== "ACTIVE") return null;

  return user;
}

export function getSessionCookieOptions() {
  const env = getEnv();
  return {
    name: env.AUTH_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: env.AUTH_SESSION_TTL_SECONDS,
  };
}

export type LoginResult =
  | { ok: true; user: SessionUser; token: string }
  | { ok: false; code: "INVALID_CREDENTIALS" | "SUSPENDED" | "LOCKED" | "STATION_INACTIVE"; message: string };

export async function authenticateCredentials(params: {
  username: string;
  password: string;
  ipAddress: string;
  userAgent: string | null;
}): Promise<LoginResult> {
  const normalizedUsername = params.username.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { username: normalizedUsername },
    include: {
      policeStation: {
        select: {
          id: true,
          name: true,
          sarkariId: true,
          district: true,
          status: true,
        },
      },
    },
  });

  if (!user) {
    await writeAuditLog({
      action: "AUTH_LOGIN_FAIL",
      resourceType: "USER",
      resourceId: normalizedUsername,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      metadata: { reason: "USER_NOT_FOUND" },
    });
    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      message: "Invalid username or password.",
    };
  }

  if (user.status === "SUSPENDED") {
    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "AUTH_LOGIN_SUSPENDED",
      resourceType: "USER",
      resourceId: user.id,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
    return {
      ok: false,
      code: "SUSPENDED",
      message: "Your official account is suspended. Contact State Admin.",
    };
  }

  if (user.role !== "ADMIN" && user.policeStation.status !== "ACTIVE") {
    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "AUTH_LOGIN_STATION_INACTIVE",
      resourceType: "USER",
      resourceId: user.id,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
    return {
      ok: false,
      code: "STATION_INACTIVE",
      message: "Assigned police station is marked inactive. Contact State Admin.",
    };
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    const minutesLeft = Math.max(1, Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60_000));
    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "AUTH_LOGIN_LOCKED",
      resourceType: "USER",
      resourceId: user.id,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      metadata: { lockedUntil: user.lockedUntil.toISOString() },
    });
    return {
      ok: false,
      code: "LOCKED",
      message: `Account temporarily locked due to repeated failed attempts. Try again in ${minutesLeft} minute(s).`,
    };
  }

  const passwordValid = await bcrypt.compare(params.password, user.passwordHash);
  if (!passwordValid) {
    const lockResult = await prisma.$transaction(async (tx) => {
      const bumped = await tx.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: { increment: 1 } },
        select: { failedLoginAttempts: true },
      });
      const shouldLock = bumped.failedLoginAttempts >= MAX_FAILED_ATTEMPTS;
      if (shouldLock) {
        const lockedUntil = new Date(now.getTime() + LOCKOUT_MINUTES * 60_000);
        await tx.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: 0,
            lockedUntil,
          },
        });
        return { nextAttempts: bumped.failedLoginAttempts, shouldLock: true };
      }
      return { nextAttempts: bumped.failedLoginAttempts, shouldLock: false };
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: lockResult.shouldLock ? "AUTH_ACCOUNT_LOCKED" : "AUTH_LOGIN_FAIL",
      resourceType: "USER",
      resourceId: user.id,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      metadata: { failedAttempts: lockResult.nextAttempts, locked: lockResult.shouldLock },
    });

    if (lockResult.shouldLock) {
      return {
        ok: false,
        code: "LOCKED",
        message: `Account locked for ${LOCKOUT_MINUTES} minutes after ${MAX_FAILED_ATTEMPTS} consecutive failed login attempts.`,
      };
    }

    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      message: "Invalid username or password.",
    };
  }

  // Successful login
  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: now,
    },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "AUTH_LOGIN_SUCCESS",
    resourceType: "USER",
    resourceId: user.id,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  const sessionUser: SessionUser = {
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    officerId: user.officerId,
    policeStationId: user.policeStationId,
    status: user.status,
    tokenVersion: user.tokenVersion,
    policeStation: user.policeStation,
  };

  const token = await signSessionToken({
    sub: user.id,
    tv: user.tokenVersion,
    role: user.role,
    psId: user.policeStationId,
  });

  return { ok: true, user: sessionUser, token };
}
