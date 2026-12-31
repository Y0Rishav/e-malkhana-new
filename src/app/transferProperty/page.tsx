import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { InitiateTransferClient } from "@/components/InitiateTransferClient";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { requirePageAuth } from "@/lib/authz";
import { getTodayISTIso } from "@/lib/constants";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Initiate Custody Transfer",
};

async function TransferPropertyContent() {
  const user = await requirePageAuth(["SHO", "OFFICER"]);
  const todayIso = getTodayISTIso();

  const [ownedCases, ownedProperties] = await Promise.all([
    prisma.case.findMany({
      where: {
        OR: [{ reportingOfficerId: user.id }, { reportedOfficerId: user.id }],
        status: { not: "DISPOSED" },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 50,
      select: {
        id: true,
        caseNumber: true,
        crimeType: true,
        status: true,
        _count: { select: { properties: true } },
      },
    }),
    prisma.property.findMany({
      where: {
        currentOfficerId: user.id,
        status: { notIn: ["DISPOSED", "RELEASED"] },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 50,
      select: {
        id: true,
        propertyTag: true,
        natureOfProperty: true,
        propertyType: true,
        status: true,
      },
    }),
  ]);

  return (
    <PortalShell
      user={user}
      title="Initiate Officer-to-Officer Handover"
      subtitle="Transfer active cases or seized properties in your custody with two-step verification."
    >
      <div className="mb-4">
        <Link
          href="/transferPropertyLog"
          className="text-sm font-semibold text-[#1e3a8a] hover:underline"
        >
          &larr; View Transfer Log &amp; Incoming Requests
        </Link>
      </div>

      <InitiateTransferClient
        ownedCases={ownedCases}
        ownedProperties={ownedProperties}
        todayIso={todayIso}
      />
    </PortalShell>
  );
}

export default function TransferPropertyPage() {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Custody Transfer Form..." />}>
      <TransferPropertyContent />
    </Suspense>
  );
}
