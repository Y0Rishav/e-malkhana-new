import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DisposalFormClient } from "@/components/DisposalFormClient";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { assertCanAccessProperty, requirePageAuth } from "@/lib/authz";
import { getTodayISTIso } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Property Court Disposal",
};

async function PropertyDisposalContent({ params }: { params: Promise<{ propertyId: string }> }) {
  const user = await requirePageAuth(["ADMIN", "SHO"]);
  const { propertyId } = await params;

  const property = await assertCanAccessProperty(user, propertyId).catch(() => null);
  if (!property) notFound();

  const todayIso = getTodayISTIso();

  return (
    <PortalShell
      user={user}
      title={`Court-Ordered Disposal: ${property.propertyTag}`}
      subtitle={`${property.policeStation.name} • ${property.natureOfProperty}`}
    >
      {property.status === "DISPOSED" ? (
        <div className="bg-slate-100 border border-slate-300 rounded-md p-6 space-y-3 max-w-2xl">
          <p className="text-sm font-semibold text-slate-900">
            This property has already been permanently disposed.
          </p>
          <Link
            href={`/properties/${property.id}`}
            className="inline-block rounded bg-[#1e3a8a] px-4 py-2 text-xs font-semibold text-white"
          >
            Return to Property Ledger
          </Link>
        </div>
      ) : (
        <DisposalFormClient
          propertyId={property.id}
          propertyTag={property.propertyTag}
          redirectHref={`/properties/${property.id}`}
          todayIso={todayIso}
        />
      )}
    </PortalShell>
  );
}

export default function PropertyDisposalPage({
  params,
}: {
  params: Promise<{ propertyId: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Disposal Form..." />}>
      <PropertyDisposalContent params={params} />
    </Suspense>
  );
}
