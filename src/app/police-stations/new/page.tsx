import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { StationFormClient } from "@/components/StationFormClient";
import { requirePageAuth } from "@/lib/authz";

export const metadata: Metadata = {
  title: "Register Police Station",
};

async function NewStationContent() {
  const user = await requirePageAuth(["ADMIN"]);

  return (
    <PortalShell
      user={user}
      title="Register New Police Station"
      subtitle="Add a new Police Station to the official Jharkhand e-Malkhana master registry."
    >
      <StationFormClient />
    </PortalShell>
  );
}

export default function NewPoliceStationPage() {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Station Registration..." />}>
      <NewStationContent />
    </Suspense>
  );
}
