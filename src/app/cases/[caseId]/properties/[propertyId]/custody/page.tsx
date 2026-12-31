import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CustodyLedgerView } from "@/components/CustodyLedgerView";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { assertCanAccessProperty, requirePageAuth } from "@/lib/authz";

export const metadata: Metadata = {
  title: "Case Exhibit Custody",
};

async function CasePropertyCustodyContent({
  params,
}: {
  params: Promise<{ caseId: string; propertyId: string }>;
}) {
  const user = await requirePageAuth();
  const { caseId, propertyId } = await params;

  const property = await assertCanAccessProperty(user, propertyId).catch(() => null);
  if (!property || property.caseId !== caseId) notFound();

  return (
    <PortalShell
      user={user}
      title={`Exhibit Custody: ${property.propertyTag} (Case ${property.case?.caseNumber ?? ""})`}
      subtitle={`${property.policeStation.name} • ${property.natureOfProperty}`}
    >
      <CustodyLedgerView
        propertyId={property.id}
        user={user}
        backHref={`/cases/${caseId}/properties/${property.id}`}
      />
    </PortalShell>
  );
}

export default function CasePropertyCustodyPage({
  params,
}: {
  params: Promise<{ caseId: string; propertyId: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Exhibit Custody Ledger..." />}>
      <CasePropertyCustodyContent params={params} />
    </Suspense>
  );
}
