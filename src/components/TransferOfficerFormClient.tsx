"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowsLeftRight, WarningCircle } from "@phosphor-icons/react";

interface StationOption {
  id: string;
  name: string;
  sarkariId: string;
  district: string;
}

export function TransferOfficerFormClient({
  officer,
  stations,
}: {
  officer: {
    id: string;
    fullName: string;
    officerId: string;
    currentStationId: string;
    currentStationName: string;
  };
  stations: StationOption[];
}) {
  const router = useRouter();
  const availableStations = stations.filter((s) => s.id !== officer.currentStationId);
  const [policeStationId, setPoliceStationId] = useState(availableStations[0]?.id ?? "");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const res = await fetch(`/api/users/${officer.id}/transfer`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ policeStationId, remarks }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !payload?.success) {
        setError(payload?.message || "Failed to transfer officer");
        setSaving(false);
        return;
      }

      window.location.replace("/users");
    } catch {
      setError("Network error while transferring officer");
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-2xl bg-white border border-[var(--gov-border)] rounded-md p-6 space-y-5"
    >
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3.5 py-3 text-sm text-red-900"
        >
          <WarningCircle size={18} weight="fill" className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="bg-slate-50 border border-slate-200 rounded p-4 text-sm space-y-1">
        <p className="font-bold text-slate-900">
          {officer.fullName} <span className="font-mono text-[#1e3a8a]">({officer.officerId})</span>
        </p>
        <p className="text-slate-600">
          Current Posting: <strong className="text-slate-900">{officer.currentStationName}</strong>
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="target-station" className="text-sm font-semibold text-slate-800">
          New Destination Police Station <span className="text-red-700" aria-hidden="true">*</span>
        </label>
        <select
          id="target-station"
          name="policeStationId"
          value={policeStationId}
          onChange={(e) => setPoliceStationId(e.target.value)}
          required
          className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm text-slate-900"
        >
          {availableStations.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} — {s.district} ({s.sarkariId})
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="transfer-remarks" className="text-sm font-semibold text-slate-800">
          Transfer Order / Notification Reference
        </label>
        <textarea
          id="transfer-remarks"
          name="remarks"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          rows={3}
          maxLength={300}
          placeholder="e.g. DO Order No. 1142/2026 dated 16-12-2026"
          className="rounded border border-slate-400 px-3 py-2 text-sm text-slate-900"
        />
      </div>

      <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded p-3">
        Security Note: Transferring an officer increments their session token version and requires immediate re-login at the new posting.
      </p>

      <div className="pt-2 flex items-center gap-3 border-t border-slate-200">
        <button
          type="submit"
          disabled={saving || availableStations.length === 0}
          className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:opacity-60 cursor-pointer"
        >
          <ArrowsLeftRight size={17} weight="bold" aria-hidden="true" />
          <span>{saving ? "Processing Transfer..." : "Confirm Station Transfer"}</span>
        </button>
        <button
          type="button"
          onClick={() => router.push("/users")}
          className="rounded border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
