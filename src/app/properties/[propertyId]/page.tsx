import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { PropertyDetailView } from "@/components/PropertyDetailView";
import { assertCanAccessProperty, requirePageAuth } from "@/lib/authz";

export const metadata: Metadata = {
  title: "Property Ledger",
};

async function PropertyDetailContent({ params }: { params: Promise<{ propertyId: string }> }) {
  const user = await requirePageAuth();
  const { propertyId } = await params;

  const property = await assertCanAccessProperty(user, propertyId).catch(() => null);
  if (!property) {
    notFound();
  }

  return (
    <PortalShell
      user={user}
      title={`Property Ledger: ${property.propertyTag}`}
      subtitle={`${property.policeStation.name} (${property.policeStation.district}) • ${property.natureOfProperty}`}
    >
      <PropertyDetailView propertyId={property.id} user={user} />
    </PortalShell>
  );
}

export default function PropertyDetailPage({
  params,
}: {
  params: Promise<{ propertyId: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Property Ledger..." />}>
      <PropertyDetailContent params={params} />
    </Suspense>
  );
}
