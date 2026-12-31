"use client";

import { useRouter } from "next/navigation";
import { useLookup } from "./useLookup";
import { useState, type FormEvent } from "react";
import { FolderPlus, MagnifyingGlass, WarningCircle } from "@phosphor-icons/react";
import { ACT_AND_LAW_OPTIONS, CRIME_TYPES, SECTION_OPTIONS } from "@/lib/constants";

interface OfficerOption {
  id: string;
  fullName: string;
  officerId: string;
  role: string;
  policeStation: { name: string; district: string };
}

export function CreateCaseFormClient({
  stationName,
  stationDistrict,
  defaultOfficerId,
  defaultOfficerName,
  todayIso,
}: {
  stationName: string;
  stationDistrict: string;
  defaultOfficerId: string;
  defaultOfficerName: string;
  todayIso: string;
}) {
  const router = useRouter();
  const [crimeNumber, setCrimeNumber] = useState("");
  const [crimeYear, setCrimeYear] = useState(String(new Date().getFullYear()));
  const [crimeType, setCrimeType] = useState("THEFT");
  const [firDate, setFirDate] = useState(todayIso);

  const [ioQuery, setIoQuery] = useState("");
  const { items: ioSuggestions, failed } = useLookup<OfficerOption>(
    ioQuery.trim().length >= 2 ? `/api/officers?limit=10&q=${encodeURIComponent(ioQuery.trim())}` : null
  );
  const [investigatingOfficerId, setInvestigatingOfficerId] = useState(defaultOfficerId);
  const [investigatingOfficerDisplay, setInvestigatingOfficerDisplay] = useState(
    `${defaultOfficerName} (${defaultOfficerId})`
  );

  const [selectedActs, setSelectedActs] = useState<string[]>(["BNS_2023"]);
  const [selectedSections, setSelectedSections] = useState<string[]>(["BNS_303"]);
  const [customAct, setCustomAct] = useState("");
  const [customSection, setCustomSection] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function toggleValue(list: string[], value: string, setter: (next: string[]) => void) {
    if (list.includes(value)) {
      setter(list.filter((v) => v !== value));
    } else {
      setter([...list, value]);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const acts = [...selectedActs];
    if (customAct.trim()) acts.push(customAct.trim().toUpperCase().replace(/\s+/g, "_"));

    const sections = [...selectedSections];
    if (customSection.trim()) sections.push(customSection.trim().toUpperCase().replace(/\s+/g, "_"));

    if (acts.length === 0) {
      setError("Please select at least one Act / Law.");
      return;
    }
    if (sections.length === 0) {
      setError("Please select at least one Section.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          crimeNumber,
          crimeYear: Number(crimeYear),
          crimeType,
          investigatingOfficerId,
          firDate,
          actAndLaw: acts,
          section: sections,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        data?: { id: string };
      } | null;

      if (!res.ok || !payload?.success || !payload.data) {
        setError(payload?.message || "Failed to register case");
        setSaving(false);
        return;
      }

      window.location.replace(`/cases/${payload.data.id}`);
    } catch {
      setError("Network error while registering case");
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-4xl bg-white border border-[var(--gov-border)] rounded-md p-6 space-y-6"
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

      <div className="bg-slate-50 border border-slate-200 rounded p-4 text-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
          Locked Police Station Jurisdiction
        </p>
        <p className="mt-1 font-bold text-slate-900">
          {stationName} ({stationDistrict} District)
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="crime-number" className="text-sm font-semibold text-slate-800">
            FIR / Crime Number <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="crime-number"
            name="crimeNumber"
            type="text"
            value={crimeNumber}
            onChange={(e) => setCrimeNumber(e.target.value)}
            required
            placeholder="e.g. FIR-204"
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm font-mono uppercase text-slate-900"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="crime-year" className="text-sm font-semibold text-slate-800">
            FIR Year <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="crime-year"
            name="crimeYear"
            type="text"
            inputMode="numeric"
            pattern="\d{4}"
            value={crimeYear}
            onChange={(e) => setCrimeYear(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm font-mono text-slate-900"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="crime-type" className="text-sm font-semibold text-slate-800">
            Crime Classification <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="crime-type"
            name="crimeType"
            value={crimeType}
            onChange={(e) => setCrimeType(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {CRIME_TYPES.map((ct) => (
              <option key={ct.value} value={ct.value}>
                {ct.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="fir-date" className="text-sm font-semibold text-slate-800">
            FIR Registration Date <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="fir-date"
            name="firDate"
            type="date"
            value={firDate}
            max={todayIso}
            onChange={(e) => setFirDate(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm text-slate-900"
          />
        </div>
      </div>

      {/* Investigating Officer Verified Typeahead */}
      <div className="border border-slate-200 rounded p-4 space-y-3 bg-slate-50/70">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Investigating Officer (IO) <span className="text-red-700" aria-hidden="true">*</span>
            </p>
            <p className="text-xs text-slate-600">
              Selected: <strong className="font-mono text-[#1e3a8a]">{investigatingOfficerDisplay}</strong>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="io-search" className="text-xs font-semibold text-slate-700">
              Search Active Officer (Name or Service ID)
            </label>
            <div className="relative">
              <MagnifyingGlass
                size={16}
                className="absolute left-3 top-3 text-slate-500"
                aria-hidden="true"
              />
              <input
                id="io-search"
                type="search"
                value={ioQuery}
                onChange={(e) => setIoQuery(e.target.value)}
                placeholder="Type 2+ chars to search..."
                className="w-full min-h-[40px] rounded border border-slate-400 bg-white pl-9 pr-3 py-1.5 text-sm"
              />
            </div>
            {failed && <p role="alert" className="text-xs text-red-800">Search failed. Check your connection and edit the search to retry.</p>}
            {ioSuggestions.length > 0 && ioQuery.trim().length >= 2 ? (
              <ul className="border border-slate-300 bg-white rounded divide-y divide-slate-200 max-h-44 overflow-auto text-xs">
                {ioSuggestions.map((off) => (
                  <li key={off.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setInvestigatingOfficerId(off.officerId);
                        setInvestigatingOfficerDisplay(`${off.fullName} (${off.officerId})`);
                        setIoQuery("");
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="font-semibold text-slate-900">{off.fullName}</span>
                      <span className="font-mono text-[#1e3a8a]">{off.officerId}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="io-id-input" className="text-xs font-semibold text-slate-700">
              Confirmed IO Service ID
            </label>
            <input
              id="io-id-input"
              name="investigatingOfficerId"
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

      {/* Acts & Laws */}
      <fieldset className="border border-slate-200 rounded p-4 space-y-3">
        <legend className="text-sm font-semibold text-slate-900 px-1">
          Applicable Acts &amp; Laws <span className="text-red-700" aria-hidden="true">*</span>
        </legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
          {ACT_AND_LAW_OPTIONS.map((act) => (
            <label
              key={act.value}
              className="flex items-start gap-2 rounded border border-slate-200 bg-slate-50/70 px-2.5 py-2 cursor-pointer hover:bg-blue-50/40"
            >
              <input
                type="checkbox"
                checked={selectedActs.includes(act.value)}
                onChange={() => toggleValue(selectedActs, act.value, setSelectedActs)}
                className="mt-0.5 h-4 w-4 accent-[#1e3a8a]"
              />
              <span className="text-slate-800 font-medium">{act.label}</span>
            </label>
          ))}
        </div>
        <div className="flex flex-col gap-1 max-w-sm">
          <label htmlFor="custom-act" className="text-xs font-semibold text-slate-700">
            Additional / Custom Act (Optional)
          </label>
          <input
            id="custom-act"
            type="text"
            value={customAct}
            onChange={(e) => setCustomAct(e.target.value)}
            placeholder="e.g. EXPLOSIVES_ACT"
            className="min-h-[38px] rounded border border-slate-300 px-3 py-1.5 text-xs font-mono uppercase"
          />
        </div>
      </fieldset>

      {/* Sections */}
      <fieldset className="border border-slate-200 rounded p-4 space-y-3">
        <legend className="text-sm font-semibold text-slate-900 px-1">
          Applicable Legal Sections <span className="text-red-700" aria-hidden="true">*</span>
        </legend>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-xs">
          {SECTION_OPTIONS.map((sec) => (
            <label
              key={sec}
              className="flex items-center gap-2 rounded border border-slate-200 bg-slate-50/70 px-2.5 py-2 cursor-pointer hover:bg-blue-50/40"
            >
              <input
                type="checkbox"
                checked={selectedSections.includes(sec)}
                onChange={() => toggleValue(selectedSections, sec, setSelectedSections)}
                className="h-4 w-4 accent-[#1e3a8a]"
              />
              <span className="font-mono text-slate-900">{sec}</span>
            </label>
          ))}
        </div>
        <div className="flex flex-col gap-1 max-w-sm">
          <label htmlFor="custom-section" className="text-xs font-semibold text-slate-700">
            Additional Section (Optional)
          </label>
          <input
            id="custom-section"
            type="text"
            value={customSection}
            onChange={(e) => setCustomSection(e.target.value)}
            placeholder="e.g. SEC_411 or BNS_317"
            className="min-h-[38px] rounded border border-slate-300 px-3 py-1.5 text-xs font-mono uppercase"
          />
        </div>
      </fieldset>

      <div className="pt-2 flex items-center gap-3 border-t border-slate-200">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:opacity-60 cursor-pointer"
        >
          <FolderPlus size={18} weight="bold" aria-hidden="true" />
          <span>{saving ? "Registering Case..." : "Register FIR / Case"}</span>
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
