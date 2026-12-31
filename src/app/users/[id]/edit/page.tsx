import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EditUserFormClient } from "@/components/EditUserFormClient";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { requirePageAuth } from "@/lib/authz";
import { prisma, SAFE_USER_SELECT } from "@/lib/db";
import { getActivePoliceStationsCached } from "@/lib/stations-cache";

export const metadata: Metadata = {
  title: "Edit Personnel Record",
};

async function EditUserContent({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageAuth(["ADMIN"]);
  const { id } = await params;

  const [targetUser, stations] = await Promise.all([
    prisma.user.findUnique({ where: { id }, select: SAFE_USER_SELECT }),
    getActivePoliceStationsCached(),
  ]);

  if (!targetUser) notFound();

  return (
    <PortalShell
      user={actor}
      title={`Admin Edit Personnel: ${targetUser.fullName}`}
      subtitle="Update officer credentials, station posting, portal role, or account status."
    >
      <EditUserFormClient
        stations={stations}
        isSelf={actor.id === targetUser.id}
        initial={{
          id: targetUser.id,
          fullName: targetUser.fullName,
          email: targetUser.email,
          officerId: targetUser.officerId,
          role: targetUser.role,
          policeStationId: targetUser.policeStationId,
          status: targetUser.status,
        }}
      />
    </PortalShell>
  );
}

export default function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Personnel Editor..." />}>
      <EditUserContent params={params} />
    </Suspense>
  );
}
