import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "./db";

export async function getActivePoliceStationsCached() {
  "use cache";
  cacheTag("police-stations");
  cacheLife("hours");

  return prisma.policeStation.findMany({
    where: { status: "ACTIVE" },
    orderBy: [{ district: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      sarkariId: true,
      district: true,
      status: true,
    },
  });
}
