import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CustodyLedgerView } from "@/components/CustodyLedgerView";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { assertCanAccessProperty, requirePageAuth } from "@/lib/authz";

export const metadata: Metadata = {
  title: "Property Custody Ledger",
};

async function PropertyCustodyContent({ params }: { params: Promise<{ propertyId: string }> }) {
  const user = await requirePageAuth();
  const { propertyId } = await params;

  const property = await assertCanAccessProperty(user, propertyId).catch(() => null);
  if (!property) notFound();

  return (
    <PortalShell
      user={user}
      title={`Chain of Custody: ${property.propertyTag}`}
      subtitle={`${property.policeStation.name} • ${property.natureOfProperty}`}
    >
      <CustodyLedgerView
        propertyId={property.id}
        user={user}
        backHref={`/properties/${property.id}`}
      />
    </PortalShell>
  );
}

export default function PropertyCustodyPage({
  params,
}: {
  params: Promise<{ propertyId: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Custody Ledger..." />}>
      <PropertyCustodyContent params={params} />
    </Suspense>
  );
}
