"use client";

import { useLookup } from "./useLookup";
import { useState, type FormEvent } from "react";
import { ArrowsLeftRight, MagnifyingGlass, WarningCircle } from "@phosphor-icons/react";

interface OfficerOption {
  id: string;
  fullName: string;
  officerId: string;
  role: string;
  policeStation: { name: string; district: string };
}

interface OwnedCase {
  id: string;
  caseNumber: string;
  crimeType: string;
  status: string;
  _count: { properties: number };
}

interface OwnedProperty {
  id: string;
  propertyTag: string;
  natureOfProperty: string;
  propertyType: string;
  status: string;
}

export function InitiateTransferClient({
  ownedCases,
  ownedProperties,
  todayIso,
}: {
  ownedCases: OwnedCase[];
  ownedProperties: OwnedProperty[];
  todayIso: string;
}) {
  const [officerQuery, setOfficerQuery] = useState("");
  const { items: officers, failed, searching } = useLookup<OfficerOption>(
    `/api/officers?limit=20&excludeSelf=true&q=${encodeURIComponent(officerQuery.trim())}`
  );
  const [toOfficerId, setToOfficerId] = useState("");
  const [transferDate, setTransferDate] = useState(todayIso);
  const [gdNumber, setGdNumber] = useState("");
  const [remarks, setRemarks] = useState("");
  const [selectedCaseIds, setSelectedCaseIds] = useState<string[]>([]);
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function toggleSelection(list: string[], id: string, setter: (next: string[]) => void) {
    if (list.includes(id)) setter(list.filter((x) => x !== id));
    else setter([...list, id]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!toOfficerId) {
      setError("Please select a receiving officer.");
      return;
    }
    if (selectedCaseIds.length + selectedPropertyIds.length === 0) {
      setError("Select at least one Case or Property to hand over.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toOfficerId,
          transferDate,
          gdNumber: gdNumber.trim() || null,
          remarks: remarks.trim() || null,
          caseIds: selectedCaseIds,
          propertyIds: selectedPropertyIds,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !payload?.success) {
        setError(payload?.message || "Failed to initiate transfer");
        setSaving(false);
        return;
      }

      window.location.replace("/transferPropertyLog?direction=sent");
    } catch {
      setError("Network error while initiating transfer");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3.5 py-3 text-sm text-red-900">
          <WarningCircle size={18} weight="fill" className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <section className="bg-white border border-[var(--gov-border)] rounded-md p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-200">
          Step 1: Select Receiving Officer &amp; Handover Date
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="recv-search" className="text-xs font-semibold text-slate-700">
              Filter Active Officers (Name / Service ID)
            </label>
            <div className="relative">
              <MagnifyingGlass size={15} className="absolute left-3 top-3 text-slate-500" aria-hidden="true" />
              <input
                id="recv-search"
                type="search"
                value={officerQuery}
                onChange={(e) => {
                  setOfficerQuery(e.target.value);
                  setToOfficerId("");
                }}
                placeholder="Search by name or officer ID"
                className="w-full min-h-[42px] rounded border border-slate-400 pl-9 pr-3 py-1.5 text-sm"
              />
            </div>
            {failed && <p role="alert" className="text-xs text-red-800">Search failed. Check your connection and edit the search to retry.</p>}
          </div>

          <div className="flex flex-col gap-1.5 md:col-span-1">
            <label htmlFor="to-officer-select" className="text-xs font-semibold text-slate-700">
              Receiving Officer <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <select
              id="to-officer-select"
              value={toOfficerId}
              onChange={(e) => setToOfficerId(e.target.value)}
              required
              className="min-h-[42px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
            >
              <option value="">
                {searching ? "Searching..." : failed ? "Search failed" : officers.length ? "Select a receiving officer" : "No matching active officers"}
              </option>
              {officers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.fullName} ({o.officerId}) — {o.policeStation.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="transfer-date" className="text-xs font-semibold text-slate-700">
              Handover Date <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <input
              id="transfer-date"
              type="date"
              value={transferDate}
              onChange={(e) => setTransferDate(e.target.value)}
              required
              className="min-h-[42px] rounded border border-slate-400 px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="transfer-gd-number" className="text-xs font-semibold text-slate-700">
              GD Number (Optional)
            </label>
            <input
              id="transfer-gd-number"
              name="gdNumber"
              type="text"
              value={gdNumber}
              onChange={(e) => setGdNumber(e.target.value)}
              maxLength={64}
              placeholder="e.g. GD-108/2026"
              className="min-h-[42px] rounded border border-slate-400 px-3 py-1.5 text-sm font-mono uppercase"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="transfer-remarks" className="text-xs font-semibold text-slate-700">
              Handover Reason / Charge Report Note
            </label>
            <input
              id="transfer-remarks"
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              maxLength={500}
              placeholder="e.g. IO transfer charge handover / Malkhana shift relief"
              className="min-h-[42px] rounded border border-slate-400 px-3 py-1.5 text-sm"
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[var(--gov-border)] rounded-md p-6">
          <h2 className="text-base font-bold text-slate-900 mb-3">
            Your Owned Cases ({ownedCases.length})
          </h2>
          {ownedCases.length === 0 ? (
            <p className="text-sm text-slate-600">No active cases currently assigned to you.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-auto pr-1">
              {ownedCases.map((c) => (
                <label
                  key={c.id}
                  className="flex items-start gap-3 rounded border border-slate-200 p-3 hover:bg-blue-50/40 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedCaseIds.includes(c.id)}
                    onChange={() => toggleSelection(selectedCaseIds, c.id, setSelectedCaseIds)}
                    className="mt-1 h-4 w-4 accent-[#1e3a8a]"
                  />
                  <div className="text-xs">
                    <p className="font-mono font-bold text-[#1e3a8a]">{c.caseNumber}</p>
                    <p className="text-slate-700">
                      {c.crimeType.replace(/_/g, " ")} • {c._count.properties} exhibit(s) • {c.status}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[var(--gov-border)] rounded-md p-6">
          <h2 className="text-base font-bold text-slate-900 mb-3">
            Properties in Your Custody ({ownedProperties.length})
          </h2>
          {ownedProperties.length === 0 ? (
            <p className="text-sm text-slate-600">No active properties currently in your custody.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-auto pr-1">
              {ownedProperties.map((p) => (
                <label
                  key={p.id}
                  className="flex items-start gap-3 rounded border border-slate-200 p-3 hover:bg-blue-50/40 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedPropertyIds.includes(p.id)}
                    onChange={() => toggleSelection(selectedPropertyIds, p.id, setSelectedPropertyIds)}
                    className="mt-1 h-4 w-4 accent-[#1e3a8a]"
                  />
                  <div className="text-xs">
                    <p className="font-mono font-bold text-[#1e3a8a]">{p.propertyTag}</p>
                    <p className="font-semibold text-slate-900">{p.natureOfProperty}</p>
                    <p className="text-slate-600">
                      {p.propertyType.replace(/_/g, " ")} • {p.status}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 border border-slate-300 rounded-md p-4">
        <p className="text-xs text-slate-700">
          Selected: <strong>{selectedCaseIds.length}</strong> case(s) and{" "}
          <strong>{selectedPropertyIds.length}</strong> individual property item(s). Custody changes
          only after the receiving officer accepts each item.
        </p>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:opacity-60 cursor-pointer"
        >
          <ArrowsLeftRight size={17} weight="bold" aria-hidden="true" />
          <span>{saving ? "Initiating Handover..." : "Send Handover Request"}</span>
        </button>
      </div>
    </form>
  );
}
