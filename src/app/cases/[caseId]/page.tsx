import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FilePdf, PencilSimple, Plus, QrCode } from "@phosphor-icons/react/dist/ssr";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { assertCanAccessCase, requirePageAuth } from "@/lib/authz";
import { formatEnumLabel, formatISTDate, formatISTDateTime } from "@/lib/constants";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Case Dossier",
};

async function CaseDetailContent({ params }: { params: Promise<{ caseId: string }> }) {
  const user = await requirePageAuth();
  const { caseId } = await params;

  const caseRecord = await assertCanAccessCase(user, caseId).catch(() => null);
  if (!caseRecord) {
    notFound();
  }

  const properties = await prisma.property.findMany({
    where: { caseId: caseRecord.id },
    orderBy: [{ createdAt: "desc" }],
    include: {
      currentOfficer: { select: { id: true, fullName: true, officerId: true } },
    },
  });

  return (
    <PortalShell
      user={user}
      title={`Case Dossier: ${caseRecord.caseNumber}`}
      subtitle={`${caseRecord.policeStation.name} (${caseRecord.policeStation.district}) • Sarkari Code ${caseRecord.policeStation.sarkariId}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <StatusBadge value={caseRecord.status} />
          <span className="text-xs font-mono text-slate-600">
            Updated {formatISTDateTime(caseRecord.statusUpdatedAt)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === "ADMIN" ? (
            <Link
              href={`/cases/${caseRecord.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded bg-[#1e3a8a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#172554]"
            >
              <PencilSimple size={16} weight="bold" aria-hidden="true" />
              <span>Edit Case</span>
            </Link>
          ) : null}

          {user.role !== "ADMIN" && caseRecord.status !== "DISPOSED" ? (
            <Link
              href={`/cases/${caseRecord.id}/properties/new`}
              className="inline-flex items-center gap-1.5 rounded bg-[#1e3a8a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#172554]"
            >
              <Plus size={16} weight="bold" aria-hidden="true" />
              <span>Add Property Exhibit</span>
            </Link>
          ) : null}

          <a
            href={`/api/case-pdf?caseId=${caseRecord.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <FilePdf size={17} weight="bold" aria-hidden="true" />
            <span>Official Case Report</span>
          </a>
        </div>
      </div>

      <section className="bg-white border border-[var(--gov-border)] rounded-md p-6 mb-6">
        <h2 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-200">
          FIR &amp; Legal Particulars
        </h2>
        <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Crime / FIR No.</dt>
            <dd className="mt-1 font-mono font-bold text-slate-900">{caseRecord.caseNumber}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Crime Classification</dt>
            <dd className="mt-1 font-semibold text-slate-900">{formatEnumLabel(caseRecord.crimeType)}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">FIR Registration Date</dt>
            <dd className="mt-1 font-mono text-slate-900">{formatISTDate(caseRecord.firDate)}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Reporting Officer</dt>
            <dd className="mt-1 text-slate-900">
              {caseRecord.reportingOfficer.fullName}{" "}
              <span className="font-mono text-xs text-slate-600">({caseRecord.reportingOfficer.officerId})</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Investigating Officer</dt>
            <dd className="mt-1 text-slate-900">
              {caseRecord.investigatingOfficerName}{" "}
              <span className="font-mono text-xs text-slate-600">({caseRecord.investigatingOfficerId})</span>
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold text-slate-500 uppercase">Acts &amp; Laws</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {caseRecord.actAndLaw.map((act) => (
                <span
                  key={act}
                  className="inline-block rounded bg-slate-100 border border-slate-300 px-2 py-0.5 text-xs font-mono font-semibold text-slate-800"
                >
                  {act}
                </span>
              ))}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Sections</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {caseRecord.section.map((sec) => (
                <span
                  key={sec}
                  className="inline-block rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-xs font-mono font-semibold text-[#1e3a8a]"
                >
                  {sec}
                </span>
              ))}
            </dd>
          </div>
        </dl>
      </section>

      <section className="bg-white border border-[var(--gov-border)] rounded-md p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-slate-900">
            Seized &amp; Attached Properties ({properties.length})
          </h2>
        </div>

        <div tabIndex={0} role="region" aria-label="Case properties" className="gov-table-region">
          <table>
            <thead>
              <tr>
                <th scope="col">Property Tag</th>
                <th scope="col">Type &amp; Category</th>
                <th scope="col">Nature of Exhibit</th>
                <th scope="col">Qty</th>
                <th scope="col">Storage Location</th>
                <th scope="col">Custodian</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {properties.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-600">
                    No property exhibits have been linked to this case yet.
                  </td>
                </tr>
              ) : (
                properties.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono font-bold text-[#1e3a8a] whitespace-nowrap">
                      <Link href={`/cases/${caseRecord.id}/properties/${p.id}`} className="hover:underline">
                        {p.propertyTag}
                      </Link>
                    </td>
                    <td className="text-xs">
                      <div className="font-semibold">{formatEnumLabel(p.propertyType)}</div>
                      <div className="text-slate-600">{p.category}</div>
                    </td>
                    <td className="text-slate-900 max-w-xs">{p.natureOfProperty}</td>
                    <td className="font-mono text-xs whitespace-nowrap">
                      {String(p.quantity)} {p.units}
                    </td>
                    <td className="text-xs text-slate-700">{p.storageLocation}</td>
                    <td className="text-xs">
                      <div className="font-semibold">{p.currentOfficer.fullName}</div>
                      <div className="font-mono text-slate-600">{p.currentOfficer.officerId}</div>
                    </td>
                    <td>
                      <StatusBadge value={p.status} />
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/cases/${caseRecord.id}/properties/${p.id}`}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
                        >
                          View
                        </Link>
                        <Link
                          href={`/properties/${p.id}/qr`}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                          title="QR Sticker"
                        >
                          <QrCode size={14} aria-hidden="true" />
                          <span>QR</span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </PortalShell>
  );
}

export default function CaseDetailPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Case Dossier..." />}>
      <CaseDetailContent params={params} />
    </Suspense>
  );
}
