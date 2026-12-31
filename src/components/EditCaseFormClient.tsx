"use client";

import { useRouter } from "next/navigation";
import { useLookup } from "./useLookup";
import { useState, type FormEvent } from "react";
import { FloppyDisk, MagnifyingGlass, WarningCircle } from "@phosphor-icons/react";
import { ACT_AND_LAW_OPTIONS, CRIME_TYPES, SECTION_OPTIONS } from "@/lib/constants";

interface StationOption {
  id: string;
  name: string;
  district: string;
}

interface OfficerOption {
  id: string;
  fullName: string;
  officerId: string;
}

export function EditCaseFormClient({
  initial,
  stations,
  todayIso,
}: {
  initial: {
    id: string;
    policeStationId: string;
    crimeNumber: string;
    crimeYear: number;
    crimeType: string;
    investigatingOfficerId: string;
    investigatingOfficerName: string;
    firDate: string;
    actAndLaw: string[];
    section: string[];
    status: "PENDING" | "UNDER_INVESTIGATION" | "IN_COURT" | "DISPOSED";
    disposalNarrative: string | null;
  };
  stations: StationOption[];
  todayIso: string;
}) {
  const router = useRouter();
  const [policeStationId, setPoliceStationId] = useState(initial.policeStationId);
  const [crimeNumber, setCrimeNumber] = useState(initial.crimeNumber);
  const [crimeYear, setCrimeYear] = useState(String(initial.crimeYear));
  const [crimeType, setCrimeType] = useState(initial.crimeType);
  const [firDate, setFirDate] = useState(initial.firDate);
  const [status, setStatus] = useState(initial.status);
  const [disposalNarrative, setDisposalNarrative] = useState(initial.disposalNarrative ?? "");

  const [ioQuery, setIoQuery] = useState("");
  const { items: ioSuggestions, failed } = useLookup<OfficerOption>(
    ioQuery.trim().length >= 2 ? `/api/officers?limit=10&q=${encodeURIComponent(ioQuery.trim())}` : null
  );
  const [investigatingOfficerId, setInvestigatingOfficerId] = useState(initial.investigatingOfficerId);
  const [investigatingOfficerDisplay, setInvestigatingOfficerDisplay] = useState(
    `${initial.investigatingOfficerName} (${initial.investigatingOfficerId})`
  );

  const knownActValues = new Set<string>(ACT_AND_LAW_OPTIONS.map((a) => a.value));
  const knownSectionValues = new Set<string>(SECTION_OPTIONS);

  const [selectedActs, setSelectedActs] = useState<string[]>(
    initial.actAndLaw.filter((a) => knownActValues.has(a))
  );
  const [customAct, setCustomAct] = useState(
    initial.actAndLaw.filter((a) => !knownActValues.has(a)).join(", ")
  );

  const [selectedSections, setSelectedSections] = useState<string[]>(
    initial.section.filter((s) => knownSectionValues.has(s))
  );
  const [customSection, setCustomSection] = useState(
    initial.section.filter((s) => !knownSectionValues.has(s)).join(", ")
  );

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function toggleValue(list: string[], value: string, setter: (next: string[]) => void) {
    if (list.includes(value)) setter(list.filter((v) => v !== value));
    else setter([...list, value]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const extraActs = customAct
      .split(",")
      .map((s) => s.trim().toUpperCase().replace(/\s+/g, "_"))
      .filter(Boolean);
    const acts = Array.from(new Set([...selectedActs, ...extraActs]));

    const extraSections = customSection
      .split(",")
      .map((s) => s.trim().toUpperCase().replace(/\s+/g, "_"))
      .filter(Boolean);
    const sections = Array.from(new Set([...selectedSections, ...extraSections]));

    if (acts.length === 0) {
      setError("Select at least one Act / Law.");
      return;
    }
    if (sections.length === 0) {
      setError("Select at least one Section.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/cases/${initial.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          policeStationId,
          crimeNumber,
          crimeYear: Number(crimeYear),
          crimeType,
          investigatingOfficerId,
          firDate,
          actAndLaw: acts,
          section: sections,
          status,
          disposalNarrative: disposalNarrative.trim() || null,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !payload?.success) {
        setError(payload?.message || "Failed to update case");
        setSaving(false);
        return;
      }

      window.location.replace(`/cases/${initial.id}`);
    } catch {
      setError("Network error while updating case");
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-4xl bg-white border border-[var(--gov-border)] rounded-md p-6 space-y-6"
    >
      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3.5 py-3 text-sm text-red-900">
          <WarningCircle size={18} weight="fill" className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label htmlFor="edit-case-station" className="text-sm font-semibold text-slate-800">
            Police Station <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="edit-case-station"
            value={policeStationId}
            onChange={(e) => setPoliceStationId(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.district})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-crime-number" className="text-sm font-semibold text-slate-800">
            FIR / Crime Number <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="edit-crime-number"
            type="text"
            value={crimeNumber}
            onChange={(e) => setCrimeNumber(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm font-mono uppercase"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-crime-year" className="text-sm font-semibold text-slate-800">
            FIR Year <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="edit-crime-year"
            type="text"
            inputMode="numeric"
            pattern="\d{4}"
            value={crimeYear}
            onChange={(e) => setCrimeYear(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm font-mono"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-crime-type" className="text-sm font-semibold text-slate-800">
            Crime Classification <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="edit-crime-type"
            value={crimeType}
            onChange={(e) => setCrimeType(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {CRIME_TYPES.map((ct) => (
              <option key={ct.value} value={ct.value}>
                {ct.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-fir-date" className="text-sm font-semibold text-slate-800">
            FIR Registration Date <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="edit-fir-date"
            type="date"
            max={todayIso}
            value={firDate}
            onChange={(e) => setFirDate(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label htmlFor="edit-case-status" className="text-sm font-semibold text-slate-800">
            Case Status <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="edit-case-status"
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as "PENDING" | "UNDER_INVESTIGATION" | "IN_COURT" | "DISPOSED")
            }
            required
            className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            <option value="PENDING">PENDING</option>
            <option value="UNDER_INVESTIGATION">UNDER INVESTIGATION</option>
            <option value="IN_COURT">IN COURT</option>
            <option value="DISPOSED">DISPOSED</option>
          </select>
        </div>
      </div>

      <div className="border border-slate-200 rounded p-4 space-y-3 bg-slate-50/70">
        <p className="text-sm font-semibold text-slate-900">
          Investigating Officer (IO):{" "}
          <span className="font-mono text-[#1e3a8a]">{investigatingOfficerDisplay}</span>
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-io-search" className="text-xs font-semibold text-slate-700">
              Search Active Officer
            </label>
            <div className="relative">
              <MagnifyingGlass size={15} className="absolute left-3 top-3 text-slate-500" aria-hidden="true" />
              <input
                id="edit-io-search"
                type="search"
                value={ioQuery}
                onChange={(e) => setIoQuery(e.target.value)}
                placeholder="Type 2+ chars..."
                className="w-full min-h-[40px] rounded border border-slate-400 bg-white pl-9 pr-3 py-1.5 text-sm"
              />
            </div>
            {failed && <p role="alert" className="text-xs text-red-800">Search failed. Check your connection and edit the search to retry.</p>}
            {ioSuggestions.length > 0 && ioQuery.trim().length >= 2 ? (
              <ul className="border border-slate-300 bg-white rounded divide-y divide-slate-200 max-h-40 overflow-auto text-xs">
                {ioSuggestions.map((off) => (
                  <li key={off.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setInvestigatingOfficerId(off.officerId);
                        setInvestigatingOfficerDisplay(`${off.fullName} (${off.officerId})`);
                        setIoQuery("");
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-blue-50 flex justify-between cursor-pointer"
                    >
                      <span className="font-semibold">{off.fullName}</span>
                      <span className="font-mono text-[#1e3a8a]">{off.officerId}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-io-id" className="text-xs font-semibold text-slate-700">
              Confirmed IO Service ID
            </label>
            <input
              id="edit-io-id"
              type="text"
              value={investigatingOfficerId}
              onChange={(e) => {
                setInvestigatingOfficerId(e.target.value.toUpperCase());
                setInvestigatingOfficerDisplay(e.target.value.toUpperCase());
              }}
              required
              className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm font-mono uppercase"
            />
          </div>
        </div>
      </div>

      <fieldset className="border border-slate-200 rounded p-4 space-y-3">
        <legend className="text-sm font-semibold text-slate-900 px-1">Applicable Acts &amp; Laws</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
          {ACT_AND_LAW_OPTIONS.map((act) => (
            <label key={act.value} className="flex items-start gap-2 rounded border border-slate-200 bg-slate-50/70 px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedActs.includes(act.value)}
                onChange={() => toggleValue(selectedActs, act.value, setSelectedActs)}
                className="mt-0.5 h-4 w-4 accent-[#1e3a8a]"
              />
              <span>{act.label}</span>
            </label>
          ))}
        </div>
        <div className="flex flex-col gap-1 max-w-md">
          <label htmlFor="edit-custom-act" className="text-xs font-semibold text-slate-700">
            Custom Acts (comma-separated)
          </label>
          <input
            id="edit-custom-act"
            type="text"
            value={customAct}
            onChange={(e) => setCustomAct(e.target.value)}
            className="min-h-[38px] rounded border border-slate-300 px-3 py-1.5 text-xs font-mono uppercase"
          />
        </div>
      </fieldset>

      <fieldset className="border border-slate-200 rounded p-4 space-y-3">
        <legend className="text-sm font-semibold text-slate-900 px-1">Applicable Sections</legend>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-xs">
          {SECTION_OPTIONS.map((sec) => (
            <label key={sec} className="flex items-center gap-2 rounded border border-slate-200 bg-slate-50/70 px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedSections.includes(sec)}
                onChange={() => toggleValue(selectedSections, sec, setSelectedSections)}
                className="h-4 w-4 accent-[#1e3a8a]"
              />
              <span className="font-mono">{sec}</span>
            </label>
          ))}
        </div>
        <div className="flex flex-col gap-1 max-w-md">
          <label htmlFor="edit-custom-section" className="text-xs font-semibold text-slate-700">
            Custom Sections (comma-separated)
          </label>
          <input
            id="edit-custom-section"
            type="text"
            value={customSection}
            onChange={(e) => setCustomSection(e.target.value)}
            className="min-h-[38px] rounded border border-slate-300 px-3 py-1.5 text-xs font-mono uppercase"
          />
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-disposal-narrative" className="text-sm font-semibold text-slate-800">
          Case Closure / Disposal Narrative (Optional)
        </label>
        <textarea
          id="edit-disposal-narrative"
          value={disposalNarrative}
          onChange={(e) => setDisposalNarrative(e.target.value)}
          rows={3}
          maxLength={2000}
          className="rounded border border-slate-400 px-3 py-2 text-sm"
        />
      </div>

      <div className="pt-2 flex items-center gap-3 border-t border-slate-200">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:opacity-60 cursor-pointer"
        >
          <FloppyDisk size={17} weight="bold" aria-hidden="true" />
          <span>{saving ? "Saving Changes..." : "Save Case Changes"}</span>
        </button>
        <button
          type="button"
          onClick={() => router.push(`/cases/${initial.id}`)}
          className="rounded border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
