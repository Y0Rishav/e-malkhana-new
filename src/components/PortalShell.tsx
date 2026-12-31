import Link from "next/link";
import type { ReactNode } from "react";
import type { SessionUser } from "@/lib/auth";
import { getScopedCaseWhere } from "@/lib/authz";
import { getPendingAlertCutoffDate } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { GovEmblem } from "./GovEmblem";
import { GovFooter } from "./GovFooter";
import { GovUtilityStrip } from "./GovUtilityStrip";
import { LogoutButton, PortalNavClient } from "./PortalNavClient";
import { StatusBadge } from "./StatusBadge";

export async function PortalShell({
  user,
  title,
  subtitle,
  prefetchedCounts,
  children,
}: {
  user: SessionUser;
  title: string;
  subtitle?: string;
  prefetchedCounts?: {
    pendingTransfersCount: number;
    pendingAlertsCount: number;
  };
  children: ReactNode;
}) {
  const [pendingTransfersCount, pendingAlertsCount] = prefetchedCounts
    ? [prefetchedCounts.pendingTransfersCount, prefetchedCounts.pendingAlertsCount]
    : await Promise.all([
        user.role === "ADMIN"
          ? Promise.resolve(0)
          : prisma.transferRequestItem.count({
              where: {
                status: "PENDING",
                transferRequest: {
                  toOfficerId: user.id,
                },
              },
            }),
        prisma.case.count({
          where: {
            AND: [
              getScopedCaseWhere(user),
              {
                status: "PENDING",
                createdAt: { lt: getPendingAlertCutoffDate() },
              },
            ],
          },
        }),
      ]);

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <GovUtilityStrip />

      <header className="no-print bg-white border-b border-slate-300">
        <div className="max-w-[1400px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <Link href="/dashboard" className="flex items-center gap-3">
            <GovEmblem className="h-11 w-11 shrink-0" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1e3a8a]">
                Jharkhand Police • Official Evidence Registry
              </p>
              <p className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                e-Malkhana Jharkhand
              </p>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right">
              <div className="flex items-center justify-end gap-2">
                <span className="text-sm font-bold text-slate-900">{user.fullName}</span>
                <StatusBadge value={user.role} />
              </div>
              <p className="text-xs text-slate-600 font-mono">
                {user.officerId} • {user.policeStation.name} ({user.policeStation.district})
              </p>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>

      <PortalNavClient
        role={user.role}
        pendingTransfersCount={pendingTransfersCount}
        pendingAlertsCount={pendingAlertsCount}
      />

      <main id="main-content" className="flex-1 max-w-[1400px] w-full mx-auto px-4 py-6">
        <div className="mb-6 pb-3 border-b border-[var(--gov-border)] flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 id="page-heading" tabIndex={-1} className="text-2xl font-bold text-slate-900 tracking-tight">
              {title}
            </h1>
            {subtitle ? <p className="mt-1 text-sm text-slate-600">{subtitle}</p> : null}
          </div>
        </div>

        {children}
      </main>

      <GovFooter />
    </div>
  );
}
