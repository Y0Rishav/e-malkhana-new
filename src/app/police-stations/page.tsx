import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import type { Prisma, StationStatus } from "@/generated/prisma/client";
import { PaginationBar } from "@/components/PaginationBar";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { requirePageAuth } from "@/lib/authz";
import { JHARKHAND_DISTRICTS } from "@/lib/constants";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Police Stations Directory",
};

async function PoliceStationsContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; district?: string; status?: string; page?: string }>;
}) {
  const user = await requirePageAuth();
  const params = await searchParams;
  const q = params.q?.trim() || "";
  const district = params.district?.trim().toUpperCase() || "";
  const status = params.status?.trim().toUpperCase() || "";
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);
  const limit = 25;

  const where: Prisma.PoliceStationWhereInput = {};
  if (user.role !== "ADMIN") {
    where.status = "ACTIVE";
  } else if (status === "ACTIVE" || status === "INACTIVE") {
    where.status = status as StationStatus;
  }
  if (district) where.district = district;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { sarkariId: { contains: q, mode: "insensitive" } },
      { district: { contains: q, mode: "insensitive" } },
    ];
  }

  const [stations, totalCount] = await Promise.all([
    prisma.policeStation.findMany({
      where,
      orderBy: [{ district: "asc" }, { name: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        _count: { select: { users: true, cases: true } },
      },
    }),
    prisma.policeStation.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  const buildHref = (targetPage: number) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (district) sp.set("district", district);
    if (status) sp.set("status", status);
    sp.set("page", String(targetPage));
    return `/police-stations?${sp.toString()}`;
  };

  return (
    <PortalShell
      user={user}
      title="Police Stations Directory"
      subtitle="Master register of Jharkhand Police Stations, Sarkari IDs, and operational status."
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <search className="flex-1 min-w-[280px]">
          <form
            action="/police-stations"
            method="GET"
            className="bg-white border border-[var(--gov-border)] rounded-md p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="station-q" className="text-xs font-semibold text-slate-700">
                Search Station / Sarkari ID
              </label>
              <input
                id="station-q"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="Name or JH-..."
                className="min-h-[40px] rounded border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="station-district" className="text-xs font-semibold text-slate-700">
                District
              </label>
              <select
                id="station-district"
                name="district"
                defaultValue={district}
                className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
              >
                <option value="">All Districts</option>
                {JHARKHAND_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {user.role === "ADMIN" ? (
              <div className="flex flex-col gap-1">
                <label htmlFor="station-status" className="text-xs font-semibold text-slate-700">
                  Status
                </label>
                <select
                  id="station-status"
                  name="status"
                  defaultValue={status}
                  className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="">All Statuses</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            ) : null}

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="min-h-[40px] rounded bg-[#1e3a8a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#172554] cursor-pointer"
              >
                Filter
              </button>
              <Link
                href="/police-stations"
                className="min-h-[40px] inline-flex items-center rounded border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Reset
              </Link>
            </div>
          </form>
        </search>

        {user.role === "ADMIN" ? (
          <Link
            href="/police-stations/new"
            className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] whitespace-nowrap"
          >
            <Plus size={17} weight="bold" aria-hidden="true" />
            <span>Register Police Station</span>
          </Link>
        ) : null}
      </div>

      <div tabIndex={0} role="region" aria-labelledby="stations-table-caption" className="gov-table-region">
        <table>
          <caption id="stations-table-caption" className="sr-only">
            Registered Police Stations in Jharkhand
          </caption>
          <thead>
            <tr>
              <th scope="col">Sarkari ID</th>
              <th scope="col">Police Station Name</th>
              <th scope="col">District</th>
              <th scope="col">Phone &amp; Address</th>
              <th scope="col">Personnel</th>
              <th scope="col">Cases</th>
              <th scope="col">Status</th>
              {user.role === "ADMIN" ? <th scope="col">Actions</th> : null}
            </tr>
          </thead>
          <tbody>
            {stations.length === 0 ? (
              <tr>
                <td colSpan={user.role === "ADMIN" ? 8 : 7} className="text-center py-8 text-slate-600">
                  No police stations match the current filters.
                </td>
              </tr>
            ) : (
              stations.map((s) => (
                <tr key={s.id}>
                  <td className="font-mono font-semibold text-[#1e3a8a] whitespace-nowrap">
                    {s.sarkariId}
                  </td>
                  <th scope="row" className="font-semibold text-slate-900">
                    {s.name}
                  </th>
                  <td className="whitespace-nowrap text-slate-800">{s.district}</td>
                  <td className="text-xs text-slate-700 max-w-xs">
                    {s.phone ? <div className="font-mono font-medium">{s.phone}</div> : null}
                    <div>{s.address}</div>
                  </td>
                  <td className="font-mono text-slate-800">{s._count.users}</td>
                  <td className="font-mono text-slate-800">{s._count.cases}</td>
                  <td>
                    <StatusBadge value={s.status} />
                  </td>
                  {user.role === "ADMIN" ? (
                    <td className="whitespace-nowrap">
                      <Link
                        href={`/police-stations/${s.id}/edit`}
                        className="inline-flex items-center rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
                      >
                        Edit Station
                      </Link>
                    </td>
                  ) : null}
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

export default function PoliceStationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; district?: string; status?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Police Stations..." />}>
      <PoliceStationsContent searchParams={searchParams} />
    </Suspense>
  );
}
