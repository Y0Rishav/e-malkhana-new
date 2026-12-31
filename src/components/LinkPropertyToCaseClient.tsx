"use client";

import { useRouter } from "next/navigation";
import { useLookup } from "./useLookup";
import { useState, type FormEvent } from "react";
import { LinkSimple, MagnifyingGlass, WarningCircle } from "@phosphor-icons/react";

interface CaseOption {
  id: string;
  caseNumber: string;
  crimeType: string;
  status: string;
  policeStation: { name: string };
}

export function LinkPropertyToCaseClient({ propertyId }: { propertyId: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { items: matches, failed, searching } = useLookup<CaseOption>(
    `/api/cases?limit=15&q=${encodeURIComponent(query.trim())}`
  );
  const cases = matches.filter((item) => item.status !== "DISPOSED");
  const [selectedCaseId, setSelectedCaseId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCaseId) {
      setError("Select a target case to link");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`/api/properties/${propertyId}/link`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId: selectedCaseId }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !payload?.success) {
        setError(payload?.message || "Failed to link property to case");
        setLoading(false);
        return;
      }

      router.refresh();
    } catch {
      setError("Network error while linking property");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-amber-50/70 border border-amber-300 rounded-md p-5 space-y-3"
    >
      <div>
        <h3 className="text-sm font-bold text-slate-900">
          Standalone Property — Link to FIR Case
        </h3>
        <p className="text-xs text-slate-700 mt-0.5">
          This property is not yet linked to a Case/FIR. Search and attach it to an active FIR below.
        </p>
      </div>

      {error ? (
        <div role="alert" className="flex items-center gap-2 text-xs text-red-900 bg-red-50 border border-red-300 rounded px-3 py-2">
          <WarningCircle size={16} weight="fill" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="link-case-search" className="text-xs font-semibold text-slate-800">
            Search Case / FIR Number
          </label>
          <div className="relative">
            <MagnifyingGlass size={15} className="absolute left-3 top-3 text-slate-500" aria-hidden="true" />
            <input
              id="link-case-search"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedCaseId("");
              }}
              placeholder="Filter FIR number..."
              className="w-full min-h-[40px] rounded border border-slate-400 bg-white pl-8 pr-3 py-1.5 text-sm"
            />
          </div>
          {failed && <p role="alert" className="text-xs text-red-800">Search failed. Check your connection and edit the search to retry.</p>}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="link-case-select" className="text-xs font-semibold text-slate-800">
            Select Active Case
          </label>
          <select
            id="link-case-select"
            value={selectedCaseId}
            onChange={(e) => setSelectedCaseId(e.target.value)}
            required
            className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">
              {searching ? "Searching..." : failed ? "Search failed" : cases.length ? "Select a case" : "No active matching cases"}
            </option>
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.caseNumber} ({c.crimeType.replace(/_/g, " ")}) — {c.policeStation.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading || !selectedCaseId}
        className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#172554] disabled:opacity-60 cursor-pointer"
      >
        <LinkSimple size={15} weight="bold" aria-hidden="true" />
        <span>{loading ? "Linking..." : "Link Property to Selected Case"}</span>
      </button>
    </form>
  );
}
