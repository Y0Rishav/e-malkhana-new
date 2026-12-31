import Link from "next/link";
import {
  ClockCounterClockwise,
  Gavel,
  PencilSimple,
  QrCode,
  ShieldCheck,
  ShieldWarning,
} from "@phosphor-icons/react/dist/ssr";
import type { SessionUser } from "@/lib/auth";
import { formatEnumLabel, formatISTDate, formatISTDateTime } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { verifyCustodyChain } from "@/lib/hash-chain";
import { LinkPropertyToCaseClient } from "./LinkPropertyToCaseClient";
import { StatusBadge } from "./StatusBadge";

export async function PropertyDetailView({
  propertyId,
  user,
  casePathId,
}: {
  propertyId: string;
  user: SessionUser;
  casePathId?: string;
}) {
  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    include: {
      policeStation: true,
      case: {
        select: { id: true, caseNumber: true, crimeType: true, status: true, firDate: true },
      },
      seizingOfficer: { select: { id: true, fullName: true, officerId: true } },
      currentOfficer: { select: { id: true, fullName: true, officerId: true } },
      images: {
        orderBy: { sortOrder: "asc" },
        include: { mediaFile: true },
      },
      custodyLogs: {
        orderBy: [{ movementTimestamp: "asc" }, { createdAt: "asc" }],
      },
      disposal: {
        include: {
          handler: { select: { fullName: true, officerId: true } },
          disposalPhotoFile: true,
          courtOrderPdfFile: true,
        },
      },
    },
  });

  if (!property) {
    return null;
  }

  const chainCheck = verifyCustodyChain(
    property.custodyLogs.map((l) => ({
      id: l.id,
      prevHash: l.prevHash,
      recordHash: l.recordHash,
      propertyId: l.propertyId,
      action: l.action,
      purpose: l.purpose,
      fromOfficerId: l.fromOfficerId,
      toOfficerId: l.toOfficerId,
      fromLocation: l.fromLocation,
      toLocation: l.toLocation,
      movementTimestamp: l.movementTimestamp,
      handlerUserId: l.handlerUserId,
    }))
  );

  const canDispose =
    property.status !== "DISPOSED" &&
    (user.role === "ADMIN" || (user.role === "SHO" && user.policeStationId === property.policeStationId));

  const canMutateCustody =
    property.status !== "DISPOSED" &&
    property.status !== "RELEASED" &&
    (user.role === "ADMIN" ||
      (user.role === "SHO" && user.policeStationId === property.policeStationId) ||
      property.currentOfficerId === user.id);

  const canLink =
    property.caseId === null &&
    (user.role === "ADMIN" ||
      (user.role === "SHO" && user.policeStationId === property.policeStationId) ||
      property.currentOfficerId === user.id);

  const basePrefix = casePathId ? `/cases/${casePathId}/properties/${property.id}` : `/properties/${property.id}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge value={property.status} />
          <StatusBadge value={property.propertyType} />
          {chainCheck.valid ? (
            <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
              <ShieldCheck size={15} weight="fill" aria-hidden="true" />
              <span>Custody Trail Verified ({chainCheck.checkedCount} entries)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-900">
              <ShieldWarning size={15} weight="fill" aria-hidden="true" />
              <span>Chain Verification Alert</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === "ADMIN" ? (
            <Link
              href={`/properties/${property.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded border border-[#1e3a8a] bg-blue-50 px-3.5 py-2 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-100"
            >
              <PencilSimple size={16} weight="bold" aria-hidden="true" />
              <span>Edit Property</span>
            </Link>
          ) : null}

          <Link
            href={`/properties/${property.id}/qr`}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50"
          >
            <QrCode size={16} weight="bold" aria-hidden="true" />
            <span>QR Evidence Label</span>
          </Link>

          <Link
            href={`${basePrefix}/custody`}
            className="inline-flex items-center gap-1.5 rounded bg-[#1e3a8a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#172554]"
          >
            <ClockCounterClockwise size={16} weight="bold" aria-hidden="true" />
            <span>{canMutateCustody ? "Log / View Custody" : "Custody History"}</span>
          </Link>

          {canDispose ? (
            <Link
              href={`${basePrefix}/disposal`}
              className="inline-flex items-center gap-1.5 rounded bg-red-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-900"
            >
              <Gavel size={16} weight="bold" aria-hidden="true" />
              <span>Court Disposal</span>
            </Link>
          ) : null}
        </div>
      </div>

      {canLink ? <LinkPropertyToCaseClient propertyId={property.id} /> : null}

      <section className="bg-white border border-[var(--gov-border)] rounded-md p-6">
        <h2 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-200">
          Property Register Particulars
        </h2>
        <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Property Tag</dt>
            <dd className="mt-1 font-mono font-bold text-[#1e3a8a]">{property.propertyTag}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Linked Case / FIR</dt>
            <dd className="mt-1">
              {property.case ? (
                <Link href={`/cases/${property.case.id}`} className="font-mono font-bold text-[#1e3a8a] hover:underline">
                  {property.case.caseNumber}
                </Link>
              ) : (
                <span className="text-amber-800 font-semibold">Unlinked / Standalone</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Category &amp; Quantity</dt>
            <dd className="mt-1 text-slate-900">
              {property.category} —{" "}
              <span className="font-mono font-semibold">
                {String(property.quantity)} {property.units}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Seizure Date</dt>
            <dd className="mt-1 font-mono text-slate-900">{formatISTDate(property.seizureDate)}</dd>
          </div>

          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold text-slate-500 uppercase">Nature of Exhibit</dt>
            <dd className="mt-1 font-semibold text-slate-900">{property.natureOfProperty}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Storage Location</dt>
            <dd className="mt-1 text-slate-900">{property.storageLocation}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Serial / Seal Mark</dt>
            <dd className="mt-1 font-mono text-slate-900">{property.serialNumber || "—"}</dd>
          </div>

          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Current Custodian</dt>
            <dd className="mt-1 text-slate-900">
              {property.currentOfficer.fullName}{" "}
              <span className="font-mono text-xs text-slate-600">({property.currentOfficer.officerId})</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Seizing Officer</dt>
            <dd className="mt-1 text-slate-900">
              {property.seizingOfficer.fullName}{" "}
              <span className="font-mono text-xs text-slate-600">({property.seizingOfficer.officerId})</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">Belonging To</dt>
            <dd className="mt-1 text-slate-900">{property.belongingTo}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500 uppercase">GD Reference</dt>
            <dd className="mt-1 font-mono text-slate-900">
              {property.gdNumber ? `${property.gdNumber} (${formatISTDate(property.gdDate)})` : "—"}
            </dd>
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <dt className="text-xs font-semibold text-slate-500 uppercase">Physical Description</dt>
            <dd className="mt-1 text-slate-800 bg-slate-50 border border-slate-200 rounded p-3">
              {property.description}
            </dd>
          </div>
        </dl>
      </section>

      {/* Evidence Photographs */}
      <section className="bg-white border border-[var(--gov-border)] rounded-md p-6">
        <h2 className="text-base font-bold text-slate-900 mb-3">
          Authenticated Evidence Media ({property.images.length})
        </h2>
        {property.images.length === 0 ? (
          <p className="text-sm text-slate-600">No photographic media attached.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {property.images.map((img) => (
              <figure key={img.id} className="border border-slate-300 rounded overflow-hidden bg-slate-50">
                {/* Authenticated streaming route enforces RBAC/ABAC on every image load */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/files/${img.mediaFileId}`}
                  alt={`Evidence photograph ${img.mediaFile.originalFilename}`}
                  className="w-full h-48 object-cover bg-slate-200"
                />
                <figcaption className="p-2.5 text-xs">
                  <p className="font-semibold text-slate-900 truncate">{img.mediaFile.originalFilename}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      {/* Disposal Record if Disposed */}
      {property.disposal ? (
        <section className="bg-red-50/50 border border-red-300 rounded-md p-6">
          <h2 className="text-base font-bold text-red-950 pb-2 border-b border-red-200">
            Final Court Disposal Record
          </h2>
          <dl className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div>
              <dt className="text-xs font-semibold text-red-900 uppercase">Disposal Mode</dt>
              <dd className="mt-1 font-bold text-slate-900">{formatEnumLabel(property.disposal.disposalType)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-red-900 uppercase">Court Order Ref. / GD No.</dt>
              <dd className="mt-1 font-mono font-semibold text-slate-900">{property.disposal.courtOrderReference}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-red-900 uppercase">Authority</dt>
              <dd className="mt-1 text-slate-900">{property.disposal.disposalAuthority}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-red-900 uppercase">Disposal Date</dt>
              <dd className="mt-1 font-mono text-slate-900">{formatISTDate(property.disposal.disposalDate)}</dd>
            </div>
            {property.disposal.receiverName ? (
              <div className="sm:col-span-2 lg:col-span-4 bg-white border border-red-200 rounded p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <dt className="text-xs font-semibold text-red-900 uppercase">Jimmedari Receiver</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">{property.disposal.receiverName}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-red-900 uppercase">Mobile Number</dt>
                  <dd className="mt-0.5 font-mono text-slate-900">{property.disposal.receiverMobile || "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-red-900 uppercase">Aadhaar Number</dt>
                  <dd className="mt-0.5 font-mono text-slate-900">{property.disposal.receiverAadhaar || "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-red-900 uppercase">Receiver Address</dt>
                  <dd className="mt-0.5 text-slate-800">{property.disposal.receiverAddress || "—"}</dd>
                </div>
              </div>
            ) : null}
            {property.disposal.remarks ? (
              <div className="sm:col-span-4">
                <dt className="text-xs font-semibold text-red-900 uppercase">Remarks</dt>
                <dd className="mt-1 text-slate-800">{property.disposal.remarks}</dd>
              </div>
            ) : null}
          </dl>
          <div className="mt-4 flex flex-wrap gap-3">
            {property.disposal.courtOrderPdfFileId ? (
              <a
                href={`/api/files/${property.disposal.courtOrderPdfFileId}?download=1`}
                className="rounded border border-slate-400 bg-white px-3 py-1.5 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
              >
                Download Court Order PDF
              </a>
            ) : null}
            {property.disposal.disposalPhotoFileId ? (
              <a
                href={`/api/files/${property.disposal.disposalPhotoFileId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded border border-slate-400 bg-white px-3 py-1.5 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
              >
                View Disposal Photo
              </a>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Latest Custody Snapshot */}
      <section className="bg-white border border-[var(--gov-border)] rounded-md p-6">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-base font-bold text-slate-900">Recent Custody Trail</h2>
          <Link href={`${basePrefix}/custody`} className="text-xs font-semibold text-[#1e3a8a] hover:underline">
            View Full Custody Ledger &rarr;
          </Link>
        </div>
        <div tabIndex={0} role="region" aria-label="Recent custody logs" className="gov-table-region">
          <table>
            <thead>
              <tr>
                <th scope="col">Timestamp (IST)</th>
                <th scope="col">Action &amp; Purpose</th>
                <th scope="col">From &rarr; To</th>
                <th scope="col">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {property.custodyLogs
                .slice()
                .reverse()
                .slice(0, 5)
                .map((log) => (
                  <tr key={log.id}>
                    <td className="font-mono text-xs whitespace-nowrap">
                      {formatISTDateTime(log.movementTimestamp)}
                    </td>
                    <td className="text-xs">
                      <span className="font-semibold">{log.action}</span> ({log.purpose})
                    </td>
                    <td className="text-xs">
                      {log.fromLocation} &rarr; <strong>{log.toLocation}</strong>
                    </td>
                    <td className="text-xs text-slate-700">
                      {log.remarks || "—"}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
