import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, FolderPlus, Package } from "@phosphor-icons/react/dist/ssr";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { getScopedCaseWhere, requirePageAuth } from "@/lib/authz";
import { formatISTDate } from "@/lib/constants";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "New Malkhana Entry",
};

async function AddCaseEntryContent() {
  const user = await requirePageAuth(["SHO", "OFFICER"]);

  const recentCases = await prisma.case.findMany({
    where: {
      AND: [getScopedCaseWhere(user), { status: { not: "DISPOSED" } }],
    },
    orderBy: [{ createdAt: "desc" }],
    take: 8,
    select: {
      id: true,
      caseNumber: true,
      crimeType: true,
      firDate: true,
      status: true,
      _count: { select: { properties: true } },
    },
  });

  return (
    <PortalShell
      user={user}
      title="New Malkhana Intake"
      subtitle="Select whether you are registering a Case/FIR exhibit or a standalone Unclaimed/GD property."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border-2 border-[#1e3a8a] rounded-md p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded bg-[#eff6ff] text-[#1e3a8a] border border-blue-200">
              <FolderPlus size={22} weight="bold" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-bold text-slate-900">1. Case-Related / Kurki Property</h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              Register a new FIR case first, or choose an active FIR below to attach seized or{" "}
              <em>kurki</em> property exhibits directly to that case.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/cases/new"
              className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#172554]"
            >
              <span>Register New Case / FIR</span>
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </Link>
            <Link
              href="/cases/manage"
              className="inline-flex items-center rounded border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              Find Existing Case
            </Link>
          </div>
        </section>

        <section className="bg-white border border-[var(--gov-border)] rounded-md p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded bg-amber-50 text-amber-900 border border-amber-300">
              <Package size={22} weight="bold" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-bold text-slate-900">2. Standalone / Unclaimed Property</h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              Register abandoned, recovered, or General Diary (GD) unclaimed property without an FIR.
              It can be linked to an FIR case later from the property ledger.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/properties/new"
              className="inline-flex items-center gap-2 rounded bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-800"
            >
              <span>Register Unclaimed / Standalone Item</span>
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      <section className="mt-8 bg-white border border-[var(--gov-border)] rounded-md p-6">
        <h2 className="text-base font-bold text-slate-900 mb-3">
          Quick Attach: Your Recent Active Cases
        </h2>
        {recentCases.length === 0 ? (
          <p className="text-sm text-slate-600">No active cases found under your scope yet.</p>
        ) : (
          <div tabIndex={0} role="region" aria-label="Recent active cases" className="gov-table-region">
            <table>
              <thead>
                <tr>
                  <th scope="col">Case Number</th>
                  <th scope="col">Crime Type</th>
                  <th scope="col">FIR Date</th>
                  <th scope="col">Exhibits</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {recentCases.map((c) => (
                  <tr key={c.id}>
                    <td className="font-mono font-semibold text-[#1e3a8a]">
                      <Link href={`/cases/${c.id}`} className="hover:underline">
                        {c.caseNumber}
                      </Link>
                    </td>
                    <td>{c.crimeType.replace(/_/g, " ")}</td>
                    <td className="font-mono text-xs">{formatISTDate(c.firDate)}</td>
                    <td className="font-mono">{c._count.properties}</td>
                    <td>
                      <StatusBadge value={c.status} />
                    </td>
                    <td>
                      <Link
                        href={`/cases/${c.id}/properties/new`}
                        className="inline-flex items-center rounded border border-[#1e3a8a] px-2.5 py-1 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
                      >
                        + Add Property
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PortalShell>
  );
}

export default function AddCasePage() {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Intake Options..." />}>
      <AddCaseEntryContent />
    </Suspense>
  );
}
