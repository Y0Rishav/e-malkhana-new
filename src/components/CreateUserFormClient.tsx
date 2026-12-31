"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { UserPlus, WarningCircle } from "@phosphor-icons/react";

interface StationOption {
  id: string;
  name: string;
  sarkariId: string;
  district: string;
}

export function CreateUserFormClient({ stations }: { stations: StationOption[] }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [officerId, setOfficerId] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"OFFICER" | "SHO" | "ADMIN">("OFFICER");
  const [policeStationId, setPoliceStationId] = useState(stations[0]?.id ?? "");
  const [password, setPassword] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          officerId,
          username,
          email,
          role,
          policeStationId,
          password,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !payload?.success) {
        setError(payload?.message || "Failed to create officer account");
        setSaving(false);
        return;
      }

      window.location.replace("/users");
    } catch {
      setError("Network error while creating officer account");
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-3xl bg-white border border-[var(--gov-border)] rounded-md p-6 space-y-5"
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="full-name" className="text-sm font-semibold text-slate-800">
            Officer Full Name <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="full-name"
            name="fullName"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            autoComplete="name"
            placeholder="Rank and full name"
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="officer-id" className="text-sm font-semibold text-slate-800">
            Badge / Service ID <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="officer-id"
            name="officerId"
            type="text"
            value={officerId}
            onChange={(e) => setOfficerId(e.target.value)}
            required
            spellCheck={false}
            placeholder="Officer service ID"
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm font-mono uppercase text-slate-900"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="username" className="text-sm font-semibold text-slate-800">
            Login Username <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="username"
            name="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="Service username"
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm lowercase text-slate-900"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-semibold text-slate-800">
            Official Email <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="Officer email address"
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm text-slate-900"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="police-station" className="text-sm font-semibold text-slate-800">
            Posted Police Station <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="police-station"
            name="policeStationId"
            value={policeStationId}
            onChange={(e) => setPoliceStationId(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.district})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="temp-password" className="text-sm font-semibold text-slate-800">
            Initial Password <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="temp-password"
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm text-slate-900"
          />
        </div>
      </div>

      <fieldset className="border border-slate-200 rounded p-4">
        <legend className="text-sm font-semibold text-slate-800 px-1">Assigned Role</legend>
        <div className="flex flex-wrap gap-6 mt-1">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 cursor-pointer">
            <input
              type="radio"
              name="role"
              value="OFFICER"
              checked={role === "OFFICER"}
              onChange={() => setRole("OFFICER")}
              className="h-4 w-4 accent-[#1e3a8a]"
            />
            <span>OFFICER (IO / Malkhana Moharrir)</span>
          </label>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 cursor-pointer">
            <input
              type="radio"
              name="role"
              value="SHO"
              checked={role === "SHO"}
              onChange={() => setRole("SHO")}
              className="h-4 w-4 accent-[#1e3a8a]"
            />
            <span>SHO (Station House Officer)</span>
          </label>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 cursor-pointer">
            <input
              type="radio"
              name="role"
              value="ADMIN"
              checked={role === "ADMIN"}
              onChange={() => setRole("ADMIN")}
              className="h-4 w-4 accent-[#1e3a8a]"
            />
            <span>ADMIN (State Administrator)</span>
          </label>
        </div>
      </fieldset>

      <div className="pt-2 flex items-center gap-3 border-t border-slate-200">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:opacity-60 cursor-pointer"
        >
          <UserPlus size={17} weight="bold" aria-hidden="true" />
          <span>{saving ? "Creating Account..." : "Onboard Personnel"}</span>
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
