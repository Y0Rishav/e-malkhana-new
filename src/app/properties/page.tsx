import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, QrCode } from "@phosphor-icons/react/dist/ssr";
import type { Prisma, PropertyStatus } from "@/generated/prisma/client";
import { PaginationBar } from "@/components/PaginationBar";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { getScopedPropertyWhere, requirePageAuth } from "@/lib/authz";
import { formatEnumLabel, formatISTDate, PROPERTY_CATEGORY_OPTIONS } from "@/lib/constants";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Property Register",
};

async function PropertiesListContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; mode?: string; category?: string; status?: string; page?: string }>;
}) {
  const user = await requirePageAuth();
  const params = await searchParams;
  const q = params.q?.trim() || "";
  const mode = params.mode?.trim().toUpperCase() || "ALL";
  const category = params.category?.trim() || "";
  const status = params.status?.trim().toUpperCase() || "";
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);
  const limit = 25;

  const filters: Prisma.PropertyWhereInput[] = [getScopedPropertyWhere(user)];
  if (mode === "CASE_PROPERTY") filters.push({ caseId: { not: null } });
  else if (mode === "UNCLAIMED") filters.push({ caseId: null });
  if (category) filters.push({ category });
  if (
    status === "SEIZED" ||
    status === "IN_TRANSIT" ||
    status === "IN_LAB" ||
    status === "IN_COURT" ||
    status === "DISPOSED" ||
    status === "RELEASED"
  ) {
    filters.push({ status: status as PropertyStatus });
  }
  if (q) {
    filters.push({
      OR: [
        { propertyTag: { contains: q, mode: "insensitive" } },
        { natureOfProperty: { contains: q, mode: "insensitive" } },
        { serialNumber: { contains: q, mode: "insensitive" } },
        { gdNumber: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  const where: Prisma.PropertyWhereInput = { AND: filters };

  const [items, totalCount] = await Promise.all([
    prisma.property.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        case: { select: { id: true, caseNumber: true } },
        policeStation: { select: { name: true, district: true } },
        currentOfficer: { select: { fullName: true, officerId: true } },
      },
    }),
    prisma.property.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const buildHref = (targetPage: number) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (mode !== "ALL") sp.set("mode", mode);
    if (category) sp.set("category", category);
    if (status) sp.set("status", status);
    sp.set("page", String(targetPage));
    return `/properties?${sp.toString()}`;
  };

  return (
    <PortalShell
      user={user}
      title="Malkhana Property Register"
      subtitle="Role-scoped register of case exhibits, kurki attachments, and unclaimed properties."
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <search className="flex-1 min-w-[280px]">
          <form
            action="/properties"
            method="GET"
            className="bg-white border border-[var(--gov-border)] rounded-md p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="prop-q" className="text-xs font-semibold text-slate-700">
                Tag / Nature / Serial / GD
              </label>
              <input
                id="prop-q"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="PROP-..."
                className="min-h-[40px] rounded border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="prop-mode" className="text-xs font-semibold text-slate-700">
                Scope
              </label>
              <select
                id="prop-mode"
                name="mode"
                defaultValue={mode}
                className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
              >
                <option value="ALL">All Properties</option>
                <option value="CASE_PROPERTY">Case-Linked Only</option>
                <option value="UNCLAIMED">Standalone / Unclaimed</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="prop-cat" className="text-xs font-semibold text-slate-700">
                Category
              </label>
              <select
                id="prop-cat"
                name="category"
                defaultValue={category}
                className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
              >
                <option value="">All Categories</option>
                {PROPERTY_CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="prop-status" className="text-xs font-semibold text-slate-700">
                Status
              </label>
              <select
                id="prop-status"
                name="status"
                defaultValue={status}
                className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
              >
                <option value="">All Statuses</option>
                <option value="SEIZED">SEIZED</option>
                <option value="IN_TRANSIT">IN TRANSIT</option>
                <option value="IN_LAB">IN LAB</option>
                <option value="IN_COURT">IN COURT</option>
                <option value="DISPOSED">DISPOSED</option>
                <option value="RELEASED">RELEASED</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="min-h-[40px] rounded bg-[#1e3a8a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#172554] cursor-pointer"
              >
                Filter
              </button>
              <Link
                href="/properties"
                className="min-h-[40px] inline-flex items-center rounded border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Reset
              </Link>
            </div>
          </form>
        </search>

        {user.role !== "ADMIN" ? (
          <Link
            href="/properties/new"
            className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] whitespace-nowrap"
          >
            <Plus size={17} weight="bold" aria-hidden="true" />
            <span>Add Standalone Property</span>
          </Link>
        ) : null}
      </div>

      <div tabIndex={0} role="region" aria-labelledby="properties-table-caption" className="gov-table-region">
        <table>
          <caption id="properties-table-caption" className="sr-only">
            Malkhana Property Register
          </caption>
          <thead>
            <tr>
              <th scope="col">Property Tag</th>
              <th scope="col">Case / GD</th>
              <th scope="col">Category &amp; Nature</th>
              <th scope="col">Seizure Date</th>
              <th scope="col">Custodian &amp; Station</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-slate-600">
                  No property records match the current filters.
                </td>
              </tr>
            ) : (
              items.map((p) => (
                <tr key={p.id}>
                  <td className="font-mono font-bold text-[#1e3a8a] whitespace-nowrap">
                    <Link href={`/properties/${p.id}`} className="hover:underline">
                      {p.propertyTag}
                    </Link>
                  </td>
                  <td className="text-xs font-mono whitespace-nowrap">
                    {p.case ? (
                      <Link href={`/cases/${p.case.id}`} className="text-[#1e3a8a] font-semibold hover:underline">
                        {p.case.caseNumber}
                      </Link>
                    ) : (
                      <span className="text-amber-800 font-semibold">
                        {p.gdNumber || "UNCLAIMED"}
                      </span>
                    )}
                  </td>
                  <td className="text-xs max-w-xs">
                    <div className="font-semibold text-slate-900">{p.natureOfProperty}</div>
                    <div className="text-slate-600">
                      {formatEnumLabel(p.propertyType)} • {p.category} ({String(p.quantity)} {p.units})
                    </div>
                  </td>
                  <td className="font-mono text-xs whitespace-nowrap">{formatISTDate(p.seizureDate)}</td>
                  <td className="text-xs">
                    <div className="font-semibold text-slate-900">{p.currentOfficer.fullName}</div>
                    <div className="text-slate-600">{p.policeStation.name}</div>
                  </td>
                  <td>
                    <StatusBadge value={p.status} />
                  </td>
                  <td className="whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/properties/${p.id}`}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
                      >
                        Ledger
                      </Link>
                      <Link
                        href={`/properties/${p.id}/qr`}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50"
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

      <PaginationBar page={page} totalPages={totalPages} totalCount={totalCount} buildHref={buildHref} />
    </PortalShell>
  );
}

export default function PropertiesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; mode?: string; category?: string; status?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Property Register..." />}>
      <PropertiesListContent searchParams={searchParams} />
    </Suspense>
  );
}
