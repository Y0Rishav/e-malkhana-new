import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CreatePropertyFormClient } from "@/components/CreatePropertyFormClient";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { assertCanAccessCase, requirePageAuth } from "@/lib/authz";
import { getTodayISTIso } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Add Case Property",
};

async function NewCasePropertyContent({ params }: { params: Promise<{ caseId: string }> }) {
  const user = await requirePageAuth(["SHO", "OFFICER"]);
  const { caseId } = await params;

  const caseRecord = await assertCanAccessCase(user, caseId).catch(() => null);
  if (!caseRecord) {
    notFound();
  }

  const todayIso = getTodayISTIso();

  return (
    <PortalShell
      user={user}
      title={`Add Exhibit to Case ${caseRecord.caseNumber}`}
      subtitle={`${caseRecord.policeStation.name} (${caseRecord.policeStation.district})`}
    >
      <CreatePropertyFormClient
        todayIso={todayIso}
        caseContext={{
          id: caseRecord.id,
          caseNumber: caseRecord.caseNumber,
          stationName: caseRecord.policeStation.name,
        }}
      />
    </PortalShell>
  );
}

export default function NewCasePropertyPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Case Property Intake..." />}>
      <NewCasePropertyContent params={params} />
    </Suspense>
  );
}
