"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FloppyDisk, Info, WarningCircle } from "@phosphor-icons/react";

interface StationOption {
  id: string;
  name: string;
  district: string;
}

export function EditUserFormClient({
  initial,
  stations,
  isSelf,
}: {
  initial: {
    id: string;
    fullName: string;
    email: string;
    officerId: string;
    role: "ADMIN" | "SHO" | "OFFICER";
    policeStationId: string;
    status: "ACTIVE" | "SUSPENDED";
  };
  stations: StationOption[];
  isSelf: boolean;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initial.fullName);
  const [officerId, setOfficerId] = useState(initial.officerId);
  const [email, setEmail] = useState(initial.email);
  const [policeStationId, setPoliceStationId] = useState(initial.policeStationId);
  const [role, setRole] = useState<"ADMIN" | "SHO" | "OFFICER">(initial.role);
  const [status, setStatus] = useState<"ACTIVE" | "SUSPENDED">(initial.status);
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword.length > 0 && newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/users/${initial.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          officerId: officerId.trim().toUpperCase(),
          role,
          policeStationId,
          status,
          ...(newPassword ? { newPassword } : {}),
        }),
      });

      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !json?.success) {
        setError(json?.message ?? "Failed to update personnel record.");
        setSaving(false);
        return;
      }

      window.location.replace("/users");
    } catch {
      setError("Network error while updating personnel record.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="gov-card p-5 space-y-5 max-w-3xl">
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-900"
        >
          <WarningCircle size={18} weight="bold" className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {isSelf ? (
        <div className="flex items-start gap-2 rounded border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-950">
          <Info size={16} weight="bold" className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            You are editing your own Administrator profile. Role and account status remain locked to prevent self-lockout.
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-user-name" className="text-sm font-semibold text-slate-800">
            Full Name <span className="text-red-700">*</span>
          </label>
          <input
            id="edit-user-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            minLength={2}
            maxLength={150}
            className="min-h-[42px] rounded border border-slate-400 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-user-officer-id" className="text-sm font-semibold text-slate-800">
            Officer Service ID <span className="text-red-700">*</span>
          </label>
          <input
            id="edit-user-officer-id"
            type="text"
            value={officerId}
            onChange={(e) => setOfficerId(e.target.value.toUpperCase())}
            required
            minLength={3}
            maxLength={64}
            className="min-h-[42px] rounded border border-slate-400 px-3 py-2 text-sm font-mono uppercase"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-user-email" className="text-sm font-semibold text-slate-800">
            Official Email Address <span className="text-red-700">*</span>
          </label>
          <input
            id="edit-user-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            maxLength={255}
            className="min-h-[42px] rounded border border-slate-400 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-user-station" className="text-sm font-semibold text-slate-800">
            Assigned Police Station <span className="text-red-700">*</span>
          </label>
          <select
            id="edit-user-station"
            value={policeStationId}
            onChange={(e) => setPoliceStationId(e.target.value)}
            required
            className="min-h-[42px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.district})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-user-role" className="text-sm font-semibold text-slate-800">
            Portal Role <span className="text-red-700">*</span>
          </label>
          <select
            id="edit-user-role"
            value={role}
            onChange={(e) => setRole(e.target.value as "ADMIN" | "SHO" | "OFFICER")}
            disabled={isSelf}
            className="min-h-[42px] rounded border border-slate-400 bg-white px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-600"
          >
            <option value="OFFICER">Investigating Officer (OFFICER)</option>
            <option value="SHO">Station House Officer (SHO)</option>
            <option value="ADMIN">State Administrator (ADMIN)</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-user-status" className="text-sm font-semibold text-slate-800">
            Account Status <span className="text-red-700">*</span>
          </label>
          <select
            id="edit-user-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as "ACTIVE" | "SUSPENDED")}
            disabled={isSelf}
            className="min-h-[42px] rounded border border-slate-400 bg-white px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-600"
          >
            <option value="ACTIVE">ACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5 max-w-md">
        <label htmlFor="edit-user-password" className="text-sm font-semibold text-slate-800">
          Reset Password (Optional)
        </label>
        <input
          id="edit-user-password"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          minLength={8}
          maxLength={128}
          placeholder="Leave blank to keep existing password"
          className="min-h-[42px] rounded border border-slate-400 px-3 py-2 text-sm"
        />
        <span className="text-xs text-slate-500">
          Changing role, station, status, or password revokes active login sessions for this user.
        </span>
      </div>

      <div className="pt-2 flex items-center gap-3 border-t border-slate-200">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:opacity-60 cursor-pointer"
        >
          <FloppyDisk size={17} weight="bold" aria-hidden="true" />
          <span>{saving ? "Saving Changes..." : "Save Personnel Changes"}</span>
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
