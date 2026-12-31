import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowsLeftRight,
  BellRinging,
  ChartBar,
  FolderPlus,
  Package,
} from "@phosphor-icons/react/dist/ssr";
import { AdminDashboard } from "@/components/AdminDashboard";
import { ManageCasesClient } from "@/components/ManageCasesClient";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { getScopedCaseWhere, getScopedPropertyWhere, requirePageAuth } from "@/lib/authz";
import { getPendingAlertCutoffDate } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { getActivePoliceStationsCached } from "@/lib/stations-cache";

export const metadata: Metadata = {
  title: "Dashboard",
};

async function DashboardContent() {
  const user = await requirePageAuth();
  const stations = await getActivePoliceStationsCached();

  // If user is ADMIN, show the advanced admin dashboard
  if (user.role === "ADMIN") {
    return (
      <PortalShell
        user={user}
        title="e-Malkhana Administrative Dashboard"
        subtitle="State-Level Operations & Analytics Dashboard"
        prefetchedCounts={{
          pendingTransfersCount: 0,
          pendingAlertsCount: 0,
        }}
      >
        <AdminDashboard stations={stations} />
      </PortalShell>
    );
  }

  // Original dashboard for SHO and OFFICER roles
  const caseWhere = getScopedCaseWhere(user);
  const propWhere = getScopedPropertyWhere(user);
  const cutoff = getPendingAlertCutoffDate();

  const [
    totalCases,
    pendingCases,
    disposedCases,
    independentProps,
    pendingTransfers,
    overdueAlerts,
  ] = await Promise.all([
    prisma.case.count({ where: caseWhere }),
    prisma.case.count({ where: { AND: [caseWhere, { status: "PENDING" }] } }),
    prisma.case.count({ where: { AND: [caseWhere, { status: "DISPOSED" }] } }),
    prisma.property.count({ where: { AND: [propWhere, { caseId: null }] } }),
    prisma.transferRequestItem.count({
      where: { status: "PENDING", transferRequest: { toOfficerId: user.id } },
    }),
    prisma.case.count({
      where: { AND: [caseWhere, { status: "PENDING", createdAt: { lt: cutoff } }] },
    }),
  ]);

  const kpis = [
    {
      label: "Total Accessible Cases",
      value: totalCases,
      href: "/cases/manage",
      accent: "border-t-[#1e3a8a]",
    },
    {
      label: "Pending Cases",
      value: pendingCases,
      href: "/cases/manage",
      accent: "border-t-amber-600",
    },
    {
      label: "Disposed Cases",
      value: disposedCases,
      href: "/reports",
      accent: "border-t-[#138808]",
    },
    {
      label: "Unclaimed / Standalone Items",
      value: independentProps,
      href: "/properties?mode=UNCLAIMED",
      accent: "border-t-slate-600",
    },
    {
      label: "Incoming Transfers Pending",
      value: pendingTransfers,
      href: "/transferPropertyLog?direction=received",
      accent: "border-t-[#ff9933]",
    },
    {
      label: "Pending > 7 Days Alerts",
      value: overdueAlerts,
      href: "/alerts",
      accent: "border-t-red-700",
    },
  ];

  return (
    <PortalShell
      user={user}
      title="e-Malkhana Operations Dashboard"
      subtitle={`Jurisdiction: ${user.policeStation.name} (${user.policeStation.district}) • Role: ${user.role}`}
      prefetchedCounts={{
        pendingTransfersCount: pendingTransfers,
        pendingAlertsCount: overdueAlerts,
      }}
    >
      {/* KPI Grid (Asymmetric metric strips with semantic borders) */}
      <section aria-label="Operational Summary Metrics" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            href={kpi.href}
            className={`bg-white border border-[var(--gov-border)] border-t-4 ${kpi.accent} rounded-md p-4 hover:bg-slate-50 transition-colors`}
          >
            <p className="text-xs font-semibold text-slate-600 leading-snug">{kpi.label}</p>
            <p className="mt-2 text-2xl font-mono font-bold text-slate-900">{kpi.value}</p>
          </Link>
        ))}
      </section>

      {/* Quick Action Strip */}
      <section className="bg-white border border-[var(--gov-border)] rounded-md p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/addcase"
            className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#172554]"
          >
            <FolderPlus size={17} weight="bold" aria-hidden="true" />
            <span>Register Case / Property</span>
          </Link>
          <Link
            href="/transferProperty"
            className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <ArrowsLeftRight size={17} weight="bold" aria-hidden="true" />
            <span>Initiate Transfer</span>
          </Link>
          <Link
            href="/properties"
            className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Package size={17} weight="bold" aria-hidden="true" />
            <span>Property Register</span>
          </Link>
          <Link
            href="/alerts"
            className="inline-flex items-center gap-2 rounded border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-100"
          >
            <BellRinging size={17} weight="bold" aria-hidden="true" />
            <span>View Alerts ({overdueAlerts})</span>
          </Link>
          <Link
            href="/reports"
            className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <ChartBar size={17} weight="bold" aria-hidden="true" />
            <span>Statistical Reports</span>
          </Link>
        </div>
      </section>

      {/* Embedded Multi-Mode Case & Property Search Workspace */}
      <section aria-labelledby="dashboard-search-heading">
        <h2 id="dashboard-search-heading" className="text-lg font-bold text-slate-900 mb-3">
          Quick Search &amp; Register Explorer
        </h2>
        <ManageCasesClient stations={stations} />
      </section>
    </PortalShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Operations Dashboard..." />}>
      <DashboardContent />
    </Suspense>
  );
}
