import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Warning } from "@phosphor-icons/react/dist/ssr";
import { PaginationBar } from "@/components/PaginationBar";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { getScopedCaseWhere, requirePageAuth } from "@/lib/authz";
import { formatEnumLabel, formatISTDate, getPendingAlertCutoffDate } from "@/lib/constants";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Pending Case Alerts (>7 Days)",
};

async function AlertsContent({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await requirePageAuth();
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);
  const limit = 25;

  const cutoff = getPendingAlertCutoffDate();
  const where = {
    AND: [
      getScopedCaseWhere(user),
      {
        status: "PENDING" as const,
        createdAt: { lt: cutoff },
      },
    ],
  };

  const [alerts, totalCount] = await Promise.all([
    prisma.case.findMany({
      where,
      orderBy: [{ createdAt: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        policeStation: { select: { name: true, district: true } },
        reportingOfficer: { select: { fullName: true, officerId: true } },
        _count: { select: { properties: true } },
      },
    }),
    prisma.case.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const nowMs = cutoff.getTime() + 7 * 24 * 60 * 60 * 1000;

  return (
    <PortalShell
      user={user}
      title="Pending Case Alerts (>7 Days)"
      subtitle="Cases remaining in PENDING state for more than 7 calendar days requiring supervisory review."
    >
      <div className="mb-5 flex items-center gap-3 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <Warning size={20} weight="fill" className="text-amber-700 shrink-0" aria-hidden="true" />
        <span>
          Showing <strong>{totalCount}</strong> role-scoped case(s) pending for over 7 days.
        </span>
      </div>

      <div tabIndex={0} role="region" aria-label="Overdue pending cases" className="gov-table-region">
        <table>
          <thead>
            <tr>
              <th scope="col">Case Number</th>
              <th scope="col">Police Station</th>
              <th scope="col">Crime Type</th>
              <th scope="col">FIR Date</th>
              <th scope="col">Days Pending</th>
              <th scope="col">Investigating Officer</th>
              <th scope="col">Exhibits</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {alerts.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-8 text-slate-600">
                  No cases pending beyond 7 days under your scope.
                </td>
              </tr>
            ) : (
              alerts.map((c) => {
                const daysPending = Math.max(
                  8,
                  Math.floor((nowMs - c.createdAt.getTime()) / (24 * 60 * 60 * 1000))
                );
                return (
                  <tr key={c.id}>
                    <td className="font-mono font-bold text-[#1e3a8a] whitespace-nowrap">
                      <Link href={`/cases/${c.id}`} className="hover:underline">
                        {c.caseNumber}
                      </Link>
                    </td>
                    <td className="text-xs">
                      <div className="font-semibold">{c.policeStation.name}</div>
                      <div className="text-slate-600">{c.policeStation.district}</div>
                    </td>
                    <td className="text-xs">
                      <div>{formatEnumLabel(c.crimeType)}</div>
                      <StatusBadge value={c.status} />
                    </td>
                    <td className="font-mono text-xs whitespace-nowrap">{formatISTDate(c.firDate)}</td>
                    <td className="font-mono font-bold text-red-700 whitespace-nowrap">
                      {daysPending} days
                    </td>
                    <td className="text-xs">
                      <div>{c.investigatingOfficerName}</div>
                      <div className="font-mono text-slate-600">{c.investigatingOfficerId}</div>
                    </td>
                    <td className="font-mono">{c._count.properties}</td>
                    <td>
                      <Link
                        href={`/cases/${c.id}`}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
                      >
                        Review Case
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        buildHref={(p) => `/alerts?page=${p}`}
      />
    </PortalShell>
  );
}

export default function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Pending Case Alerts..." />}>
      <AlertsContent searchParams={searchParams} />
    </Suspense>
  );
}
