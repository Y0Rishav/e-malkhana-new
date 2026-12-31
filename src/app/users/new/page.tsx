import type { Metadata } from "next";
import { Suspense } from "react";
import { CreateUserFormClient } from "@/components/CreateUserFormClient";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { requirePageAuth } from "@/lib/authz";
import { getActivePoliceStationsCached } from "@/lib/stations-cache";

export const metadata: Metadata = {
  title: "Onboard Personnel",
};

async function NewUserContent() {
  const user = await requirePageAuth(["ADMIN"]);
  const stations = await getActivePoliceStationsCached();

  return (
    <PortalShell
      user={user}
      title="Onboard Police Personnel"
      subtitle="Create a new Investigating Officer, SHO, or Administrator account."
    >
      <CreateUserFormClient stations={stations} />
    </PortalShell>
  );
}

export default function NewUserPage() {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Officer Onboarding..." />}>
      <NewUserContent />
    </Suspense>
  );
}
