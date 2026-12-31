"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { ACT_AND_LAW_OPTIONS, PROPERTY_CATEGORY_OPTIONS, formatEnumLabel, formatISTDate } from "@/lib/constants";
import { StatusBadge } from "./StatusBadge";

type SearchMode = "CASE" | "CASE_PROPERTY" | "UNCLAIMED";

interface StationOption {
  id: string;
  name: string;
  district: string;
}

interface CaseRow {
  id: string;
  caseNumber: string;
  crimeType: string;
  firDate: string;
  status: string;
  actAndLaw: string[];
  section: string[];
  investigatingOfficerName: string;
  investigatingOfficerId: string;
  policeStation: { name: string; district: string };
  _count: { properties: number };
}

interface PropertyRow {
  id: string;
  propertyTag: string;
  propertyType: string;
  category: string;
  natureOfProperty: string;
  seizureDate: string;
  status: string;
  gdNumber: string | null;
  case: { id: string; caseNumber: string } | null;
  policeStation: { name: string; district: string };
  currentOfficer: { fullName: string; officerId: string };
}

export function ManageCasesClient({ stations }: { stations: StationOption[] }) {
  const [mode, setMode] = useState<SearchMode>("CASE");
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [searchTick, setSearchTick] = useState(0);
  const [status, setStatus] = useState("");
  const [policeStationId, setPoliceStationId] = useState("");
  const [actAndLaw, setActAndLaw] = useState("");
  const [category, setCategory] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const [caseRows, setCaseRows] = useState<CaseRow[]>([]);
  const [propertyRows, setPropertyRows] = useState<PropertyRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const runSearch = useCallback(
    async (
      targetMode: SearchMode,
      targetPage: number,
      signal?: AbortSignal
    ) => {
      try {
        setSearchError(null);
        const sp = new URLSearchParams();
        if (debouncedQ.trim()) sp.set("q", debouncedQ.trim());
        if (status) sp.set("status", status);
        sp.set("page", String(targetPage));
        sp.set("limit", "25");

        if (targetMode === "CASE") {
          if (policeStationId) sp.set("policeStationId", policeStationId);
          if (actAndLaw) sp.set("actAndLaw", actAndLaw);
          if (dateFrom) sp.set("firDateFrom", dateFrom);
          if (dateTo) sp.set("firDateTo", dateTo);

          const res = await fetch(`/api/cases?${sp.toString()}`, { signal });
          const json = (await res.json().catch(() => null)) as {
            success?: boolean;
            message?: string;
            data?: { items: CaseRow[]; totalCount: number; totalPages: number };
          } | null;
          if (!signal?.aborted) {
            if (res.ok && json?.success && json.data) {
              setCaseRows(json.data.items);
              setTotalCount(json.data.totalCount);
              setTotalPages(json.data.totalPages);
            } else {
              setCaseRows([]);
              setTotalCount(0);
              setTotalPages(1);
              setSearchError(json?.message || "Failed to load cases");
            }
          }
        } else {
          sp.set("mode", targetMode);
          if (category) sp.set("category", category);
          if (dateFrom) sp.set("seizureDateFrom", dateFrom);
          if (dateTo) sp.set("seizureDateTo", dateTo);

          const res = await fetch(`/api/properties?${sp.toString()}`, { signal });
          const json = (await res.json().catch(() => null)) as {
            success?: boolean;
            message?: string;
            data?: { items: PropertyRow[]; totalCount: number; totalPages: number };
          } | null;
          if (!signal?.aborted) {
            if (res.ok && json?.success && json.data) {
              setPropertyRows(json.data.items);
              setTotalCount(json.data.totalCount);
              setTotalPages(json.data.totalPages);
            } else {
              setPropertyRows([]);
              setTotalCount(0);
              setTotalPages(1);
              setSearchError(json?.message || "Failed to load properties");
            }
          }
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setSearchError("Network error while searching records");
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [debouncedQ, status, policeStationId, actAndLaw, category, dateFrom, dateTo]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) {
        setLoading(true);
        void runSearch(mode, page, controller.signal);
      }
    });
    return () => controller.abort();
  }, [mode, page, searchTick, runSearch]);

  function switchMode(nextMode: SearchMode) {
    setMode(nextMode);
    setStatus("");
    setPage(1);
  }

  function handleSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setDebouncedQ(q);
    setPage(1);
    setSearchTick((t) => t + 1);
  }

  function handleReset() {
    setQ("");
    setDebouncedQ("");
    setStatus("");
    setPoliceStationId("");
    setActAndLaw("");
    setCategory("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  return (
    <div className="space-y-4">
      <div className="inline-flex flex-wrap rounded border border-slate-300 bg-white overflow-hidden text-sm">
        {(
          [
            { key: "CASE", label: "Search by Case / FIR" },
            { key: "CASE_PROPERTY", label: "Search Case-Linked Properties" },
            { key: "UNCLAIMED", label: "Search Unclaimed / GD Properties" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => switchMode(tab.key)}
            aria-pressed={mode === tab.key}
            className={`px-4 py-2.5 font-semibold border-r last:border-r-0 border-slate-300 cursor-pointer ${
              mode === tab.key ? "bg-[#1e3a8a] text-white" : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <search>
        <form
          onSubmit={handleSearchSubmit}
          className="bg-white border border-[var(--gov-border)] rounded-md p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div className="flex flex-col gap-1 lg:col-span-2">
            <label htmlFor="manage-q" className="text-xs font-semibold text-slate-700">
              {mode === "CASE"
                ? "Crime No. / Case No. / IO / Year"
                : "Property Tag / Nature / Serial / GD No."}
            </label>
            <div className="relative">
              <MagnifyingGlass size={15} className="absolute left-3 top-3 text-slate-500" aria-hidden="true" />
              <input
                id="manage-q"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={mode === "CASE" ? "e.g. FIR-142 or 2026" : "e.g. PROP- or IMEI"}
                className="w-full min-h-[40px] rounded border border-slate-400 pl-8 pr-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="manage-status" className="text-xs font-semibold text-slate-700">
              Status
            </label>
            <select
              id="manage-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
            >
              <option value="">All Statuses</option>
              {mode === "CASE" ? (
                <>
                  <option value="PENDING">PENDING</option>
                  <option value="UNDER_INVESTIGATION">UNDER INVESTIGATION</option>
                  <option value="IN_COURT">IN COURT</option>
                  <option value="DISPOSED">DISPOSED</option>
                </>
              ) : (
                <>
                  <option value="SEIZED">SEIZED</option>
                  <option value="IN_TRANSIT">IN TRANSIT</option>
                  <option value="IN_LAB">IN LAB</option>
                  <option value="IN_COURT">IN COURT</option>
                  <option value="DISPOSED">DISPOSED</option>
                  <option value="RELEASED">RELEASED</option>
                </>
              )}
            </select>
          </div>

          {mode === "CASE" ? (
            <>
              <div className="flex flex-col gap-1">
                <label htmlFor="manage-station" className="text-xs font-semibold text-slate-700">
                  Police Station
                </label>
                <select
                  id="manage-station"
                  value={policeStationId}
                  onChange={(e) => setPoliceStationId(e.target.value)}
                  className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="">All Accessible Stations</option>
                  {stations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.district})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="manage-act" className="text-xs font-semibold text-slate-700">
                  Act &amp; Law
                </label>
                <select
                  id="manage-act"
                  value={actAndLaw}
                  onChange={(e) => setActAndLaw(e.target.value)}
                  className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="">All Acts</option>
                  {ACT_AND_LAW_OPTIONS.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.value}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-1">
              <label htmlFor="manage-cat" className="text-xs font-semibold text-slate-700">
                Category
              </label>
              <select
                id="manage-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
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
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="min-h-[40px] rounded bg-[#1e3a8a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#172554] cursor-pointer"
            >
              Search
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[40px] rounded border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-3">
            <label htmlFor="date-from" className="text-xs font-semibold text-slate-700">
              {mode === "CASE" ? "FIR Date From" : "Seizure Date From"}
            </label>
            <input
              id="date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="min-h-[38px] rounded border border-slate-300 px-3 py-1 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-3">
            <label htmlFor="date-to" className="text-xs font-semibold text-slate-700">
              {mode === "CASE" ? "FIR Date To" : "Seizure Date To"}
            </label>
            <input
              id="date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="min-h-[38px] rounded border border-slate-300 px-3 py-1 text-sm"
            />
          </div>
        </form>
      </search>

      <div tabIndex={0} role="region" aria-label="Search results table" className="gov-table-region">
        {searchError ? (
          <div role="alert" className="m-3 rounded border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900">
            {searchError}
          </div>
        ) : null}
        {mode === "CASE" ? (
          <table>
            <thead>
              <tr>
                <th scope="col">Case Number</th>
                <th scope="col">Police Station</th>
                <th scope="col">Crime Type &amp; Acts</th>
                <th scope="col">FIR Date</th>
                <th scope="col">Investigating Officer</th>
                <th scope="col">Exhibits</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-600">
                    Searching case records...
                  </td>
                </tr>
              ) : caseRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-600">
                    No cases found matching your criteria.
                  </td>
                </tr>
              ) : (
                caseRows.map((c) => (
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
                      <div className="font-semibold">{formatEnumLabel(c.crimeType)}</div>
                      <div className="font-mono text-slate-600">
                        {c.actAndLaw.join(", ")} ({c.section.join(", ")})
                      </div>
                    </td>
                    <td className="font-mono text-xs whitespace-nowrap">{formatISTDate(c.firDate)}</td>
                    <td className="text-xs">
                      <div>{c.investigatingOfficerName}</div>
                      <div className="font-mono text-slate-600">{c.investigatingOfficerId}</div>
                    </td>
                    <td className="font-mono">{c._count.properties}</td>
                    <td>
                      <StatusBadge value={c.status} />
                    </td>
                    <td className="whitespace-nowrap">
                      <Link
                        href={`/cases/${c.id}`}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
                      >
                        Open Dossier
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Property Tag</th>
                <th scope="col">Case / GD</th>
                <th scope="col">Category &amp; Nature</th>
                <th scope="col">Seizure Date</th>
                <th scope="col">Custodian</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-600">
                    Searching property records...
                  </td>
                </tr>
              ) : propertyRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-600">
                    No property records found matching your criteria.
                  </td>
                </tr>
              ) : (
                propertyRows.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono font-bold text-[#1e3a8a] whitespace-nowrap">
                      <Link href={`/properties/${p.id}`} className="hover:underline">
                        {p.propertyTag}
                      </Link>
                    </td>
                    <td className="font-mono text-xs whitespace-nowrap">
                      {p.case ? (
                        <Link href={`/cases/${p.case.id}`} className="text-[#1e3a8a] font-semibold hover:underline">
                          {p.case.caseNumber}
                        </Link>
                      ) : (
                        <span className="text-amber-800 font-semibold">{p.gdNumber || "UNCLAIMED"}</span>
                      )}
                    </td>
                    <td className="text-xs max-w-xs">
                      <div className="font-semibold text-slate-900">{p.natureOfProperty}</div>
                      <div className="text-slate-600">{p.category}</div>
                    </td>
                    <td className="font-mono text-xs whitespace-nowrap">{formatISTDate(p.seizureDate)}</td>
                    <td className="text-xs">
                      <div>{p.currentOfficer.fullName}</div>
                      <div className="font-mono text-slate-600">{p.policeStation.name}</div>
                    </td>
                    <td>
                      <StatusBadge value={p.status} />
                    </td>
                    <td className="whitespace-nowrap">
                      <Link
                        href={`/properties/${p.id}`}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#1e3a8a] hover:bg-blue-50"
                      >
                        Open Ledger
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
        <p>
          Page <strong className="font-mono">{page}</strong> of{" "}
          <strong className="font-mono">{totalPages}</strong> ({totalCount} matching records)
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-50 cursor-pointer"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-50 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
