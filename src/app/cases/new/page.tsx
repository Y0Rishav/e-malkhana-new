import type { Metadata } from "next";
import { Suspense } from "react";
import { CreateCaseFormClient } from "@/components/CreateCaseFormClient";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { requirePageAuth } from "@/lib/authz";
import { getTodayISTIso } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Register FIR / Case",
};

async function NewCaseContent() {
  const user = await requirePageAuth(["SHO", "OFFICER"]);
  const todayIso = getTodayISTIso();

  return (
    <PortalShell
      user={user}
      title="Register FIR / Case Record"
      subtitle="Enter FIR details, statutory Acts & Sections, and verified Investigating Officer."
    >
      <CreateCaseFormClient
        stationName={user.policeStation.name}
        stationDistrict={user.policeStation.district}
        defaultOfficerId={user.officerId}
        defaultOfficerName={user.fullName}
        todayIso={todayIso}
      />
    </PortalShell>
  );
}

export default function NewCasePage() {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Case Registration..." />}>
      <NewCaseContent />
    </Suspense>
  );
}
