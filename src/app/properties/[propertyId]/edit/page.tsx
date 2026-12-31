import { getTodayISTIso } from "@/lib/constants";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EditPropertyFormClient } from "@/components/EditPropertyFormClient";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { requirePageAuth } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { getActivePoliceStationsCached } from "@/lib/stations-cache";

export const metadata: Metadata = {
  title: "Edit Property Details",
};

async function EditPropertyContent({
  params,
}: {
  params: Promise<{ propertyId: string }>;
}) {
  const user = await requirePageAuth(["ADMIN"]);
  const { propertyId } = await params;

  const [property, stations] = await Promise.all([
    prisma.property.findUnique({
      where: { id: propertyId },
      include: {
        currentOfficer: { select: { id: true, fullName: true, officerId: true } },
        disposal: true,
      },
    }),
    getActivePoliceStationsCached(),
  ]);

  if (!property) notFound();

  const todayIso = getTodayISTIso();

  return (
    <PortalShell
      user={user}
      title={`Admin Edit Property: ${property.propertyTag}`}
      subtitle="Modify property particulars, storage location, custodian, status, or disposal details."
    >
      <EditPropertyFormClient
        stations={stations}
        todayIso={todayIso}
        backHref={`/properties/${property.id}`}
        initial={{
          id: property.id,
          propertyTag: property.propertyTag,
          policeStationId: property.policeStationId,
          propertyType: property.propertyType,
          gdNumber: property.gdNumber,
          gdDate: property.gdDate ? property.gdDate.toISOString().slice(0, 10) : null,
          seizureDate: property.seizureDate.toISOString().slice(0, 10),
          category: property.category,
          belongingTo: property.belongingTo,
          natureOfProperty: property.natureOfProperty,
          quantity: String(property.quantity),
          units: property.units,
          storageLocation: property.storageLocation,
          serialNumber: property.serialNumber,
          description: property.description,
          status: property.status,
          currentOfficerId: property.currentOfficerId,
          currentOfficerLabel: `${property.currentOfficer.fullName} (${property.currentOfficer.officerId})`,
          disposal: property.disposal
            ? {
                disposalType: property.disposal.disposalType,
                courtOrderReference: property.disposal.courtOrderReference,
                disposalDate: property.disposal.disposalDate.toISOString().slice(0, 10),
                disposalAuthority: property.disposal.disposalAuthority,
                remarks: property.disposal.remarks,
                receiverName: property.disposal.receiverName,
                receiverMobile: property.disposal.receiverMobile,
                receiverAadhaar: property.disposal.receiverAadhaar,
                receiverAddress: property.disposal.receiverAddress,
              }
            : null,
        }}
      />
    </PortalShell>
  );
}

export default function EditPropertyPage({
  params,
}: {
  params: Promise<{ propertyId: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Property Editor..." />}>
      <EditPropertyContent params={params} />
    </Suspense>
  );
}
