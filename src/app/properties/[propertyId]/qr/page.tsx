import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Suspense } from "react";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { PrintStickerButton } from "@/components/PrintStickerButton";
import { StatusBadge } from "@/components/StatusBadge";
import { assertCanAccessProperty, requirePageAuth } from "@/lib/authz";
import { formatISTDate } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Protected QR Evidence Label",
};

async function ProtectedQrContent({ params }: { params: Promise<{ propertyId: string }> }) {
  // Strictly enforce authentication & RBAC/ABAC on QR route (fixes legacy public PII/evidence leak)
  const user = await requirePageAuth();
  const { propertyId } = await params;

  const property = await assertCanAccessProperty(user, propertyId).catch(() => null);
  if (!property) {
    notFound();
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000";
  const targetUrl = `${baseUrl}/properties/${property.id}`;
  const qrDataUrl = await QRCode.toDataURL(targetUrl, {
    width: 240,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });

  return (
    <PortalShell
      user={user}
      title={`QR Evidence Sticker: ${property.propertyTag}`}
      subtitle="Authenticated Malkhana physical rack/parcel label."
    >
      <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-5">
        <Link
          href={`/properties/${property.id}`}
          className="rounded border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          &larr; Back to Property Ledger
        </Link>
        <PrintStickerButton label="Print Evidence Sticker" />
      </div>

      <article className="gov-print-card max-w-xl bg-white border-2 border-[#1e3a8a] rounded-md p-6">
        <div className="border-b-2 border-[#1e3a8a] pb-3 flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1e3a8a]">
              Jharkhand Police • e-Malkhana Exhibit Tag
            </p>
            <h2 className="text-xl font-mono font-bold text-slate-900 mt-0.5">
              {property.propertyTag}
            </h2>
          </div>
          <StatusBadge value={property.status} />
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-5 flex flex-col items-center justify-center border border-slate-300 rounded p-3 bg-white">
            {/* Server-generated QR Data URL */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt={`QR code for property ${property.propertyTag}`}
              width={200}
              height={200}
              className="w-44 h-44"
            />
            <span className="mt-1.5 font-mono text-[10px] text-slate-600">
              Auth Required to Scan
            </span>
          </div>

          <dl className="sm:col-span-7 space-y-2 text-xs">
            <div>
              <dt className="font-semibold text-slate-500 uppercase">Police Station</dt>
              <dd className="font-bold text-slate-900">
                {property.policeStation.name} ({property.policeStation.district})
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500 uppercase">Case / FIR or GD</dt>
              <dd className="font-mono font-bold text-slate-900">
                {property.case ? property.case.caseNumber : property.gdNumber || "STANDALONE / UNCLAIMED"}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500 uppercase">Nature &amp; Quantity</dt>
              <dd className="font-semibold text-slate-900">
                {property.natureOfProperty} ({String(property.quantity)} {property.units})
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500 uppercase">Seizure Date</dt>
              <dd className="font-mono text-slate-900">{formatISTDate(property.seizureDate)}</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500 uppercase">Malkhana Location</dt>
              <dd className="text-slate-900">{property.storageLocation}</dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500 uppercase">Custodian</dt>
              <dd className="text-slate-900">
                {property.currentOfficer.fullName} ({property.currentOfficer.officerId})
              </dd>
            </div>
          </dl>
        </div>

        <p className="mt-4 pt-3 border-t border-slate-200 font-mono text-[10px] text-slate-500">
          Token Ref: {property.qrToken.slice(0, 16)}... • Access requires active Jharkhand Police session
        </p>
      </article>
    </PortalShell>
  );
}

export default function ProtectedQrPage({
  params,
}: {
  params: Promise<{ propertyId: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Generating Protected QR Label..." />}>
      <ProtectedQrContent params={params} />
    </Suspense>
  );
}
