import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { StationFormClient } from "@/components/StationFormClient";
import { requirePageAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Edit Police Station",
};

async function EditStationContent({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageAuth(["ADMIN"]);
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const station = await prisma.policeStation.findUnique({
    where: { id },
    include: {
      _count: { select: { users: true, cases: true, properties: true } },
    },
  });

  if (!station) {
    notFound();
  }

  const canDelete =
    station._count.users === 0 && station._count.cases === 0 && station._count.properties === 0;

  return (
    <PortalShell
      user={user}
      title={`Edit Police Station: ${station.name}`}
      subtitle={`Sarkari Code ${station.sarkariId} • ${station.district} District`}
    >
      <StationFormClient
        initial={{
          id: station.id,
          name: station.name,
          sarkariId: station.sarkariId,
          district: station.district,
          address: station.address,
          phone: station.phone,
          status: station.status,
          canDelete,
        }}
      />
    </PortalShell>
  );
}

export default function EditPoliceStationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Police Station Details..." />}>
      <EditStationContent params={params} />
    </Suspense>
  );
}
