import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowsLeftRight } from "@phosphor-icons/react/dist/ssr";
import type { Prisma } from "@/generated/prisma/client";
import { PaginationBar } from "@/components/PaginationBar";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { TransferItemActionsClient } from "@/components/TransferItemActionsClient";
import { requirePageAuth } from "@/lib/authz";
import { formatISTDate, formatISTDateTime } from "@/lib/constants";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Transfer Handover Log",
};

async function TransferLogContent({
  searchParams,
}: {
  searchParams: Promise<{ direction?: string; page?: string }>;
}) {
  const user = await requirePageAuth(["SHO", "OFFICER"]);
  const params = await searchParams;
  const direction = params.direction?.toLowerCase() || "all";
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);
  const limit = 20;

  const where: Prisma.TransferRequestWhereInput =
    direction === "received"
      ? { toOfficerId: user.id }
      : direction === "sent"
        ? { fromOfficerId: user.id }
        : { OR: [{ fromOfficerId: user.id }, { toOfficerId: user.id }] };

  const [transfers, totalCount] = await Promise.all([
    prisma.transferRequest.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        fromOfficer: {
          select: {
            id: true,
            fullName: true,
            officerId: true,
            policeStation: { select: { name: true } },
          },
        },
        toOfficer: {
          select: {
            id: true,
            fullName: true,
            officerId: true,
            policeStation: { select: { name: true } },
          },
        },
        items: {
          include: {
            case: { select: { id: true, caseNumber: true, crimeType: true } },
            property: { select: { id: true, propertyTag: true, natureOfProperty: true } },
          },
        },
      },
    }),
    prisma.transferRequest.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const buildHref = (targetPage: number) => `/transferPropertyLog?direction=${direction}&page=${targetPage}`;

  return (
    <PortalShell
      user={user}
      title="Custody Transfer Handover Log"
      subtitle="Two-step officer-to-officer case and property handovers."
    >
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="inline-flex rounded border border-slate-300 bg-white overflow-hidden text-sm">
          {[
            { key: "all", label: "All Transfers" },
            { key: "received", label: "Incoming (Action Needed)" },
            { key: "sent", label: "Outgoing Sent" },
          ].map((tab) => (
            <Link
              key={tab.key}
              href={`/transferPropertyLog?direction=${tab.key}`}
              className={`px-4 py-2 font-semibold border-r last:border-r-0 border-slate-300 ${
                direction === tab.key
                  ? "bg-[#1e3a8a] text-white"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        <Link
          href="/transferProperty"
          className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#172554]"
        >
          <ArrowsLeftRight size={17} weight="bold" aria-hidden="true" />
          <span>Initiate New Transfer</span>
        </Link>
      </div>

      {transfers.length === 0 ? (
        <div className="bg-white border border-[var(--gov-border)] rounded-md p-8 text-center text-sm text-slate-600">
          No transfer requests found in this view.
        </div>
      ) : (
        <div className="space-y-4">
          {transfers.map((tr) => {
            const isIncoming = tr.toOfficerId === user.id;
            return (
              <article key={tr.id} className="bg-white border border-[var(--gov-border)] rounded-md p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold uppercase px-2 py-0.5 rounded border ${
                          isIncoming
                            ? "bg-amber-50 text-amber-900 border-amber-300"
                            : "bg-blue-50 text-blue-900 border-blue-300"
                        }`}
                      >
                        {isIncoming ? "Incoming Handover" : "Outgoing Handover"}
                      </span>
                      <StatusBadge value={tr.status} />
                      <span className="font-mono text-xs text-slate-600">
                        Transfer Date: {formatISTDate(tr.transferDate)}
                      </span>
                      {tr.gdNumber ? (
                        <span className="font-mono text-xs font-semibold text-[#1e3a8a] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                          GD No: {tr.gdNumber}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm text-slate-800">
                      From <strong>{tr.fromOfficer.fullName}</strong> ({tr.fromOfficer.officerId}) &rarr; To{" "}
                      <strong>{tr.toOfficer.fullName}</strong> ({tr.toOfficer.officerId})
                    </p>
                    {tr.remarks ? <p className="text-xs text-slate-600">Remarks: {tr.remarks}</p> : null}
                  </div>
                  <span className="text-xs font-mono text-slate-500">
                    Logged {formatISTDateTime(tr.createdAt)}
                  </span>
                </div>

                <ul className="mt-3 divide-y divide-slate-200">
                  {tr.items.map((item) => (
                    <li key={item.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-sm">
                        <span className="font-mono text-xs font-bold uppercase text-slate-500 mr-2">
                          [{item.itemType}]
                        </span>
                        {item.itemType === "CASE" && item.case ? (
                          <Link
                            href={`/cases/${item.case.id}`}
                            className="font-mono font-bold text-[#1e3a8a] hover:underline"
                          >
                            {item.case.caseNumber} ({item.case.crimeType.replace(/_/g, " ")})
                          </Link>
                        ) : item.property ? (
                          <Link
                            href={`/properties/${item.property.id}`}
                            className="font-semibold text-[#1e3a8a] hover:underline"
                          >
                            <span className="font-mono">{item.property.propertyTag}</span> —{" "}
                            {item.property.natureOfProperty}
                          </Link>
                        ) : (
                          <span>Item</span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <StatusBadge value={item.status} />
                        {isIncoming && item.status === "PENDING" ? (
                          <TransferItemActionsClient transferId={tr.id} itemId={item.id} />
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      )}

      <PaginationBar page={page} totalPages={totalPages} totalCount={totalCount} buildHref={buildHref} />
    </PortalShell>
  );
}

export default function TransferPropertyLogPage({
  searchParams,
}: {
  searchParams: Promise<{ direction?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Transfer Handover Log..." />}>
      <TransferLogContent searchParams={searchParams} />
    </Suspense>
  );
}
