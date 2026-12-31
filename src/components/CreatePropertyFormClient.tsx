"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Package, WarningCircle } from "@phosphor-icons/react";
import { PROPERTY_CATEGORY_OPTIONS, PROPERTY_UNIT_OPTIONS } from "@/lib/constants";
import { EvidenceUploaderClient, type UploadedEvidenceFile } from "./EvidenceUploaderClient";

export function CreatePropertyFormClient({
  caseContext,
  todayIso,
}: {
  caseContext?: { id: string; caseNumber: string; stationName: string };
  todayIso: string;
}) {
  const router = useRouter();
  const isCaseLinked = Boolean(caseContext);

  const [propertyType, setPropertyType] = useState<"CASE_RELATED" | "KURKI" | "UNCLAIMED">(
    isCaseLinked ? "CASE_RELATED" : "UNCLAIMED"
  );
  const [gdNumber, setGdNumber] = useState("");
  const [gdDate, setGdDate] = useState("");
  const [seizureDate, setSeizureDate] = useState(todayIso);
  const [categorySelect, setCategorySelect] = useState<string>(PROPERTY_CATEGORY_OPTIONS[0]);
  const [customCategory, setCustomCategory] = useState("");
  const [belongingTo, setBelongingTo] = useState<"ACCUSED" | "COMPLAINANT" | "UNKNOWN">(
    isCaseLinked ? "ACCUSED" : "UNKNOWN"
  );
  const [natureOfProperty, setNatureOfProperty] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [units, setUnits] = useState<string>(PROPERTY_UNIT_OPTIONS[0]);
  const [storageLocation, setStorageLocation] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [description, setDescription] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<UploadedEvidenceFile[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const isUnclaimed = propertyType === "UNCLAIMED";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || uploading) return;
    setError(null);

    if (uploadedFiles.length === 0) {
      setError("Please upload at least one evidence photograph before submitting.");
      return;
    }

    const finalCategory =
      categorySelect === "Other" ? customCategory.trim() || "Other" : categorySelect;

    setSaving(true);
    try {
      const res = await fetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId: caseContext?.id ?? null,
          propertyType,
          gdNumber: isUnclaimed ? gdNumber.trim() || null : null,
          gdDate: isUnclaimed && gdDate ? gdDate : null,
          seizureDate,
          category: finalCategory,
          belongingTo,
          natureOfProperty,
          quantity: Number(quantity),
          units,
          storageLocation,
          serialNumber: serialNumber.trim() || null,
          description,
          mediaFileIds: uploadedFiles.map((f) => f.id),
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        data?: { id: string };
      } | null;

      if (!res.ok || !payload?.success || !payload.data) {
        setError(payload?.message || "Failed to register property");
        setSaving(false);
        return;
      }

      const targetUrl = caseContext
        ? `/cases/${caseContext.id}/properties/${payload.data.id}`
        : `/properties/${payload.data.id}`;
      window.location.replace(targetUrl);
    } catch {
      setError("Network error while registering property");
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

      {caseContext ? (
        <div className="bg-blue-50 border border-blue-200 rounded p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1e3a8a]">
            Linking Exhibit to Registered Case
          </p>
          <p className="mt-1 font-bold text-slate-900 font-mono">
            {caseContext.caseNumber} — {caseContext.stationName}
          </p>
        </div>
      ) : null}

      <fieldset className="border border-slate-200 rounded p-4">
        <legend className="text-sm font-semibold text-slate-900 px-1">
          Property Classification <span className="text-red-700" aria-hidden="true">*</span>
        </legend>
        <div className="flex flex-wrap gap-6 mt-1">
          {isCaseLinked ? (
            <>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 cursor-pointer">
                <input
                  type="radio"
                  name="propertyType"
                  value="CASE_RELATED"
                  checked={propertyType === "CASE_RELATED"}
                  onChange={() => setPropertyType("CASE_RELATED")}
                  className="h-4 w-4 accent-[#1e3a8a]"
                />
                <span>Case-Related Seized Property</span>
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 cursor-pointer">
                <input
                  type="radio"
                  name="propertyType"
                  value="KURKI"
                  checked={propertyType === "KURKI"}
                  onChange={() => setPropertyType("KURKI")}
                  className="h-4 w-4 accent-[#1e3a8a]"
                />
                <span>Kurki (Court Attachment)</span>
              </label>
            </>
          ) : (
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 cursor-pointer">
              <input
                type="radio"
                name="propertyType"
                value="UNCLAIMED"
                checked={propertyType === "UNCLAIMED"}
                onChange={() => setPropertyType("UNCLAIMED")}
                className="h-4 w-4 accent-[#1e3a8a]"
              />
              <span>Unclaimed / General Diary (GD) Standalone Property</span>
            </label>
          )}
        </div>
      </fieldset>

      {isUnclaimed ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 bg-amber-50/60 border border-amber-200 rounded p-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="gd-number" className="text-sm font-semibold text-slate-800">
              General Diary (GD) Number
            </label>
            <input
              id="gd-number"
              name="gdNumber"
              type="text"
              value={gdNumber}
              onChange={(e) => setGdNumber(e.target.value)}
              placeholder="e.g. GD-412/2026"
              className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm font-mono uppercase"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="gd-date" className="text-sm font-semibold text-slate-800">
              GD Entry Date
            </label>
            <input
              id="gd-date"
              name="gdDate"
              type="date"
              max={todayIso}
              value={gdDate}
              onChange={(e) => setGdDate(e.target.value)}
              className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="seizure-date" className="text-sm font-semibold text-slate-800">
            Seizure / Recovery Date <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="seizure-date"
            name="seizureDate"
            type="date"
            max={todayIso}
            value={seizureDate}
            onChange={(e) => setSeizureDate(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="category" className="text-sm font-semibold text-slate-800">
            Property Category <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="category"
            name="category"
            value={categorySelect}
            onChange={(e) => setCategorySelect(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {PROPERTY_CATEGORY_OPTIONS.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {categorySelect === "Other" ? (
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label htmlFor="custom-category" className="text-sm font-semibold text-slate-800">
              Specify Custom Category <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <input
              id="custom-category"
              type="text"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              required
              placeholder="Enter property category"
              className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
            />
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label htmlFor="nature" className="text-sm font-semibold text-slate-800">
            Nature / Item Title <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="nature"
            name="natureOfProperty"
            type="text"
            value={natureOfProperty}
            onChange={(e) => setNatureOfProperty(e.target.value)}
            required
            maxLength={150}
            placeholder="e.g. Samsung Galaxy S24 Ultra Smartphone (Black) / Sealed Cannabis Parcel"
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="quantity" className="text-sm font-semibold text-slate-800">
            Quantity / Weight <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="quantity"
            name="quantity"
            type="number"
            step="0.001"
            min="0"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm font-mono"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="units" className="text-sm font-semibold text-slate-800">
            Measurement Units <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="units"
            name="units"
            value={units}
            onChange={(e) => setUnits(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {PROPERTY_UNIT_OPTIONS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="storage-location" className="text-sm font-semibold text-slate-800">
            Malkhana Storage Location <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="storage-location"
            name="storageLocation"
            type="text"
            value={storageLocation}
            onChange={(e) => setStorageLocation(e.target.value)}
            required
            placeholder="e.g. Strong Room Vault-B, Rack 04, Shelf 1"
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="serial-number" className="text-sm font-semibold text-slate-800">
            Serial / IMEI / Chassis / Seal Mark (Optional)
          </label>
          <input
            id="serial-number"
            name="serialNumber"
            type="text"
            value={serialNumber}
            onChange={(e) => setSerialNumber(e.target.value)}
            maxLength={120}
            placeholder="e.g. IMEI-359012345678901"
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm font-mono uppercase"
          />
        </div>
      </div>

      <fieldset className="border border-slate-200 rounded p-4">
        <legend className="text-sm font-semibold text-slate-900 px-1">Belonging To</legend>
        <div className="flex flex-wrap gap-6 mt-1">
          {(["ACCUSED", "COMPLAINANT", "UNKNOWN"] as const).map((opt) => (
            <label key={opt} className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 cursor-pointer">
              <input
                type="radio"
                name="belongingTo"
                value={opt}
                checked={belongingTo === opt}
                onChange={() => setBelongingTo(opt)}
                className="h-4 w-4 accent-[#1e3a8a]"
              />
              <span>{opt}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="description" className="text-sm font-semibold text-slate-800">
          Detailed Physical &amp; Sealing Description <span className="text-red-700" aria-hidden="true">*</span>
        </label>
        <textarea
          id="description"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          minLength={5}
          maxLength={2000}
          rows={3}
          placeholder="Color, distinguishing marks, parcel seal impression, panchnama witness note..."
          className="rounded border border-slate-400 px-3 py-2 text-sm"
        />
      </div>

      <div className="border-t border-slate-200 pt-5">
        <EvidenceUploaderClient
          id="property-evidence-photos"
          label="Evidence Photographs (JPEG / PNG / WebP)"
          entityType="PROPERTY_IMAGE"
          disabled={saving}
          uploading={uploading}
          setUploading={setUploading}
          accept="image/jpeg,image/png,image/webp"
          multiple
          maxFiles={5}
          required
          helperText="Minimum 1 photo required (max 5 files, 10 MB each). Supported formats: JPEG, PNG, WebP."
          files={uploadedFiles}
          onChange={setUploadedFiles}
        />
      </div>

      <div className="pt-2 flex items-center gap-3 border-t border-slate-200">
        <button
          type="submit"
          disabled={saving || uploading}
          className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:opacity-60 cursor-pointer"
        >
          <Package size={18} weight="bold" aria-hidden="true" />
          <span>{uploading ? "Uploading evidence..." : saving ? "Generating Property Tag & QR..." : "Register Property & Generate Tag"}</span>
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
