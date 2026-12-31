import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { PropertyDetailView } from "@/components/PropertyDetailView";
import { assertCanAccessProperty, requirePageAuth } from "@/lib/authz";

export const metadata: Metadata = {
  title: "Case Property Ledger",
};

async function CasePropertyDetailContent({
  params,
}: {
  params: Promise<{ caseId: string; propertyId: string }>;
}) {
  const user = await requirePageAuth();
  const { caseId, propertyId } = await params;

  const property = await assertCanAccessProperty(user, propertyId).catch(() => null);
  if (!property || property.caseId !== caseId) {
    notFound();
  }

  return (
    <PortalShell
      user={user}
      title={`Exhibit ${property.propertyTag} (Case ${property.case?.caseNumber ?? ""})`}
      subtitle={`${property.policeStation.name} • ${property.natureOfProperty}`}
    >
      <PropertyDetailView propertyId={property.id} user={user} casePathId={caseId} />
    </PortalShell>
  );
}

export default function CasePropertyDetailPage({
  params,
}: {
  params: Promise<{ caseId: string; propertyId: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Exhibit Ledger..." />}>
      <CasePropertyDetailContent params={params} />
    </Suspense>
  );
}
