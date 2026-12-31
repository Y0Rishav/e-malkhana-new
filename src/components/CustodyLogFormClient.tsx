"use client";

import { useRouter } from "next/navigation";
import { useLookup } from "./useLookup";
import { useState, type FormEvent } from "react";
import { ClockCounterClockwise, WarningCircle } from "@phosphor-icons/react";

interface OfficerOption {
  id: string;
  fullName: string;
  officerId: string;
}

export function CustodyLogFormClient({
  propertyId,
  defaultFromOfficerId,
  defaultFromLocation,
}: {
  propertyId: string;
  defaultFromOfficerId: string;
  defaultFromLocation: string;
}) {
  const router = useRouter();
  const [action, setAction] = useState<"MOVED" | "RECEIVED" | "RELEASED">("MOVED");
  const [purpose, setPurpose] = useState<"COURT" | "FSL" | "ANALYSIS" | "STORAGE" | "RELEASE" | "TRANSFER">("COURT");
  const [fromOfficerId, setFromOfficerId] = useState(defaultFromOfficerId);
  const [toOfficerId, setToOfficerId] = useState("");
  const [toQuery, setToQuery] = useState("");
  const { items: toSuggestions, failed } = useLookup<OfficerOption>(
    toQuery.trim().length >= 2 ? `/api/officers?limit=8&q=${encodeURIComponent(toQuery.trim())}` : null
  );
  const [fromLocation, setFromLocation] = useState(defaultFromLocation);
  const [toLocation, setToLocation] = useState("");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/custody", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          fromOfficerId,
          toOfficerId: toOfficerId.trim() || null,
          fromLocation,
          toLocation,
          purpose,
          action,
          remarks: remarks.trim() || null,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !payload?.success) {
        setError(payload?.message || "Failed to record custody movement");
        setSaving(false);
        return;
      }

      setToLocation("");
      setRemarks("");
      setSaving(false);
      router.refresh();
    } catch {
      setError("Network error while recording custody movement");
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-[var(--gov-border)] rounded-md p-6 space-y-5"
    >
      <div className="border-b border-slate-200 pb-3">
        <h2 className="text-base font-bold text-slate-900">Record New Custody Movement</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Record physical movement or handover of this seized property.
        </p>
      </div>

      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-900">
          <WarningCircle size={17} weight="fill" className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="custody-action" className="text-sm font-semibold text-slate-800">
            Custody Action <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="custody-action"
            value={action}
            onChange={(e) => setAction(e.target.value as "MOVED" | "RECEIVED" | "RELEASED")}
            className="min-h-[42px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
          >
            <option value="MOVED">MOVED (In Transit / Dispatched)</option>
            <option value="RECEIVED">RECEIVED (Logged into Target Location)</option>
            <option value="RELEASED">RELEASED (Interim Court Release / Zimmanama)</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="custody-purpose" className="text-sm font-semibold text-slate-800">
            Movement Purpose <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="custody-purpose"
            value={purpose}
            onChange={(e) =>
              setPurpose(
                e.target.value as "COURT" | "FSL" | "ANALYSIS" | "STORAGE" | "RELEASE" | "TRANSFER"
              )
            }
            className="min-h-[42px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
          >
            <option value="COURT">COURT (Judicial Production)</option>
            <option value="FSL">FSL (Forensic Science Lab)</option>
            <option value="ANALYSIS">ANALYSIS (Technical / Ballistic Examination)</option>
            <option value="STORAGE">STORAGE (Return to Malkhana Strong Room)</option>
            <option value="TRANSFER">TRANSFER (Custodian Handover)</option>
            <option value="RELEASE">RELEASE (Court Zimmanama Release)</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="from-officer-id" className="text-sm font-semibold text-slate-800">
            Handing-Over Officer Service ID <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="from-officer-id"
            type="text"
            value={fromOfficerId}
            onChange={(e) => setFromOfficerId(e.target.value.toUpperCase())}
            required
            className="min-h-[42px] rounded border border-slate-400 px-3 py-1.5 text-sm font-mono uppercase"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="to-officer-id" className="text-sm font-semibold text-slate-800">
            Receiving Officer Service ID (Optional)
          </label>
          <input
            id="to-officer-id"
            type="text"
            value={toOfficerId}
            onChange={(e) => {
              setToOfficerId(e.target.value.toUpperCase());
              setToQuery(e.target.value);
            }}
            placeholder="Search or enter officer ID"
            className="min-h-[42px] rounded border border-slate-400 px-3 py-1.5 text-sm font-mono uppercase"
          />
            {failed && <p role="alert" className="text-xs text-red-800">Search failed. Check your connection and edit the search to retry.</p>}
          {toSuggestions.length > 0 && toQuery.trim().length >= 2 ? (
            <ul className="border border-slate-300 bg-white rounded divide-y divide-slate-200 max-h-32 overflow-auto text-xs">
              {toSuggestions.map((off) => (
                <li key={off.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setToOfficerId(off.officerId);
                      setToQuery("");
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-blue-50 flex justify-between cursor-pointer"
                  >
                    <span>{off.fullName}</span>
                    <span className="font-mono text-[#1e3a8a]">{off.officerId}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="from-location" className="text-sm font-semibold text-slate-800">
            Origin Location <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="from-location"
            type="text"
            value={fromLocation}
            onChange={(e) => setFromLocation(e.target.value)}
            required
            className="min-h-[42px] rounded border border-slate-400 px-3 py-1.5 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="to-location" className="text-sm font-semibold text-slate-800">
            Destination Location <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="to-location"
            type="text"
            value={toLocation}
            onChange={(e) => setToLocation(e.target.value)}
            required
            placeholder="e.g. State FSL Hotwar Ranchi / CJM Court Ranchi"
            className="min-h-[42px] rounded border border-slate-400 px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="custody-remarks" className="text-sm font-semibold text-slate-800">
          Movement Remarks / Challan / Memo Number
        </label>
        <textarea
          id="custody-remarks"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          rows={2}
          maxLength={1000}
          placeholder="Dispatch memo no., carrier constable details, or seal intact note..."
          className="rounded border border-slate-400 px-3 py-2 text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:opacity-60 cursor-pointer"
      >
        <ClockCounterClockwise size={17} weight="bold" aria-hidden="true" />
        <span>{saving ? "Saving Custody Record..." : "Record Custody Movement"}</span>
      </button>
    </form>
  );
}
