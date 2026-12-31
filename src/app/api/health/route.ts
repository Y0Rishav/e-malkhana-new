import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUploadRootPath } from "@/lib/env";

export async function GET() {
  const checks = {
    database: false,
    uploadRoot: false,
    timestamp: new Date().toISOString(),
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = true;
  } catch {
    checks.database = false;
  }

  try {
    const uploadRoot = getUploadRootPath();
    await fs.mkdir(uploadRoot, { recursive: true });
    await fs.access(uploadRoot, fs.constants.W_OK | fs.constants.R_OK);
    checks.uploadRoot = true;
  } catch {
    checks.uploadRoot = false;
  }

  const healthy = checks.database && checks.uploadRoot;
  return NextResponse.json(
    {
      success: healthy,
      data: checks,
      message: healthy ? "System healthy" : "System degraded",
    },
    { status: healthy ? 200 : 503 }
  );
}
