import { getTodayISTIso } from "@/lib/constants";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EditCaseFormClient } from "@/components/EditCaseFormClient";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { requirePageAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { getActivePoliceStationsCached } from "@/lib/stations-cache";

export const metadata: Metadata = {
  title: "Edit Case Details",
};

async function EditCaseContent({ params }: { params: Promise<{ caseId: string }> }) {
  const user = await requirePageAuth(["ADMIN"]);
  const { caseId } = await params;

  const [caseRecord, stations] = await Promise.all([
    prisma.case.findUnique({ where: { id: caseId } }),
    getActivePoliceStationsCached(),
  ]);

  if (!caseRecord) notFound();

  const todayIso = getTodayISTIso();

  return (
    <PortalShell
      user={user}
      title={`Admin Edit Case: ${caseRecord.caseNumber}`}
      subtitle="Modify FIR particulars, assigned Police Station, Acts/Sections, IO, or Case Status."
    >
      <EditCaseFormClient
        stations={stations}
        todayIso={todayIso}
        initial={{
          id: caseRecord.id,
          policeStationId: caseRecord.policeStationId,
          crimeNumber: caseRecord.crimeNumber,
          crimeYear: caseRecord.crimeYear,
          crimeType: caseRecord.crimeType,
          investigatingOfficerId: caseRecord.investigatingOfficerId,
          investigatingOfficerName: caseRecord.investigatingOfficerName,
          firDate: caseRecord.firDate.toISOString().slice(0, 10),
          actAndLaw: caseRecord.actAndLaw,
          section: caseRecord.section,
          status: caseRecord.status,
          disposalNarrative: caseRecord.disposalNarrative,
        }}
      />
    </PortalShell>
  );
}

export default function EditCasePage({ params }: { params: Promise<{ caseId: string }> }) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Case Editor..." />}>
      <EditCaseContent params={params} />
    </Suspense>
  );
}
