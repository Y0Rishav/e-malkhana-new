import Link from "next/link";
import { ShieldCheck, ShieldWarning } from "@phosphor-icons/react/dist/ssr";
import type { SessionUser } from "@/lib/auth";
import { formatISTDateTime } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { verifyCustodyChain } from "@/lib/hash-chain";
import { CustodyLogFormClient } from "./CustodyLogFormClient";
import { StatusBadge } from "./StatusBadge";

export async function CustodyLedgerView({
  propertyId,
  user,
  backHref,
}: {
  propertyId: string;
  user: SessionUser;
  backHref: string;
}) {
  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    include: {
      policeStation: true,
      currentOfficer: { select: { id: true, fullName: true, officerId: true } },
      custodyLogs: {
        orderBy: [{ movementTimestamp: "asc" }, { createdAt: "asc" }],
        include: {
          handler: { select: { fullName: true, officerId: true } },
        },
      },
    },
  });

  if (!property) return null;

  const verification = verifyCustodyChain(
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

  const canMutate =
    property.status !== "DISPOSED" &&
    property.status !== "RELEASED" &&
    (user.role === "ADMIN" ||
      (user.role === "SHO" && user.policeStationId === property.policeStationId) ||
      property.currentOfficerId === user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="rounded border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          &larr; Back to Property Ledger
        </Link>
        <div className="flex items-center gap-2">
          <StatusBadge value={property.status} />
          {verification.valid ? (
            <span className="inline-flex items-center gap-1.5 rounded border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
              <ShieldCheck size={16} weight="fill" aria-hidden="true" />
              <span>Custody Trail Verified ({verification.checkedCount} entries)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded border border-red-300 bg-red-50 px-3 py-1 text-xs font-semibold text-red-900">
              <ShieldWarning size={16} weight="fill" aria-hidden="true" />
              <span>Integrity Error: {verification.reason}</span>
            </span>
          )}
        </div>
      </div>

      {canMutate ? (
        <CustodyLogFormClient
          key={property.custodyLogs.at(-1)?.id ?? property.id}
          propertyId={property.id}
          defaultFromOfficerId={property.currentOfficer.officerId}
          defaultFromLocation={property.storageLocation}
        />
      ) : (
        <div className="bg-slate-100 border border-slate-300 rounded p-4 text-sm text-slate-800">
          {property.status === "DISPOSED" || property.status === "RELEASED"
            ? `Custody movements are permanently closed because this property is marked ${property.status}.`
            : "Read-only view: only the current custodian, station SHO, or State Admin can append custody records."}
        </div>
      )}

      <section className="bg-white border border-[var(--gov-border)] rounded-md p-6">
        <h2 className="text-base font-bold text-slate-900 mb-4">
          Append-Only Chain of Custody Register ({property.custodyLogs.length} Events)
        </h2>

        <div tabIndex={0} role="region" aria-label="Full custody ledger" className="gov-table-region">
          <table>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Timestamp (IST)</th>
                <th scope="col">Action / Purpose</th>
                <th scope="col">Handover Officers</th>
                <th scope="col">Movement Path</th>
                <th scope="col">Remarks &amp; Handler</th>
              </tr>
            </thead>
            <tbody>
              {property.custodyLogs.map((log, index) => (
                <tr key={log.id}>
                  <td className="font-mono font-semibold text-slate-700">{index + 1}</td>
                  <td className="font-mono text-xs whitespace-nowrap">
                    {formatISTDateTime(log.movementTimestamp)}
                  </td>
                  <td className="text-xs whitespace-nowrap">
                    <div className="font-bold text-slate-900">{log.action}</div>
                    <div className="text-slate-600">{log.purpose}</div>
                  </td>
                  <td className="text-xs">
                    <div>
                      From: <strong>{log.fromOfficerName}</strong> ({log.fromOfficerId})
                    </div>
                    {log.toOfficerId ? (
                      <div>
                        To: <strong>{log.toOfficerName}</strong> ({log.toOfficerId})
                      </div>
                    ) : null}
                  </td>
                  <td className="text-xs">
                    <div>{log.fromLocation}</div>
                    <div className="font-semibold text-[#1e3a8a]">&rarr; {log.toLocation}</div>
                  </td>
                  <td className="text-xs max-w-xs">
                    <div>{log.remarks || "—"}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Recorded by {log.handler.fullName} ({log.handler.officerId})
                    </div>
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
