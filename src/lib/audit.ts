import { isIP } from "node:net";
import type { Prisma, UserRole } from "@/generated/prisma/client";
import { prisma } from "./db";
import { logger } from "./logger";

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "password_hash",
  "token",
  "secret",
  "authorization",
  "cookie",
]);

function sanitizeMetadata(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeMetadata(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = sanitizeMetadata(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

function normalizeValidIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const candidate = raw.trim();
  if (!candidate) return null;
  if (isIP(candidate) !== 0) return candidate;
  // Strip port from IPv4:port (e.g., 203.0.113.10:54321)
  const ipv4Port = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(candidate);
  if (ipv4Port && isIP(ipv4Port[1]) === 4) {
    return ipv4Port[1];
  }
  // Strip brackets/port from [IPv6]:port
  const ipv6BracketPort = /^\[([^\]]+)\](?::\d+)?$/.exec(candidate);
  if (ipv6BracketPort && isIP(ipv6BracketPort[1]) === 6) {
    return ipv6BracketPort[1];
  }
  return null;
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const valid = normalizeValidIp(forwarded.split(",")[0]);
    if (valid) return valid;
  }
  const realIp = normalizeValidIp(headers.get("x-real-ip"));
  if (realIp) return realIp;
  return "127.0.0.1";
}

export interface AuditLogInput {
  actorUserId?: string | null;
  actorRole?: UserRole | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  ipAddress?: string;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
}

export async function writeAuditLog(input: AuditLogInput): Promise<void> {
  try {
    const safeMetadata = input.metadata
      ? (sanitizeMetadata(input.metadata) as Prisma.InputJsonValue)
      : undefined;

    await prisma.auditLog.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        actorRole: input.actorRole ?? null,
        action: input.action.slice(0, 100),
        resourceType: input.resourceType.slice(0, 50),
        resourceId: input.resourceId ? input.resourceId.slice(0, 100) : null,
        ipAddress: input.ipAddress || "127.0.0.1",
        userAgent: input.userAgent ? input.userAgent.slice(0, 500) : null,
        metadata: safeMetadata,
      },
    });
  } catch (err) {
    // Audit logging must not silently fail without trace, but should log cleanly via Pino
    logger.error({ err, action: input.action, resourceType: input.resourceType }, "Failed to write audit log");
  }
}
