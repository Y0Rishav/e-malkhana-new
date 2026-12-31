"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { FloppyDisk, Trash, WarningCircle } from "@phosphor-icons/react";
import { JHARKHAND_DISTRICTS } from "@/lib/constants";

interface StationInitialData {
  id: string;
  name: string;
  sarkariId: string;
  district: string;
  address: string;
  phone: string | null;
  status: "ACTIVE" | "INACTIVE";
  canDelete?: boolean;
}

export function StationFormClient({ initial }: { initial?: StationInitialData }) {
  const router = useRouter();
  const isEdit = Boolean(initial);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [name, setName] = useState(initial?.name ?? "");
  const [sarkariId, setSarkariId] = useState(initial?.sarkariId ?? "");
  const [district, setDistrict] = useState(initial?.district ?? "RANCHI");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE">(initial?.status ?? "ACTIVE");

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const endpoint = isEdit ? `/api/police-stations/${initial!.id}` : "/api/police-stations";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          sarkariId,
          district,
          address,
          phone: phone.trim() || null,
          status,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !payload?.success) {
        setError(payload?.message || "Failed to save police station");
        setSaving(false);
        return;
      }

      window.location.replace("/police-stations");
    } catch {
      setError("Network error while saving police station");
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!initial) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/police-stations/${initial.id}`, { method: "DELETE" });
      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !payload?.success) {
        dialogRef.current?.close();
        setError(payload?.message || "Unable to delete police station");
        setDeleting(false);
        return;
      }

      window.location.replace("/police-stations");
    } catch {
      dialogRef.current?.close();
      setError("Network error while deleting police station");
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[var(--gov-border)] rounded-md p-6 space-y-5"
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
            <label htmlFor="station-name" className="text-sm font-semibold text-slate-800">
              Police Station Name <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <input
              id="station-name"
              name="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={3}
              maxLength={150}
              placeholder="Police station name"
              className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm text-slate-900 uppercase"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="sarkari-id" className="text-sm font-semibold text-slate-800">
              Official Sarkari Code <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <input
              id="sarkari-id"
              name="sarkariId"
              type="text"
              value={sarkariId}
              onChange={(e) => setSarkariId(e.target.value)}
              required
              minLength={3}
              maxLength={64}
              spellCheck={false}
              placeholder="Government station code"
              className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm font-mono text-slate-900 uppercase"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="district" className="text-sm font-semibold text-slate-800">
              Jharkhand District <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <select
              id="district"
              name="district"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              required
              className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {JHARKHAND_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="phone" className="text-sm font-semibold text-slate-800">
              Station Phone Number
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={20}
              placeholder="Station phone number"
              className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm text-slate-900"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="address" className="text-sm font-semibold text-slate-800">
            Physical Station Address <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <textarea
            id="address"
            name="address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
            minLength={5}
            maxLength={500}
            rows={3}
            className="rounded border border-slate-400 px-3 py-2 text-sm text-slate-900"
          />
        </div>

        {isEdit ? (
          <fieldset className="border border-slate-200 rounded p-4">
            <legend className="text-sm font-semibold text-slate-800 px-1">Operational Status</legend>
            <div className="flex flex-wrap gap-6 mt-1">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 cursor-pointer">
                <input
                  type="radio"
                  name="status"
                  value="ACTIVE"
                  checked={status === "ACTIVE"}
                  onChange={() => setStatus("ACTIVE")}
                  className="h-4 w-4 accent-[#1e3a8a]"
                />
                <span>ACTIVE</span>
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 cursor-pointer">
                <input
                  type="radio"
                  name="status"
                  value="INACTIVE"
                  checked={status === "INACTIVE"}
                  onChange={() => setStatus("INACTIVE")}
                  className="h-4 w-4 accent-[#1e3a8a]"
                />
                <span>INACTIVE</span>
              </label>
            </div>
          </fieldset>
        ) : null}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200">
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:opacity-60 cursor-pointer"
            >
              <FloppyDisk size={17} weight="bold" aria-hidden="true" />
              <span>{saving ? "Saving..." : isEdit ? "Update Police Station" : "Register Police Station"}</span>
            </button>
            <button
              type="button"
              onClick={() => router.push("/police-stations")}
              className="rounded border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          {isEdit && initial?.canDelete ? (
            <button
              type="button"
              onClick={() => dialogRef.current?.showModal()}
              className="inline-flex items-center gap-1.5 rounded border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
            >
              <Trash size={16} weight="bold" aria-hidden="true" />
              <span>Delete Unassigned Station</span>
            </button>
          ) : null}
        </div>
      </form>

      {isEdit ? (
        <dialog
          ref={dialogRef}
          aria-labelledby="delete-station-title"
          className="m-auto max-w-md w-[calc(100%-2rem)] rounded-md border border-slate-300 bg-white p-6 shadow-xl"
        >
          <h2 id="delete-station-title" className="text-lg font-bold text-slate-900">
            Delete Police Station?
          </h2>
          <p className="mt-2 text-sm text-slate-700">
            Are you sure you want to permanently remove{" "}
            <strong className="font-semibold">{initial?.name}</strong> ({initial?.sarkariId})?
            This action cannot be undone.
          </p>
          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              autoFocus
              onClick={() => dialogRef.current?.close()}
              className="rounded border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="rounded bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
            >
              {deleting ? "Deleting..." : "Confirm Delete"}
            </button>
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
