import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UserPlus } from "@phosphor-icons/react/dist/ssr";
import type { Prisma, UserRole, UserStatus } from "@/generated/prisma/client";
import { PaginationBar } from "@/components/PaginationBar";
import { PortalShell } from "@/components/PortalShell";
import { PortalSkeleton } from "@/components/PortalSkeleton";
import { StatusBadge } from "@/components/StatusBadge";
import { UserStatusToggleButton } from "@/components/UserStatusToggleButton";
import { requirePageAuth } from "@/lib/authz";
import { formatISTDateTime } from "@/lib/constants";
import { prisma, SAFE_USER_SELECT } from "@/lib/db";
import { getActivePoliceStationsCached } from "@/lib/stations-cache";

export const metadata: Metadata = {
  title: "Personnel & Officers",
};

async function UsersContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; status?: string; policeStationId?: string; page?: string }>;
}) {
  const user = await requirePageAuth(["ADMIN", "SHO"]);
  const params = await searchParams;
  const q = params.q?.trim() || "";
  const role = params.role?.trim().toUpperCase() || "";
  const status = params.status?.trim().toUpperCase() || "";
  const stationFilter = params.policeStationId?.trim() || "";
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);
  const limit = 25;

  const where: Prisma.UserWhereInput = {};
  if (user.role === "SHO") {
    where.policeStationId = user.policeStationId;
  } else if (stationFilter) {
    where.policeStationId = stationFilter;
  }

  if (role === "ADMIN" || role === "SHO" || role === "OFFICER") {
    where.role = role as UserRole;
  }
  if (status === "ACTIVE" || status === "SUSPENDED") {
    where.status = status as UserStatus;
  }
  if (q) {
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { officerId: { contains: q, mode: "insensitive" } },
      { username: { contains: q, mode: "insensitive" } },
    ];
  }

  const [users, totalCount, activeStations] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        ...SAFE_USER_SELECT,
        policeStation: {
          select: { id: true, name: true, sarkariId: true, district: true },
        },
      },
    }),
    prisma.user.count({ where }),
    user.role === "ADMIN" ? getActivePoliceStationsCached() : Promise.resolve([]),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  const buildHref = (targetPage: number) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (role) sp.set("role", role);
    if (status) sp.set("status", status);
    if (stationFilter) sp.set("policeStationId", stationFilter);
    sp.set("page", String(targetPage));
    return `/users?${sp.toString()}`;
  };

  return (
    <PortalShell
      user={user}
      title="Police Personnel Directory"
      subtitle={
        user.role === "ADMIN"
          ? "Manage officer accounts, station postings, and suspension controls statewide."
          : `Personnel posted at ${user.policeStation.name} (${user.policeStation.district}).`
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <search className="flex-1 min-w-[280px]">
          <form
            action="/users"
            method="GET"
            className="bg-white border border-[var(--gov-border)] rounded-md p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="user-q" className="text-xs font-semibold text-slate-700">
                Name / Service ID / Username
              </label>
              <input
                id="user-q"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="Search officer..."
                className="min-h-[40px] rounded border border-slate-400 px-3 py-1.5 text-sm"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="user-role" className="text-xs font-semibold text-slate-700">
                Role
              </label>
              <select
                id="user-role"
                name="role"
                defaultValue={role}
                className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
              >
                <option value="">All Roles</option>
                <option value="OFFICER">OFFICER</option>
                <option value="SHO">SHO</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="user-status" className="text-xs font-semibold text-slate-700">
                Status
              </label>
              <select
                id="user-status"
                name="status"
                defaultValue={status}
                className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </div>

            {user.role === "ADMIN" ? (
              <div className="flex flex-col gap-1">
                <label htmlFor="user-station" className="text-xs font-semibold text-slate-700">
                  Police Station
                </label>
                <select
                  id="user-station"
                  name="policeStationId"
                  defaultValue={stationFilter}
                  className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="">All Stations</option>
                  {activeStations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.district})
                    </option>
                  ))}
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
                href="/users"
                className="min-h-[40px] inline-flex items-center rounded border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Reset
              </Link>
            </div>
          </form>
        </search>

        {user.role === "ADMIN" ? (
          <Link
            href="/users/new"
            className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] whitespace-nowrap"
          >
            <UserPlus size={17} weight="bold" aria-hidden="true" />
            <span>Onboard Officer</span>
          </Link>
        ) : null}
      </div>

      <div tabIndex={0} role="region" aria-labelledby="users-table-caption" className="gov-table-region">
        <table>
          <caption id="users-table-caption" className="sr-only">
            Registered Police Personnel
          </caption>
          <thead>
            <tr>
              <th scope="col">Service ID</th>
              <th scope="col">Officer Name</th>
              <th scope="col">Username &amp; Email</th>
              <th scope="col">Role</th>
              <th scope="col">Police Station</th>
              <th scope="col">Last Login</th>
              <th scope="col">Status</th>
              {user.role === "ADMIN" ? <th scope="col">Actions</th> : null}
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={user.role === "ADMIN" ? 8 : 7} className="text-center py-8 text-slate-600">
                  No personnel records match the current filters.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id}>
                  <td className="font-mono font-semibold text-[#1e3a8a] whitespace-nowrap">
                    {u.officerId}
                  </td>
                  <th scope="row" className="font-semibold text-slate-900">
                    {u.fullName}
                  </th>
                  <td className="text-xs text-slate-700">
                    <div className="font-mono font-semibold">{u.username}</div>
                    <div>{u.email}</div>
                  </td>
                  <td>
                    <StatusBadge value={u.role} />
                  </td>
                  <td className="text-xs text-slate-800">
                    <div className="font-semibold">{u.policeStation.name}</div>
                    <div className="text-slate-600">{u.policeStation.district}</div>
                  </td>
                  <td className="text-xs font-mono text-slate-700 whitespace-nowrap">
                    {formatISTDateTime(u.lastLoginAt)}
                  </td>
                  <td>
                    <StatusBadge value={u.status} />
                  </td>
                  {user.role === "ADMIN" ? (
                    <td className="whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/users/${u.id}/edit`}
                          className="rounded border border-[#1e3a8a] bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-100"
                        >
                          Edit
                        </Link>
                        <UserStatusToggleButton
                          userId={u.id}
                          currentStatus={u.status}
                          isSelf={u.id === user.id}
                        />
                        <Link
                          href={`/users/${u.id}/transfer`}
                          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
                        >
                          Transfer Station
                        </Link>
                      </div>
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

export default function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; status?: string; policeStationId?: string; page?: string }>;
}) {
  return (
    <Suspense fallback={<PortalSkeleton heading="Loading Personnel Directory..." />}>
      <UsersContent searchParams={searchParams} />
    </Suspense>
  );
}
