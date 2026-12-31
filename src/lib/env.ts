import { z } from "zod";
import path from "node:path";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  PG_POOL_MAX: z.coerce.number().int().min(1).max(100).default(25),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  AUTH_COOKIE_NAME: z.string().min(1).default("emalkhana_session"),
  AUTH_SESSION_TTL_SECONDS: z.coerce.number().int().min(300).default(28800),
  UPLOAD_ROOT: z.string().min(1).default("./storage/uploads"),
  MAX_UPLOAD_BYTES: z.coerce.number().int().min(1024).max(20 * 1024 * 1024).default(10 * 1024 * 1024),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

let cachedEnv: z.infer<typeof envSchema> | null = null;

export function getEnv() {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    PG_POOL_MAX: process.env.PG_POOL_MAX,
    AUTH_SECRET: process.env.AUTH_SECRET,
    AUTH_COOKIE_NAME: process.env.AUTH_COOKIE_NAME,
    AUTH_SESSION_TTL_SECONDS: process.env.AUTH_SESSION_TTL_SECONDS,
    UPLOAD_ROOT: process.env.UPLOAD_ROOT,
    MAX_UPLOAD_BYTES: process.env.MAX_UPLOAD_BYTES,
    NODE_ENV: process.env.NODE_ENV,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid environment configuration: ${parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function getUploadRootPath(): string {
  const root = getEnv().UPLOAD_ROOT;
  return path.isAbsolute(root) ? root : path.resolve(/*turbopackIgnore: true*/ process.cwd(), root);
}
