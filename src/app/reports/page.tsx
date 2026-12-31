import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { PrintStickerButton } from "@/components/PrintStickerButton";
import { StatusBadge } from "@/components/StatusBadge";
import { getScopedCaseWhere, getScopedPropertyWhere, requirePageAuth } from "@/lib/authz";
import { formatEnumLabel, formatISTDateTime } from "@/lib/constants";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Statistical Reports",
};

async function ReportsContent() {
  const user = await requirePageAuth();
  const caseWhere = getScopedCaseWhere(user);
  const propWhere = getScopedPropertyWhere(user);

  const [
    caseStatusGroups,
    propertyStatusGroups,
    crimeTypeGroups,
    stationSummary,
    totalDisposals,
  ] = await Promise.all([
    prisma.case.groupBy({
      by: ["status"],
      where: caseWhere,
      _count: { _all: true },
    }),
    prisma.property.groupBy({
      by: ["status"],
      where: propWhere,
      _count: { _all: true },
    }),
    prisma.case.groupBy({
      by: ["crimeType"],
      where: caseWhere,
      _count: { _all: true },
      orderBy: { _count: { crimeType: "desc" } },
      take: 15,
    }),
    user.role === "ADMIN"
      ? prisma.policeStation.findMany({
          where: { status: "ACTIVE" },
          orderBy: [{ district: "asc" }, { name: "asc" }],
          take: 50,
          select: {
            id: true,
            name: true,
            sarkariId: true,
            district: true,
            _count: { select: { cases: true, properties: true, users: true } },
          },
        })
      : Promise.resolve([]),
    prisma.disposal.count({
      where:
        user.role === "ADMIN"
          ? {}
          : { property: propWhere },
    }),
  ]);

  const totalCases = caseStatusGroups.reduce((acc, g) => acc + g._count._all, 0);
  const totalProps = propertyStatusGroups.reduce((acc, g) => acc + g._count._all, 0);

  return (
    <PortalShell
      user={user}
      title="e-Malkhana Statistical Reports"
      subtitle={`SQL-aggregated register metrics • Generated ${formatISTDateTime(new Date())} IST`}
    >
      <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-6">
        <p className="text-xs text-slate-600">
          All counts reflect your strict role-based jurisdiction ({user.role} — {user.policeStation.name}).
        </p>
        <PrintStickerButton label="Print Official Report" />
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="gov-print-card bg-white border border-[var(--gov-border)] rounded-md p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Cases in Scope</p>
          <p className="mt-1 text-3xl font-mono font-bold text-[#1e3a8a]">{totalCases}</p>
        </div>
        <div className="gov-print-card bg-white border border-[var(--gov-border)] rounded-md p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Properties Tracked</p>
          <p className="mt-1 text-3xl font-mono font-bold text-slate-900">{totalProps}</p>
        </div>
        <div className="gov-print-card bg-white border border-[var(--gov-border)] rounded-md p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Court Disposals Executed</p>
          <p className="mt-1 text-3xl font-mono font-bold text-emerald-800">{totalDisposals}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <section className="gov-print-card bg-white border border-[var(--gov-border)] rounded-md p-5">
          <h2 className="text-base font-bold text-slate-900 mb-3">Cases by Status</h2>
          <div tabIndex={0} role="region" aria-label="Cases by status" className="gov-table-region">
            <table>
              <thead>
                <tr>
                  <th scope="col">Case Status</th>
                  <th scope="col">Count</th>
                  <th scope="col">Share</th>
                </tr>
              </thead>
              <tbody>
                {caseStatusGroups.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-6 text-slate-600">
                      No case data available.
                    </td>
                  </tr>
                ) : (
                  caseStatusGroups.map((g) => (
                    <tr key={g.status}>
                      <td>
                        <StatusBadge value={g.status} />
                      </td>
                      <td className="font-mono font-bold">{g._count._all}</td>
                      <td className="font-mono text-xs">
                        {totalCases > 0 ? `${Math.round((g._count._all / totalCases) * 100)}%` : "0%"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="gov-print-card bg-white border border-[var(--gov-border)] rounded-md p-5">
          <h2 className="text-base font-bold text-slate-900 mb-3">Properties by Custody State</h2>
          <div tabIndex={0} role="region" aria-label="Properties by custody state" className="gov-table-region">
            <table>
              <thead>
                <tr>
                  <th scope="col">Property Status</th>
                  <th scope="col">Count</th>
                  <th scope="col">Share</th>
                </tr>
              </thead>
              <tbody>
                {propertyStatusGroups.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-6 text-slate-600">
                      No property data available.
                    </td>
                  </tr>
                ) : (
                  propertyStatusGroups.map((g) => (
                    <tr key={g.status}>
                      <td>
                        <StatusBadge value={g.status} />
                      </td>
                      <td className="font-mono font-bold">{g._count._all}</td>
                      <td className="font-mono text-xs">
                        {totalProps > 0 ? `${Math.round((g._count._all / totalProps) * 100)}%` : "0%"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="gov-print-card bg-white border border-[var(--gov-border)] rounded-md p-5 mb-6">
        <h2 className="text-base font-bold text-slate-900 mb-3">Crime Classification Breakdown</h2>
        <div tabIndex={0} role="region" aria-label="Crime classification breakdown" className="gov-table-region">
          <table>
            <thead>
              <tr>
                <th scope="col">Crime Type</th>
                <th scope="col">Registered Cases</th>
              </tr>
            </thead>
            <tbody>
              {crimeTypeGroups.length === 0 ? (
                <tr>
                  <td colSpan={2} className="text-center py-6 text-slate-600">
                    No crime records in scope.
                  </td>
                </tr>
              ) : (
                crimeTypeGroups.map((g) => (
                  <tr key={g.crimeType}>
                    <th scope="row" className="font-semibold text-slate-900">
                      {formatEnumLabel(g.crimeType)}
                    </th>
                    <td className="font-mono font-bold">{g._count._all}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {user.role === "ADMIN" ? (
        <section className="gov-print-card bg-white border border-[var(--gov-border)] rounded-md p-5">
          <h2 className="text-base font-bold text-slate-900 mb-3">
            Police Station Workload Summary (Top 50 Active Stations)
          </h2>
          <div tabIndex={0} role="region" aria-label="Station summary" className="gov-table-region">
            <table>
              <thead>
                <tr>
                  <th scope="col">Sarkari ID</th>
                  <th scope="col">Police Station</th>
                  <th scope="col">District</th>
                  <th scope="col">Officers</th>
                  <th scope="col">Cases</th>
                  <th scope="col">Properties</th>
                </tr>
              </thead>
              <tbody>
                {stationSummary.map((s) => (
                  <tr key={s.id}>
                    <td className="font-mono text-[#1e3a8a] font-semibold">
                      <Link href={`/police-stations/${s.id}/edit`} className="hover:underline">
                        {s.sarkariId}
                      </Link>
                    </td>
                    <th scope="row" className="font-semibold text-slate-900">
                      {s.name}
                    </th>
                    <td>{s.district}</td>
                    <td className="font-mono">{s._count.users}</td>
                    <td className="font-mono">{s._count.cases}</td>
                    <td className="font-mono">{s._count.properties}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </PortalShell>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<PortalSkeleton heading="Compiling Statistical Reports..." />}>
      <ReportsContent />
    </Suspense>
  );
}
