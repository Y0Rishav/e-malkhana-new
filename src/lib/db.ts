import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
  prisma?: PrismaClient;
};

function getPool(): Pool {
  if (globalForDb.pgPool) return globalForDb.pgPool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }
  const max = Number.parseInt(process.env.PG_POOL_MAX ?? "25", 10);
  const pool = new Pool({
    connectionString,
    max: Number.isFinite(max) && max > 0 ? max : 25,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  globalForDb.pgPool = pool;
  return pool;
}

function getPrismaClient(): PrismaClient {
  if (globalForDb.prisma) return globalForDb.prisma;

  const adapter = new PrismaPg(getPool());
  const client = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

  globalForDb.prisma = client;
  return client;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

/**
 * Safe user column projection that strictly excludes `passwordHash` and lockout internals.
 */
export const SAFE_USER_SELECT = {
  id: true,
  username: true,
  email: true,
  fullName: true,
  role: true,
  officerId: true,
  policeStationId: true,
  status: true,
  tokenVersion: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;
