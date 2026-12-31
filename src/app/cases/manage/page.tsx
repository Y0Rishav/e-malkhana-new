import type { Metadata } from "next";
import { Suspense } from "react";
import { ManageCasesClient } from "@/components/ManageCasesClient";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { requirePageAuth } from "@/lib/authz";
import { getActivePoliceStationsCached } from "@/lib/stations-cache";

export const metadata: Metadata = {
  title: "Search & Manage Cases",
};

async function ManageCasesContent() {
  const user = await requirePageAuth();
  const stations = await getActivePoliceStationsCached();

  return (
    <PortalShell
      user={user}
      title="Search & Manage Cases and Properties"
      subtitle="Multi-criteria parameterized search across Case FIRs, Case Exhibits, and Unclaimed Properties."
    >
      <ManageCasesClient stations={stations} />
    </PortalShell>
  );
}

export default function ManageCasesPage() {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Case & Property Search..." />}>
      <ManageCasesContent />
    </Suspense>
  );
}
