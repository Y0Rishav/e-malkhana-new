import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { TransferOfficerFormClient } from "@/components/TransferOfficerFormClient";
import { requirePageAuth } from "@/lib/authz";
import { prisma, SAFE_USER_SELECT } from "@/lib/db";
import { getActivePoliceStationsCached } from "@/lib/stations-cache";

export const metadata: Metadata = {
  title: "Transfer Personnel Station",
};

async function TransferOfficerContent({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageAuth(["ADMIN"]);
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const [officer, stations] = await Promise.all([
    prisma.user.findUnique({
      where: { id },
      select: {
        ...SAFE_USER_SELECT,
        policeStation: { select: { id: true, name: true, district: true } },
      },
    }),
    getActivePoliceStationsCached(),
  ]);

  if (!officer) {
    notFound();
  }

  return (
    <PortalShell
      user={actor}
      title={`Transfer Station: ${officer.fullName}`}
      subtitle={`Reassign officer ${officer.officerId} to another active Police Station.`}
    >
      <TransferOfficerFormClient
        officer={{
          id: officer.id,
          fullName: officer.fullName,
          officerId: officer.officerId,
          currentStationId: officer.policeStationId,
          currentStationName: `${officer.policeStation.name} (${officer.policeStation.district})`,
        }}
        stations={stations}
      />
    </PortalShell>
  );
}

export default function TransferOfficerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Station Transfer..." />}>
      <TransferOfficerContent params={params} />
    </Suspense>
  );
}
