import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "production" ? "info" : "debug"),
  base: {
    service: "e-malkhana-jharkhand",
  },
  redact: {
    paths: ["password", "passwordHash", "password_hash", "authorization", "cookie", "*.password"],
    censor: "[REDACTED]",
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});
