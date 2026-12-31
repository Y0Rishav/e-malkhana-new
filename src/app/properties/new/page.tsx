import type { Metadata } from "next";
import { Suspense } from "react";
import { CreatePropertyFormClient } from "@/components/CreatePropertyFormClient";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { requirePageAuth } from "@/lib/authz";
import { getTodayISTIso } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Register Standalone Property",
};

async function NewStandalonePropertyContent() {
  const user = await requirePageAuth(["SHO", "OFFICER"]);
  const todayIso = getTodayISTIso();

  return (
    <PortalShell
      user={user}
      title="Register Standalone / Unclaimed Property"
      subtitle={`Station: ${user.policeStation.name} (${user.policeStation.district})`}
    >
      <CreatePropertyFormClient todayIso={todayIso} />
    </PortalShell>
  );
}

export default function NewStandalonePropertyPage() {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Property Intake Form..." />}>
      <NewStandalonePropertyContent />
    </Suspense>
  );
}
