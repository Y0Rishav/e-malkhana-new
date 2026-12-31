"use client";

import { useRouter } from "next/navigation";
import { useLookup } from "./useLookup";
import { useState, type FormEvent } from "react";
import { FloppyDisk, MagnifyingGlass, WarningCircle } from "@phosphor-icons/react";
import { PROPERTY_CATEGORY_OPTIONS, PROPERTY_UNIT_OPTIONS } from "@/lib/constants";
import { EvidenceUploaderClient, type UploadedEvidenceFile } from "./EvidenceUploaderClient";

interface StationOption {
  id: string;
  name: string;
  district: string;
}

interface OfficerOption {
  id: string;
  fullName: string;
  officerId: string;
  policeStation: { name: string };
}

export function EditPropertyFormClient({
  initial,
  stations,
  todayIso,
  backHref,
}: {
  initial: {
    id: string;
    propertyTag: string;
    policeStationId: string;
    propertyType: "CASE_RELATED" | "KURKI" | "UNCLAIMED";
    gdNumber: string | null;
    gdDate: string | null;
    seizureDate: string;
    category: string;
    belongingTo: "ACCUSED" | "COMPLAINANT" | "UNKNOWN";
    natureOfProperty: string;
    quantity: string;
    units: string;
    storageLocation: string;
    serialNumber: string | null;
    description: string;
    status: "SEIZED" | "IN_TRANSIT" | "IN_LAB" | "IN_COURT" | "DISPOSED" | "RELEASED";
    currentOfficerId: string;
    currentOfficerLabel: string;
    disposal?: {
      disposalType: "RETURNED" | "DESTROYED" | "AUCTIONED" | "COURT_CUSTODY" | "JIMMENAMA";
      courtOrderReference: string;
      disposalDate: string;
      disposalAuthority: string;
      remarks: string | null;
      receiverName: string | null;
      receiverMobile: string | null;
      receiverAadhaar: string | null;
      receiverAddress: string | null;
    } | null;
  };
  stations: StationOption[];
  todayIso: string;
  backHref: string;
}) {
  const router = useRouter();
  const [policeStationId, setPoliceStationId] = useState(initial.policeStationId);
  const [propertyType, setPropertyType] = useState(initial.propertyType);
  const [gdNumber, setGdNumber] = useState(initial.gdNumber ?? "");
  const [gdDate, setGdDate] = useState(initial.gdDate ?? "");
  const [seizureDate, setSeizureDate] = useState(initial.seizureDate);

  const isKnownCat = (PROPERTY_CATEGORY_OPTIONS as readonly string[]).includes(initial.category);
  const [categorySelect, setCategorySelect] = useState(isKnownCat ? initial.category : "Other");
  const [customCategory, setCustomCategory] = useState(isKnownCat ? "" : initial.category);

  const [belongingTo, setBelongingTo] = useState(initial.belongingTo);
  const [natureOfProperty, setNatureOfProperty] = useState(initial.natureOfProperty);
  const [quantity, setQuantity] = useState(initial.quantity);
  const [units, setUnits] = useState(initial.units);
  const [storageLocation, setStorageLocation] = useState(initial.storageLocation);
  const [serialNumber, setSerialNumber] = useState(initial.serialNumber ?? "");
  const [description, setDescription] = useState(initial.description);
  const [status, setStatus] = useState(initial.status);

  const [officerQuery, setOfficerQuery] = useState("");
  const { items: officers, failed } = useLookup<OfficerOption>(
    officerQuery.trim().length >= 2 ? `/api/officers?limit=15&q=${encodeURIComponent(officerQuery.trim())}` : null
  );
  const [currentOfficerId, setCurrentOfficerId] = useState(initial.currentOfficerId);

  const [extraFiles, setExtraFiles] = useState<UploadedEvidenceFile[]>([]);

  // Disposal edit fields (only when disposal record exists)
  const [disposalType, setDisposalType] = useState(initial.disposal?.disposalType ?? "RETURNED");
  const [courtOrderReference, setCourtOrderReference] = useState(
    initial.disposal?.courtOrderReference ?? ""
  );
  const [disposalDate, setDisposalDate] = useState(initial.disposal?.disposalDate ?? todayIso);
  const [disposalAuthority, setDisposalAuthority] = useState(
    initial.disposal?.disposalAuthority ?? ""
  );
  const [disposalRemarks, setDisposalRemarks] = useState(initial.disposal?.remarks ?? "");
  const [receiverName, setReceiverName] = useState(initial.disposal?.receiverName ?? "");
  const [receiverMobile, setReceiverMobile] = useState(initial.disposal?.receiverMobile ?? "");
  const [receiverAadhaar, setReceiverAadhaar] = useState(initial.disposal?.receiverAadhaar ?? "");
  const [receiverAddress, setReceiverAddress] = useState(initial.disposal?.receiverAddress ?? "");

  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || uploading) return;
    setError(null);
    setSaving(true);

    const finalCategory =
      categorySelect === "Other" ? customCategory.trim() || "Other" : categorySelect;

    try {
      const res = await fetch(`/api/properties/${initial.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          policeStationId,
          propertyType,
          gdNumber: propertyType === "UNCLAIMED" ? gdNumber.trim() || null : null,
          gdDate: propertyType === "UNCLAIMED" && gdDate ? gdDate : null,
          seizureDate,
          category: finalCategory,
          belongingTo,
          natureOfProperty,
          quantity: Number(quantity),
          units,
          storageLocation,
          serialNumber: serialNumber.trim() || null,
          description,
          status,
          currentOfficerId,
          additionalMediaFileIds: extraFiles.map((f) => f.id),
          ...(initial.disposal
            ? {
                disposalEdit: {
                  disposalType,
                  courtOrderReference,
                  disposalDate,
                  disposalAuthority,
                  remarks: disposalRemarks.trim() || null,
                  receiverName: disposalType === "JIMMENAMA" ? receiverName.trim() : null,
                  receiverMobile: disposalType === "JIMMENAMA" ? receiverMobile.trim() : null,
                  receiverAadhaar: disposalType === "JIMMENAMA" ? receiverAadhaar.trim() : null,
                  receiverAddress: disposalType === "JIMMENAMA" ? receiverAddress.trim() : null,
                },
              }
            : {}),
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !payload?.success) {
        setError(payload?.message || "Failed to update property");
        setSaving(false);
        return;
      }

      window.location.replace(backHref);
    } catch {
      setError("Network error while updating property");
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
        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-prop-station" className="text-sm font-semibold text-slate-800">
            Police Station <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="edit-prop-station"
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
          <label htmlFor="edit-prop-status" className="text-sm font-semibold text-slate-800">
            Custody Status <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="edit-prop-status"
            disabled={initial.status === "DISPOSED"}
            value={status}
            onChange={(e) =>
              setStatus(
                e.target.value as "SEIZED" | "IN_TRANSIT" | "IN_LAB" | "IN_COURT" | "DISPOSED" | "RELEASED"
              )
            }
            required
            className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            <option value="SEIZED">SEIZED</option>
            <option value="IN_TRANSIT">IN TRANSIT</option>
            <option value="IN_LAB">IN LAB</option>
            <option value="IN_COURT">IN COURT</option>
            {initial.status === "DISPOSED" && <option value="DISPOSED">DISPOSED</option>}
            <option value="RELEASED">RELEASED</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-prop-type" className="text-sm font-semibold text-slate-800">
            Property Type <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="edit-prop-type"
            value={propertyType}
            onChange={(e) =>
              setPropertyType(e.target.value as "CASE_RELATED" | "KURKI" | "UNCLAIMED")
            }
            required
            className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            <option value="CASE_RELATED">CASE RELATED</option>
            <option value="KURKI">KURKI</option>
            <option value="UNCLAIMED">UNCLAIMED</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-seizure-date" className="text-sm font-semibold text-slate-800">
            Seizure Date <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="edit-seizure-date"
            type="date"
            max={todayIso}
            value={seizureDate}
            onChange={(e) => setSeizureDate(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
          />
        </div>

        {propertyType === "UNCLAIMED" ? (
          <>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-gd-number" className="text-sm font-semibold text-slate-800">
                GD Number
              </label>
              <input
                id="edit-gd-number"
                type="text"
                value={gdNumber}
                onChange={(e) => setGdNumber(e.target.value)}
                className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm font-mono uppercase"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-gd-date" className="text-sm font-semibold text-slate-800">
                GD Date
              </label>
              <input
                id="edit-gd-date"
                type="date"
                max={todayIso}
                value={gdDate}
                onChange={(e) => setGdDate(e.target.value)}
                className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
              />
            </div>
          </>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-prop-cat" className="text-sm font-semibold text-slate-800">
            Category <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="edit-prop-cat"
            value={categorySelect}
            onChange={(e) => setCategorySelect(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            {PROPERTY_CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-belonging-to" className="text-sm font-semibold text-slate-800">
            Belonging To
          </label>
          <select
            id="edit-belonging-to"
            value={belongingTo}
            onChange={(e) => setBelongingTo(e.target.value as "ACCUSED" | "COMPLAINANT" | "UNKNOWN")}
            className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
          >
            <option value="ACCUSED">ACCUSED</option>
            <option value="COMPLAINANT">COMPLAINANT</option>
            <option value="UNKNOWN">UNKNOWN</option>
          </select>
        </div>

        {categorySelect === "Other" ? (
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label htmlFor="edit-custom-cat" className="text-sm font-semibold text-slate-800">
              Custom Category
            </label>
            <input
              id="edit-custom-cat"
              type="text"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              required
              className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
            />
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label htmlFor="edit-nature" className="text-sm font-semibold text-slate-800">
            Nature of Property <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="edit-nature"
            type="text"
            value={natureOfProperty}
            onChange={(e) => setNatureOfProperty(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-quantity" className="text-sm font-semibold text-slate-800">
            Quantity / Weight <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="edit-quantity"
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
          <label htmlFor="edit-units" className="text-sm font-semibold text-slate-800">
            Units <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select
            id="edit-units"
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
          <label htmlFor="edit-storage-loc" className="text-sm font-semibold text-slate-800">
            Storage Location <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="edit-storage-loc"
            type="text"
            value={storageLocation}
            onChange={(e) => setStorageLocation(e.target.value)}
            required
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="edit-serial" className="text-sm font-semibold text-slate-800">
            Serial / Seal Mark
          </label>
          <input
            id="edit-serial"
            type="text"
            value={serialNumber}
            onChange={(e) => setSerialNumber(e.target.value)}
            className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm font-mono uppercase"
          />
        </div>
      </div>

      {/* Custodian Selector */}
      <div className="border border-slate-200 rounded p-4 space-y-3 bg-slate-50/70">
        <p className="text-sm font-semibold text-slate-900">
          Current Custodian Officer
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-custodian-search" className="text-xs font-semibold text-slate-700">
              Search Active Officer to Reassign
            </label>
            <div className="relative">
              <MagnifyingGlass size={15} className="absolute left-3 top-3 text-slate-500" aria-hidden="true" />
              <input
                id="edit-custodian-search"
                type="search"
                value={officerQuery}
                onChange={(e) => {
                  setOfficerQuery(e.target.value);
                  setCurrentOfficerId(initial.currentOfficerId);
                }}
                placeholder="Type 2+ chars..."
                className="w-full min-h-[40px] rounded border border-slate-400 bg-white pl-9 pr-3 py-1.5 text-sm"
              />
            </div>
            {failed && <p role="alert" className="text-xs text-red-800">Search failed. Check your connection and edit the search to retry.</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="edit-custodian-select" className="text-xs font-semibold text-slate-700">
              Selected Custodian
            </label>
            <select
              id="edit-custodian-select"
              value={currentOfficerId}
              onChange={(e) => setCurrentOfficerId(e.target.value)}
              className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
            >
              {officers.length === 0 ? (
                <option value={initial.currentOfficerId}>{initial.currentOfficerLabel}</option>
              ) : (
                <>
                  {!officers.some((o) => o.id === initial.currentOfficerId) ? (
                    <option value={initial.currentOfficerId}>{initial.currentOfficerLabel}</option>
                  ) : null}
                  {officers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.fullName} ({o.officerId}) — {o.policeStation.name}
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="edit-prop-desc" className="text-sm font-semibold text-slate-800">
          Physical Description <span className="text-red-700" aria-hidden="true">*</span>
        </label>
        <textarea
          id="edit-prop-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          minLength={5}
          rows={3}
          className="rounded border border-slate-400 px-3 py-2 text-sm"
        />
      </div>

      <div className="border-t border-slate-200 pt-4">
        <EvidenceUploaderClient
          id="edit-prop-extra-photos"
          label="Attach Additional Evidence Photos (Optional)"
          entityType="PROPERTY_IMAGE"
          disabled={saving}
          uploading={uploading}
          setUploading={setUploading}
          accept="image/jpeg,image/png,image/webp"
          multiple
          maxFiles={5}
          helperText="Add supplementary photographs to this property without removing existing evidence."
          files={extraFiles}
          onChange={setExtraFiles}
        />
      </div>

      {initial.disposal ? (
        <fieldset className="border border-red-300 bg-red-50/40 rounded-md p-4 space-y-4">
          <legend className="text-sm font-bold text-red-950 px-1">
            Edit Disposal Record Details
          </legend>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-disp-type" className="text-xs font-semibold text-slate-800">
                Disposal Mode
              </label>
              <select
                id="edit-disp-type"
                value={disposalType}
                onChange={(e) =>
                  setDisposalType(
                    e.target.value as "RETURNED" | "DESTROYED" | "AUCTIONED" | "COURT_CUSTODY" | "JIMMENAMA"
                  )
                }
                className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
              >
                <option value="RETURNED">RETURNED</option>
                <option value="JIMMENAMA">JIMMENAMA</option>
                <option value="DESTROYED">DESTROYED</option>
                <option value="AUCTIONED">AUCTIONED</option>
                <option value="COURT_CUSTODY">COURT CUSTODY</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-disp-date" className="text-xs font-semibold text-slate-800">
                Disposal Date
              </label>
              <input
                id="edit-disp-date"
                type="date"
                value={disposalDate}
                onChange={(e) => setDisposalDate(e.target.value)}
                className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-disp-ref" className="text-xs font-semibold text-slate-800">
                Court Order Reference / GD Number
              </label>
              <input
                id="edit-disp-ref"
                type="text"
                value={courtOrderReference}
                onChange={(e) => setCourtOrderReference(e.target.value)}
                className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm font-mono"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-disp-auth" className="text-xs font-semibold text-slate-800">
                Ordering Magistrate / Authority
              </label>
              <input
                id="edit-disp-auth"
                type="text"
                value={disposalAuthority}
                onChange={(e) => setDisposalAuthority(e.target.value)}
                className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
              />
            </div>

            {disposalType === "JIMMENAMA" ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-recv-name" className="text-xs font-semibold text-slate-800">
                    Receiver Name
                  </label>
                  <input
                    id="edit-recv-name"
                    type="text"
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    required
                    className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-recv-mobile" className="text-xs font-semibold text-slate-800">
                    Receiver Mobile
                  </label>
                  <input
                    id="edit-recv-mobile"
                    type="tel"
                    value={receiverMobile}
                    onChange={(e) => setReceiverMobile(e.target.value)}
                    required
                    className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm font-mono"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-recv-aadhaar" className="text-xs font-semibold text-slate-800">
                    Receiver Aadhaar
                  </label>
                  <input
                    id="edit-recv-aadhaar"
                    type="text"
                    value={receiverAadhaar}
                    onChange={(e) => setReceiverAadhaar(e.target.value)}
                    required
                    className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm font-mono"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-recv-address" className="text-xs font-semibold text-slate-800">
                    Receiver Address
                  </label>
                  <input
                    id="edit-recv-address"
                    type="text"
                    value={receiverAddress}
                    onChange={(e) => setReceiverAddress(e.target.value)}
                    required
                    className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </>
            ) : null}

            <div className="flex flex-col gap-1.5 md:col-span-2">
              <label htmlFor="edit-disp-remarks" className="text-xs font-semibold text-slate-800">
                Disposal Remarks
              </label>
              <input
                id="edit-disp-remarks"
                type="text"
                value={disposalRemarks}
                onChange={(e) => setDisposalRemarks(e.target.value)}
                className="min-h-[40px] rounded border border-slate-400 bg-white px-3 py-1.5 text-sm"
              />
            </div>
          </div>
        </fieldset>
      ) : null}

      <div className="pt-2 flex items-center gap-3 border-t border-slate-200">
        <button
          type="submit"
          disabled={saving || uploading}
          className="inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] disabled:opacity-60 cursor-pointer"
        >
          <FloppyDisk size={17} weight="bold" aria-hidden="true" />
          <span>{uploading ? "Uploading evidence..." : saving ? "Saving Changes..." : "Save Property Changes"}</span>
        </button>
        <button
          type="button"
          onClick={() => router.push(backHref)}
          className="rounded border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
