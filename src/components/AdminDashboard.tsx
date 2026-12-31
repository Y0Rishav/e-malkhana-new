"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowsClockwise,
  Buildings,
  ChartBar,
  DownloadSimple,
  Fire,
  FolderOpen,
  Funnel,
  Gavel,
  Package,
  Printer,
  Scales,
  X,
} from "@phosphor-icons/react";

interface PoliceStation {
  id: string;
  name: string;
  district: string;
  sarkariId: string;
}

interface ThanaRow {
  policeStation: PoliceStation;
  totalCases: number;
  casesWithSeizedProperty: number;
  totalProperties: number;
  activeProperties: number;
  binastikaranCount: number;
  disposedOffCount: number;
}

interface DistrictRow {
  district: string;
  stationCount: number;
  totalCases: number;
  casesWithSeizedProperty: number;
  totalProperties: number;
  activeProperties: number;
  binastikaranCount: number;
  disposedOffCount: number;
}

interface RecentCaseItem {
  id: string;
  caseNumber: string;
  status: string;
  crimeType: string;
  policeStation: { name: string; district: string; sarkariId: string };
  _count: { properties: number };
}

interface RecentPropertyItem {
  id: string;
  propertyTag: string;
  status: string;
  category: string;
  policeStation: { name: string; district: string };
  case: { caseNumber: string; crimeType: string } | null;
}

interface DashboardData {
  summary: {
    cases: {
      total: number;
      withSeizedProperty: number;
      pending: number;
      underInvestigation: number;
      inCourt: number;
      disposed: number;
    };
    properties: {
      total: number;
      seized: number;
      active: number;
      disposed: number;
      released: number;
      disposedOffTotal: number;
      binastikaran: number;
      unclaimed: number;
    };
    disposalsByType: Array<{
      type: string;
      label: string;
      count: number;
    }>;
  };
  analytics: {
    thanaBreakdown: ThanaRow[];
    districtBreakdown: DistrictRow[];
    casesByCrimeType: Array<{ crimeType: string; count: number }>;
    propertiesByCategory: Array<{ category: string; count: number }>;
  };
  recent: {
    cases: RecentCaseItem[];
    properties: RecentPropertyItem[];
  };
}

interface FilterState {
  policeStationId: string;
  district: string;
  status: string;
  crimeType: string;
  dateFrom: string;
  dateTo: string;
  propertyCategory: string;
  propertyStatus: string;
}

const EMPTY_FILTERS: FilterState = {
  policeStationId: "",
  district: "",
  status: "",
  crimeType: "",
  dateFrom: "",
  dateTo: "",
  propertyCategory: "",
  propertyStatus: "",
};

export function AdminDashboard({ stations }: { stations: PoliceStation[] }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);

  const fetchDashboardData = useCallback(async (overrideFilters?: FilterState) => {
    setLoading(true);
    try {
      const active = overrideFilters ?? filters;
      const params = new URLSearchParams();
      Object.entries(active).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });

      const response = await fetch(`/api/admin/dashboard?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to fetch dashboard data");

      const result = (await response.json()) as { data: DashboardData };
      setData(result.data);
    } catch {
      // Keep previous data visible if refresh fails
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/admin/dashboard");
        if (!response.ok) return;
        const result = (await response.json()) as { data: DashboardData };
        if (!cancelled) {
          setData(result.data);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleFilterChange(key: keyof FilterState, value: string) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function handleApplyFilters() {
    void fetchDashboardData(filters);
    setShowFilters(false);
  }

  function handleClearFilters() {
    setFilters(EMPTY_FILTERS);
    void fetchDashboardData(EMPTY_FILTERS);
  }

  function handleExportThanaCsv() {
    if (!data) return;
    const headers = [
      "Police Station",
      "Sarkari Code",
      "District",
      "Total Cases",
      "Cases With Seized Property",
      "Total Properties Seized",
      "Active Properties",
      "Binastikaran (Destroyed)",
      "Total Disposed Off",
    ];
    const rows = data.analytics.thanaBreakdown.map((row) => [
      `"${row.policeStation.name.replaceAll('"', '""')}"`,
      `"${row.policeStation.sarkariId}"`,
      `"${row.policeStation.district}"`,
      row.totalCases,
      row.casesWithSeizedProperty,
      row.totalProperties,
      row.activeProperties,
      row.binastikaranCount,
      row.disposedOffCount,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `emalkhana-thana-summary-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const districts = Array.from(new Set(stations.map((s) => s.district))).sort();

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1e3a8a]" />
      </div>
    );
  }

  if (!data) return null;

  const thanaTotals = data.analytics.thanaBreakdown.reduce(
    (acc, row) => ({
      totalCases: acc.totalCases + row.totalCases,
      casesWithSeizedProperty: acc.casesWithSeizedProperty + row.casesWithSeizedProperty,
      totalProperties: acc.totalProperties + row.totalProperties,
      activeProperties: acc.activeProperties + row.activeProperties,
      binastikaranCount: acc.binastikaranCount + row.binastikaranCount,
      disposedOffCount: acc.disposedOffCount + row.disposedOffCount,
    }),
    {
      totalCases: 0,
      casesWithSeizedProperty: 0,
      totalProperties: 0,
      activeProperties: 0,
      binastikaranCount: 0,
      disposedOffCount: 0,
    }
  );

  return (
    <div className="space-y-6">
      {/* Filter & Export Bar */}
      <div className="no-print bg-white border border-[var(--gov-border)] rounded-md p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded border text-sm font-semibold transition-colors cursor-pointer ${
                showFilters
                  ? "bg-[#1e3a8a] text-white border-[#1e3a8a]"
                  : "bg-white text-slate-800 border-slate-300 hover:bg-slate-50"
              }`}
            >
              <Funnel size={17} weight="bold" aria-hidden="true" />
              <span>Filters</span>
              {activeFilterCount > 0 ? (
                <span className="bg-amber-500 text-slate-950 text-xs font-bold px-2 py-0.5 rounded-full">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>

            {activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 rounded hover:bg-red-100 transition-colors cursor-pointer"
              >
                <X size={15} weight="bold" aria-hidden="true" />
                <span>Clear All</span>
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportThanaCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-white text-slate-800 border border-slate-300 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <DownloadSimple size={16} weight="bold" aria-hidden="true" />
              <span>Export Thana CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-white text-slate-800 border border-slate-300 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Printer size={16} weight="bold" aria-hidden="true" />
              <span>Print Summary</span>
            </button>
            <button
              type="button"
              onClick={() => void fetchDashboardData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold hover:bg-slate-200 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <ArrowsClockwise size={16} weight="bold" className={loading ? "animate-spin" : ""} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Panel */}
        {showFilters ? (
          <div className="mt-4 pt-4 border-t border-slate-200">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Police Station (Thana)
                </label>
                <select
                  value={filters.policeStationId}
                  onChange={(e) => handleFilterChange("policeStationId", e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]"
                >
                  <option value="">All Stations</option>
                  {stations.map((station) => (
                    <option key={station.id} value={station.id}>
                      {station.name} ({station.sarkariId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  District
                </label>
                <select
                  value={filters.district}
                  onChange={(e) => handleFilterChange("district", e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]"
                >
                  <option value="">All Districts</option>
                  {districts.map((district) => (
                    <option key={district} value={district}>
                      {district}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Case Status
                </label>
                <select
                  value={filters.status}
                  onChange={(e) => handleFilterChange("status", e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]"
                >
                  <option value="">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="UNDER_INVESTIGATION">Under Investigation</option>
                  <option value="IN_COURT">In Court</option>
                  <option value="DISPOSED">Disposed</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Crime Type
                </label>
                <select
                  value={filters.crimeType}
                  onChange={(e) => handleFilterChange("crimeType", e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]"
                >
                  <option value="">All Crime Types</option>
                  <option value="THEFT">Theft</option>
                  <option value="ROBBERY">Robbery</option>
                  <option value="BURGLARY">Burglary</option>
                  <option value="MURDER">Murder</option>
                  <option value="ASSAULT">Assault</option>
                  <option value="FRAUD">Fraud</option>
                  <option value="KIDNAPPING">Kidnapping</option>
                  <option value="DACOITY">Dacoity</option>
                  <option value="CYBER_CRIME">Cyber Crime</option>
                  <option value="DRUG_OFFENCE">Drug Offence</option>
                  <option value="ARMS_ACT">Arms Act</option>
                  <option value="DOMESTIC_VIOLENCE">Domestic Violence</option>
                  <option value="SEXUAL_OFFENCE">Sexual Offence</option>
                  <option value="CHEATING">Cheating</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date From (FIR / Seizure)
                </label>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => handleFilterChange("dateFrom", e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date To (FIR / Seizure)
                </label>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => handleFilterChange("dateTo", e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Property Category
                </label>
                <input
                  type="text"
                  value={filters.propertyCategory}
                  onChange={(e) => handleFilterChange("propertyCategory", e.target.value)}
                  placeholder="e.g. Electronics, Vehicle"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Property Status
                </label>
                <select
                  value={filters.propertyStatus}
                  onChange={(e) => handleFilterChange("propertyStatus", e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#1e3a8a]"
                >
                  <option value="">All Statuses</option>
                  <option value="SEIZED">Seized</option>
                  <option value="IN_TRANSIT">In Transit</option>
                  <option value="IN_LAB">In Lab</option>
                  <option value="IN_COURT">In Court</option>
                  <option value="DISPOSED">Disposed</option>
                  <option value="RELEASED">Released</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-4">
              <button
                type="button"
                onClick={() => setShowFilters(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyFilters}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1e3a8a] rounded hover:bg-[#172554] transition-colors cursor-pointer"
              >
                Apply Filters
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Key District & Seizure KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Properties Seized in District */}
        <div className="bg-white border border-[var(--gov-border)] border-t-4 border-t-[#1e3a8a] rounded-md p-4">
          <div className="flex items-center gap-2.5 mb-2">
            <Package size={22} weight="bold" className="text-[#1e3a8a]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">Total Properties Seized</h3>
          </div>
          <p className="text-3xl font-mono font-bold text-slate-900">{data.summary.properties.total}</p>
          <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between text-xs text-slate-600">
            <span>Active in Custody: <strong className="text-[#1e3a8a]">{data.summary.properties.active}</strong></span>
            <span>Unclaimed: <strong>{data.summary.properties.unclaimed}</strong></span>
          </div>
        </div>

        {/* Cases with Seized Property */}
        <div className="bg-white border border-[var(--gov-border)] border-t-4 border-t-amber-600 rounded-md p-4">
          <div className="flex items-center gap-2.5 mb-2">
            <FolderOpen size={22} weight="bold" className="text-amber-600" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">Cases w/ Seized Property</h3>
          </div>
          <p className="text-3xl font-mono font-bold text-slate-900">{data.summary.cases.withSeizedProperty}</p>
          <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between text-xs text-slate-600">
            <span>Total Registered Cases: <strong className="text-slate-900">{data.summary.cases.total}</strong></span>
            <span>Pending: <strong className="text-amber-700">{data.summary.cases.pending}</strong></span>
          </div>
        </div>

        {/* Binastikaran (Destroyed) */}
        <div className="bg-white border border-[var(--gov-border)] border-t-4 border-t-red-700 rounded-md p-4">
          <div className="flex items-center gap-2.5 mb-2">
            <Fire size={22} weight="bold" className="text-red-700" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">Binastikaran (Destroyed)</h3>
          </div>
          <p className="text-3xl font-mono font-bold text-red-800">{data.summary.properties.binastikaran}</p>
          <p className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
            Properties destroyed under court order
          </p>
        </div>

        {/* Total Disposed Off */}
        <div className="bg-white border border-[var(--gov-border)] border-t-4 border-t-[#138808] rounded-md p-4">
          <div className="flex items-center gap-2.5 mb-2">
            <Gavel size={22} weight="bold" className="text-[#138808]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">Total Disposed Off</h3>
          </div>
          <p className="text-3xl font-mono font-bold text-emerald-800">{data.summary.properties.disposedOffTotal}</p>
          <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between text-xs text-slate-600">
            <span>
              Disposal Rate:{" "}
              <strong className="text-emerald-800">
                {data.summary.properties.total > 0
                  ? Math.round((data.summary.properties.disposedOffTotal / data.summary.properties.total) * 100)
                  : 0}
                %
              </strong>
            </span>
            <span>Cases Disposed: <strong>{data.summary.cases.disposed}</strong></span>
          </div>
        </div>
      </div>

      {/* District-Wise Seizure & Disposal Summary */}
      <section className="bg-white border border-[var(--gov-border)] rounded-md p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Buildings size={19} weight="bold" className="text-[#1e3a8a]" aria-hidden="true" />
            <span>District-Wise Seized Property &amp; Disposal Summary</span>
          </h3>
          <span className="text-xs text-slate-500">
            {data.analytics.districtBreakdown.length} District(s)
          </span>
        </div>

        <div tabIndex={0} role="region" aria-label="District-wise summary" className="gov-table-region">
          <table>
            <thead>
              <tr>
                <th scope="col">District</th>
                <th scope="col">Police Stations</th>
                <th scope="col">Total Cases</th>
                <th scope="col">Cases w/ Seized Property</th>
                <th scope="col">Total Properties Seized</th>
                <th scope="col">Active / In Custody</th>
                <th scope="col">Binastikaran (Destroyed)</th>
                <th scope="col">Total Disposed Off</th>
              </tr>
            </thead>
            <tbody>
              {data.analytics.districtBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-6 text-slate-600">
                    No district records match the current filters.
                  </td>
                </tr>
              ) : (
                data.analytics.districtBreakdown.map((d) => (
                  <tr key={d.district}>
                    <td className="font-bold text-slate-900">{d.district}</td>
                    <td className="font-mono">{d.stationCount}</td>
                    <td className="font-mono">{d.totalCases}</td>
                    <td className="font-mono font-semibold text-[#1e3a8a]">{d.casesWithSeizedProperty}</td>
                    <td className="font-mono font-bold text-slate-900">{d.totalProperties}</td>
                    <td className="font-mono text-amber-800">{d.activeProperties}</td>
                    <td className="font-mono font-semibold text-red-800">{d.binastikaranCount}</td>
                    <td className="font-mono font-bold text-emerald-800">{d.disposedOffCount}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Thana-Wise Complete Breakdown */}
      <section className="bg-white border border-[var(--gov-border)] rounded-md p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Buildings size={19} weight="bold" className="text-[#1e3a8a]" aria-hidden="true" />
              <span>Thana-Wise Property Seizure &amp; Binastikaran Summary</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Station-wise count of properties seized, cases with seized property, destroyed (Binastikaran), and total disposed off.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600">
            {data.analytics.thanaBreakdown.length} Police Stations
          </span>
        </div>

        <div tabIndex={0} role="region" aria-label="Thana-wise property summary" className="gov-table-region">
          <table>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Police Station (Thana)</th>
                <th scope="col">District</th>
                <th scope="col">Total Cases</th>
                <th scope="col">Cases w/ Seized Property</th>
                <th scope="col">Total Properties Seized</th>
                <th scope="col">Active / In Custody</th>
                <th scope="col">Binastikaran (Destroyed)</th>
                <th scope="col">Total Disposed Off</th>
              </tr>
            </thead>
            <tbody>
              {data.analytics.thanaBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-6 text-slate-600">
                    No police stations match the current filters.
                  </td>
                </tr>
              ) : (
                data.analytics.thanaBreakdown.map((row, idx) => (
                  <tr key={row.policeStation.id}>
                    <td className="font-mono text-xs text-slate-600">{idx + 1}</td>
                    <td>
                      <Link
                        href={`/cases/manage?policeStationId=${row.policeStation.id}`}
                        className="font-bold text-[#1e3a8a] hover:underline"
                      >
                        {row.policeStation.name}
                      </Link>
                      <div className="font-mono text-[11px] text-slate-500">
                        {row.policeStation.sarkariId}
                      </div>
                    </td>
                    <td className="text-xs text-slate-700">{row.policeStation.district}</td>
                    <td className="font-mono">{row.totalCases}</td>
                    <td className="font-mono font-semibold text-[#1e3a8a]">
                      {row.casesWithSeizedProperty}
                    </td>
                    <td className="font-mono font-bold text-slate-900">{row.totalProperties}</td>
                    <td className="font-mono text-amber-800">{row.activeProperties}</td>
                    <td className="font-mono font-semibold text-red-800">{row.binastikaranCount}</td>
                    <td className="font-mono font-bold text-emerald-800">{row.disposedOffCount}</td>
                  </tr>
                ))
              )}
            </tbody>
            {data.analytics.thanaBreakdown.length > 0 ? (
              <tfoot>
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                  <td colSpan={3} className="text-xs uppercase tracking-wider text-slate-800">
                    Grand Total ({data.analytics.thanaBreakdown.length} Stations)
                  </td>
                  <td className="font-mono">{thanaTotals.totalCases}</td>
                  <td className="font-mono text-[#1e3a8a]">{thanaTotals.casesWithSeizedProperty}</td>
                  <td className="font-mono text-slate-900">{thanaTotals.totalProperties}</td>
                  <td className="font-mono text-amber-800">{thanaTotals.activeProperties}</td>
                  <td className="font-mono text-red-800">{thanaTotals.binastikaranCount}</td>
                  <td className="font-mono text-emerald-800">{thanaTotals.disposedOffCount}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </section>

      {/* Secondary Analytics Grid: Disposal Modes, Case Status & Quick Admin Links, Crime Types, Property Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Disposal Mode Breakdown (Binastikaran, Jimmenama, Returned, Auctioned, Court Custody) */}
        <div className="bg-white border border-[var(--gov-border)] rounded-md p-5">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Scales size={19} weight="bold" className="text-[#138808]" aria-hidden="true" />
            <span>Disposal Breakdown by Mode</span>
          </h3>
          <div className="space-y-3">
            {data.summary.disposalsByType.map((item) => {
              const totalDisp = data.summary.disposalsByType.reduce((s, x) => s + x.count, 0);
              const pct = totalDisp > 0 ? Math.round((item.count / totalDisp) * 100) : 0;
              return (
                <div key={item.type}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-semibold text-slate-700">{item.label}</span>
                    <span className="font-mono font-bold text-slate-900">
                      {item.count} <span className="text-xs font-normal text-slate-500">({pct}%)</span>
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all ${
                        item.type === "DESTROYED" ? "bg-red-700" : "bg-[#138808]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Case Status & Admin Quick Actions */}
        <div className="bg-white border border-[var(--gov-border)] rounded-md p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
              <FolderOpen size={19} weight="bold" className="text-[#1e3a8a]" aria-hidden="true" />
              <span>Case Status Overview</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="rounded border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-600">Pending</p>
                <p className="mt-1 text-xl font-mono font-bold text-amber-700">{data.summary.cases.pending}</p>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-600">Investigation</p>
                <p className="mt-1 text-xl font-mono font-bold text-blue-700">{data.summary.cases.underInvestigation}</p>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-600">In Court</p>
                <p className="mt-1 text-xl font-mono font-bold text-purple-700">{data.summary.cases.inCourt}</p>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-600">Disposed</p>
                <p className="mt-1 text-xl font-mono font-bold text-emerald-700">{data.summary.cases.disposed}</p>
              </div>
            </div>
          </div>

          <div className="no-print border-t border-slate-200 pt-3 flex flex-wrap gap-2">
            <Link
              href="/police-stations"
              className="px-3 py-1.5 text-xs font-semibold text-[#1e3a8a] bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
            >
              Manage Police Stations
            </Link>
            <Link
              href="/users"
              className="px-3 py-1.5 text-xs font-semibold text-[#1e3a8a] bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
            >
              Manage Officers
            </Link>
            <Link
              href="/cases/manage"
              className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-300 rounded hover:bg-slate-100"
            >
              Browse All Cases
            </Link>
            <Link
              href="/properties"
              className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-300 rounded hover:bg-slate-100"
            >
              Browse All Properties
            </Link>
            <Link
              href="/reports"
              className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-300 rounded hover:bg-slate-100"
            >
              Statistical Reports
            </Link>
          </div>
        </div>

        {/* Cases by Crime Type */}
        <div className="bg-white border border-[var(--gov-border)] rounded-md p-5">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <ChartBar size={19} weight="bold" aria-hidden="true" />
            <span>Cases by Crime Type</span>
          </h3>
          <div className="space-y-2.5">
            {data.analytics.casesByCrimeType.length === 0 ? (
              <p className="text-sm text-slate-500">No case records available.</p>
            ) : (
              data.analytics.casesByCrimeType.map((item) => (
                <div key={item.crimeType}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-semibold text-slate-700">
                      {item.crimeType.replace(/_/g, " ")}
                    </span>
                    <span className="font-mono font-bold text-slate-900">{item.count}</span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2">
                    <div
                      className="bg-[#1e3a8a] h-2 rounded-full transition-all"
                      style={{
                        width: `${
                          data.summary.cases.total > 0
                            ? Math.min(100, (item.count / data.summary.cases.total) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Properties by Category */}
        <div className="bg-white border border-[var(--gov-border)] rounded-md p-5">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Package size={19} weight="bold" aria-hidden="true" />
            <span>Properties by Category</span>
          </h3>
          <div className="space-y-2.5">
            {data.analytics.propertiesByCategory.length === 0 ? (
              <p className="text-sm text-slate-500">No property records available.</p>
            ) : (
              data.analytics.propertiesByCategory.map((item) => (
                <div key={item.category}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-semibold text-slate-700">{item.category}</span>
                    <span className="font-mono font-bold text-slate-900">{item.count}</span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2">
                    <div
                      className="bg-amber-600 h-2 rounded-full transition-all"
                      style={{
                        width: `${
                          data.summary.properties.total > 0
                            ? Math.min(100, (item.count / data.summary.properties.total) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[var(--gov-border)] rounded-md p-5">
          <h3 className="text-base font-bold text-slate-900 mb-3">Recent Cases</h3>
          <div className="space-y-2.5">
            {data.recent.cases.map((caseItem) => (
              <Link
                key={caseItem.id}
                href={`/cases/${caseItem.id}`}
                className="block p-3 bg-slate-50 rounded border border-slate-200 hover:bg-slate-100 transition-colors"
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="font-mono font-bold text-sm text-[#1e3a8a]">{caseItem.caseNumber}</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                    {caseItem.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-700">
                  {caseItem.crimeType.replace(/_/g, " ")}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {caseItem.policeStation.name} • {caseItem._count.properties} properties
                </p>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[var(--gov-border)] rounded-md p-5">
          <h3 className="text-base font-bold text-slate-900 mb-3">Recent Properties</h3>
          <div className="space-y-2.5">
            {data.recent.properties.map((property) => (
              <Link
                key={property.id}
                href={`/properties/${property.id}`}
                className="block p-3 bg-slate-50 rounded border border-slate-200 hover:bg-slate-100 transition-colors"
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="font-mono font-bold text-sm text-amber-700">{property.propertyTag}</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-900">
                    {property.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-700">{property.category}</p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {property.policeStation.name}
                  {property.case ? ` • Case: ${property.case.caseNumber}` : " • Unclaimed"}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
