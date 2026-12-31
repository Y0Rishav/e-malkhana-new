import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logger } from "./logger";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  message: string;
  error?: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code?: string;

  constructor(message: string, statusCode = 400, code?: string) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, "UNAUTHORIZED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You are not authorized to access this resource") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Requested record was not found") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message = "Record already exists or conflicts with current state") {
    super(message, 409, "CONFLICT");
  }
}

export function apiOk<T>(data: T, message = "OK", status = 200) {
  return NextResponse.json<ActionResponse<T>>(
    {
      success: true,
      data,
      message,
    },
    { status }
  );
}

export function apiError(message: string, status = 400, error?: string) {
  return NextResponse.json<ActionResponse<never>>(
    {
      success: false,
      message,
      error: error ?? message,
    },
    { status }
  );
}

export function handleApiError(err: unknown, context?: Record<string, unknown>) {
  unstable_rethrow(err);
  if (err instanceof AppError) {
    return apiError(err.message, err.statusCode, err.code);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ");
    return apiError(`Validation error: ${details}`, 400, "VALIDATION_ERROR");
  }

  // Prisma known error codes
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: string }).code;
    if (code === "P2002") {
      return apiError("Duplicate record violates unique constraint", 409, "UNIQUE_CONFLICT");
    }
    if (code === "P2025") {
      return apiError("Requested record was not found", 404, "NOT_FOUND");
    }
    if (code === "P2003") {
      return apiError("Referenced record does not exist or is in use", 409, "FK_CONSTRAINT");
    }
    if (code === "P2023") {
      return apiError("Invalid record identifier format", 400, "INVALID_ID");
    }
  }

  logger.error({ err, ...context }, "Unhandled API error");
  return apiError("Internal server error", 500, "INTERNAL_ERROR");
}
