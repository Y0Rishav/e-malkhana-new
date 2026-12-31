import "dotenv/config";
import { randomBytes } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const name = z.string().trim().min(2).max(150);
const code = z.string().trim().min(3).max(64).toUpperCase();
const username = code.regex(/^[a-zA-Z0-9._-]+$/).toLowerCase();
const email = z.string().trim().email().max(255).toLowerCase();
const password = z.string().min(8).refine((s) => s.trim() && !bcrypt.truncates(s));
const settings = z.object({
  DATABASE_URL: z.string().min(1),
  SEED_ADMIN_USERNAME: username,
  SEED_ADMIN_EMAIL: email,
  SEED_ADMIN_PASSWORD: password,
  SEED_DEFAULT_OFFICER_PASSWORD: password,
});
const roster = z.object({
  stations: z.array(z.object({
    name, district: name, sarkariId: code,
    address: z.string().trim().min(1),
    phone: z.string().max(20).nullable(),
  })).nonempty(),
  personnel: z.array(z.object({
    serial: z.number().int().positive(),
    fullName: name, officerId: code, email: email.nullable(),
    role: z.enum(["SHO", "OFFICER"]), station: name,
    hold: z.boolean().default(false),
  })).nonempty(),
});

function unique(values: string[], field: string) {
  if (new Set(values).size !== values.length) throw new Error("Duplicate " + field);
}

async function seed() {
  const importOnly = process.argv.includes("--roster-only");
  const env = importOnly ? null : settings.parse(process.env);
  if (env && env.SEED_ADMIN_PASSWORD === env.SEED_DEFAULT_OFFICER_PASSWORD) {
    throw new Error("The administrator needs a separate password.");
  }
  const connectionString = z.string().min(1).parse(process.env.DATABASE_URL);
  const input = importOnly
    ? gunzipSync(Buffer.from(z.string().min(1).parse(process.env.ROSTER_IMPORT_GZ), "base64"),
        { maxOutputLength: 1024 * 1024 }).toString("utf8")
    : readFileSync("prisma/roster.json", "utf8");
  const { stations, personnel } = roster.parse(JSON.parse(input));
  unique(stations.map((s) => s.name), "station name");
  unique(stations.map((s) => s.sarkariId), "station code");
  unique(personnel.map((p) => String(p.serial)), "serial");
  const held = personnel.filter((p) => p.hold).map((p) => p.serial);
  console.log("Held serials:", held.join(", ") || "none");
  const accounts = personnel.filter((p) => !p.hold).map((p) => {
    if (!p.email) throw new Error("Missing email for serial " + p.serial);
    return {
      username: username.parse(p.officerId), email: p.email, officerId: p.officerId,
      fullName: p.fullName, role: p.role as "ADMIN" | "SHO" | "OFFICER", station: p.station,
    };
  });
  if (env) accounts.push({
    username: env.SEED_ADMIN_USERNAME, email: env.SEED_ADMIN_EMAIL,
    officerId: env.SEED_ADMIN_USERNAME.toUpperCase(), fullName: "State Administrator",
    role: "ADMIN", station: "RAMGARH PS",
  });
  unique(accounts.map((a) => a.username), "username or officer ID");
  unique(accounts.map((a) => a.email), "email");
  for (const a of accounts) {
    if (!stations.some((s) => s.name === a.station)) throw new Error("Unknown station in roster");
  }
  console.log(stations.length, "stations,", accounts.length - Number(!!env), "personnel,", env ? "1 administrator" : "no administrator changes");
  if (process.argv.includes("--check")) return;

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    // Hash before opening a transaction. Existing accounts keep their current credentials and roles.
    const existing = await prisma.user.findMany({
      where: { officerId: { in: accounts.map((a) => a.officerId) } },
      select: { officerId: true, username: true, role: true, email: true },
    });
    const known = new Map(existing.map((u) => [u.officerId, u]));
    const pending: Array<(typeof accounts)[number] & { passwordHash: string }> = [];
    for (const a of accounts) {
      const current = known.get(a.officerId);
      if (current) {
        if (current.username !== a.username || current.email !== a.email ||
            (current.role === "ADMIN") !== (a.role === "ADMIN")) {
          throw new Error("Existing account conflicts with the roster. No changes made.");
        }
        continue;
      }
      // Imported accounts require a separate administrator-set password before first use.
      const secret = !env ? randomBytes(32).toString("hex")
        : a.role === "ADMIN" ? env.SEED_ADMIN_PASSWORD : env.SEED_DEFAULT_OFFICER_PASSWORD;
      pending.push({ ...a, passwordHash: await bcrypt.hash(secret, 12) });
    }

    await prisma.$transaction(async (tx) => {
      const ids = new Map<string, string>();
      for (const s of stations) {
        const station = await tx.policeStation.upsert({
          where: { name_district: { name: s.name, district: s.district } },
          create: s, update: {}, select: { id: true, sarkariId: true },
        });
        if (station.sarkariId !== s.sarkariId) throw new Error("Station code mismatch for " + s.name);
        ids.set(s.name, station.id);
      }
      if (pending.length) {
        await tx.user.createMany({
          data: pending.map(({ station, ...user }) => ({ ...user, policeStationId: ids.get(station)! })),
        });
      }
      if (importOnly) {
        const saved = await tx.user.findMany({
          where: { officerId: { in: accounts.map((a) => a.officerId) } },
          select: { officerId: true, fullName: true, role: true, policeStationId: true },
        });
        const byId = new Map(saved.map((u) => [u.officerId, u]));
        for (const a of accounts) {
          const row = byId.get(a.officerId);
          if (!row || row.fullName !== a.fullName || row.role !== a.role || row.policeStationId !== ids.get(a.station)) {
            throw new Error("Roster verification failed. Rolling back.");
          }
        }
      }
    }, { timeout: 30000 });
    console.log("Created", pending.length, "accounts. Preserved", existing.length, "existing accounts.");
  } finally {
    await prisma.$disconnect();
  }
}

seed().catch((error) => {
  if (process.argv.includes("--roster-only")) {
    console.error("Roster import failed. Check input, existing identities and database availability.");
    process.exitCode = 1;
    return;
  }
  if (error instanceof z.ZodError) {
    console.error("Invalid seed fields:", error.issues.map((i) => i.path.join(".")).join(", "));
  } else if (error instanceof Error && error.constructor === Error) {
    console.error(error.message);
  } else {
    console.error("Seed failed. Check prisma/roster.json, database connectivity, migrations and unique fields.", error?.code);
  }
  process.exitCode = 1;
});
