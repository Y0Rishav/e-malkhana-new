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
  title: "Case Exhibit Disposal",
};

async function CasePropertyDisposalContent({
  params,
}: {
  params: Promise<{ caseId: string; propertyId: string }>;
}) {
  const user = await requirePageAuth(["ADMIN", "SHO"]);
  const { caseId, propertyId } = await params;

  const property = await assertCanAccessProperty(user, propertyId).catch(() => null);
  if (!property || property.caseId !== caseId) notFound();

  const todayIso = getTodayISTIso();

  return (
    <PortalShell
      user={user}
      title={`Exhibit Disposal: ${property.propertyTag} (Case ${property.case?.caseNumber ?? ""})`}
      subtitle={`${property.policeStation.name} • ${property.natureOfProperty}`}
    >
      {property.status === "DISPOSED" ? (
        <div className="bg-slate-100 border border-slate-300 rounded-md p-6 space-y-3 max-w-2xl">
          <p className="text-sm font-semibold text-slate-900">
            This case exhibit has already been permanently disposed.
          </p>
          <Link
            href={`/cases/${caseId}/properties/${property.id}`}
            className="inline-block rounded bg-[#1e3a8a] px-4 py-2 text-xs font-semibold text-white"
          >
            Return to Exhibit Ledger
          </Link>
        </div>
      ) : (
        <DisposalFormClient
          propertyId={property.id}
          propertyTag={property.propertyTag}
          redirectHref={`/cases/${caseId}/properties/${property.id}`}
          todayIso={todayIso}
        />
      )}
    </PortalShell>
  );
}

export default function CasePropertyDisposalPage({
  params,
}: {
  params: Promise<{ caseId: string; propertyId: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Exhibit Disposal Form..." />}>
      <CasePropertyDisposalContent params={params} />
    </Suspense>
  );
}
