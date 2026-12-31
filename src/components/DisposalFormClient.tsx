"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Gavel, WarningCircle } from "@phosphor-icons/react";
import { EvidenceUploaderClient, type UploadedEvidenceFile } from "./EvidenceUploaderClient";

export function DisposalFormClient({
  propertyId,
  propertyTag,
  redirectHref,
  todayIso,
}: {
  propertyId: string;
  propertyTag: string;
  redirectHref: string;
  todayIso: string;
}) {
  const router = useRouter();
  const confirmDialogRef = useRef<HTMLDialogElement>(null);

  const [disposalType, setDisposalType] = useState<
    "RETURNED" | "DESTROYED" | "AUCTIONED" | "COURT_CUSTODY" | "JIMMENAMA"
  >("RETURNED");
  const [courtOrderReference, setCourtOrderReference] = useState("");
  const [disposalDate, setDisposalDate] = useState(todayIso);
  const [disposalAuthority, setDisposalAuthority] = useState("");
  const [remarks, setRemarks] = useState("");

  const [receiverName, setReceiverName] = useState("");
  const [receiverMobile, setReceiverMobile] = useState("");
  const [receiverAadhaar, setReceiverAadhaar] = useState("");
  const [receiverAddress, setReceiverAddress] = useState("");

  const [photoFiles, setPhotoFiles] = useState<UploadedEvidenceFile[]>([]);
  const [pdfFiles, setPdfFiles] = useState<UploadedEvidenceFile[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const uploading = uploadingPdf || uploadingPhoto;
  const [submitting, setSubmitting] = useState(false);

  function handleOpenConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading || submitting) return;
    setError(null);
    confirmDialogRef.current?.showModal();
  }

  async function executeDisposal() {
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/disposal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId,
          disposalType,
          courtOrderReference,
          disposalDate,
          disposalAuthority,
          remarks: remarks.trim() || null,
          disposalPhotoFileId: photoFiles[0]?.id ?? null,
          courtOrderPdfFileId: pdfFiles[0]?.id ?? null,
          receiverName: disposalType === "JIMMENAMA" ? receiverName.trim() : null,
          receiverMobile: disposalType === "JIMMENAMA" ? receiverMobile.trim() : null,
          receiverAadhaar: disposalType === "JIMMENAMA" ? receiverAadhaar.trim() : null,
          receiverAddress: disposalType === "JIMMENAMA" ? receiverAddress.trim() : null,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      confirmDialogRef.current?.close();

      if (!res.ok || !payload?.success) {
        setError(payload?.message || "Failed to record property disposal");
        setSubmitting(false);
        return;
      }

      window.location.replace(redirectHref);
    } catch {
      confirmDialogRef.current?.close();
      setError("Network error while executing disposal");
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <form
        onSubmit={handleOpenConfirm}
        className="bg-white border border-[var(--gov-border)] rounded-md p-6 space-y-5"
      >
        <div className="bg-red-50 border border-red-200 rounded p-4 text-xs text-red-950">
          <strong>Irreversible Judicial Action:</strong> Executing disposal marks property{" "}
          <span className="font-mono font-bold">{propertyTag}</span> as <strong>DISPOSED</strong>,
          records the final custody entry, and automatically closes the parent case if no active exhibits remain.
        </div>

        {error ? (
          <div role="alert" className="flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3.5 py-3 text-sm text-red-900">
            <WarningCircle size={18} weight="fill" className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="disposal-type" className="text-sm font-semibold text-slate-800">
              Disposal Mode <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <select
              id="disposal-type"
              value={disposalType}
              onChange={(e) =>
                setDisposalType(
                  e.target.value as "RETURNED" | "DESTROYED" | "AUCTIONED" | "COURT_CUSTODY" | "JIMMENAMA"
                )
              }
              required
              className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
            >
              <option value="RETURNED">RETURNED (Returned to Claimant / Owner)</option>
              <option value="JIMMENAMA">JIMMENAMA (Handed Over on Jimmedari / Bond)</option>
              <option value="DESTROYED">DESTROYED (NDPS / Contraband Destruction)</option>
              <option value="AUCTIONED">AUCTIONED (Government Treasury Auction)</option>
              <option value="COURT_CUSTODY">COURT CUSTODY (Deposited Permanently in Court)</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="disposal-date" className="text-sm font-semibold text-slate-800">
              Disposal Date <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <input
              id="disposal-date"
              type="date"
              max={todayIso}
              value={disposalDate}
              onChange={(e) => setDisposalDate(e.target.value)}
              required
              className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="court-order-ref" className="text-sm font-semibold text-slate-800">
              Court Order Reference / GD Number <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <input
              id="court-order-ref"
              type="text"
              value={courtOrderReference}
              onChange={(e) => setCourtOrderReference(e.target.value)}
              required
              minLength={3}
              maxLength={150}
              placeholder="e.g. CJM/RNC/Order-912/2026 or GD-412/2026"
              className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm font-mono"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="disposal-authority" className="text-sm font-semibold text-slate-800">
              Ordering Magistrate / Authority <span className="text-red-700" aria-hidden="true">*</span>
            </label>
            <input
              id="disposal-authority"
              type="text"
              value={disposalAuthority}
              onChange={(e) => setDisposalAuthority(e.target.value)}
              required
              minLength={3}
              maxLength={150}
              placeholder="e.g. Chief Judicial Magistrate, Ranchi"
              className="min-h-[44px] rounded border border-slate-400 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {disposalType === "JIMMENAMA" ? (
          <fieldset className="border border-blue-300 bg-blue-50/50 rounded-md p-4 space-y-4">
            <legend className="text-sm font-bold text-[#1e3a8a] px-1">
              Jimmenama Receiver Details (Whom Jimmedari is Given)
            </legend>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="receiver-name" className="text-sm font-semibold text-slate-800">
                  Receiver Full Name <span className="text-red-700" aria-hidden="true">*</span>
                </label>
                <input
                  id="receiver-name"
                  name="receiverName"
                  type="text"
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={150}
                  autoComplete="name"
                  placeholder="Full name of person taking jimmedari"
                  className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="receiver-mobile" className="text-sm font-semibold text-slate-800">
                  Mobile Number <span className="text-red-700" aria-hidden="true">*</span>
                </label>
                <input
                  id="receiver-mobile"
                  name="receiverMobile"
                  type="tel"
                  inputMode="numeric"
                  value={receiverMobile}
                  onChange={(e) => setReceiverMobile(e.target.value)}
                  required
                  pattern="\d{10,15}"
                  placeholder="10-digit mobile number"
                  className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm font-mono"
                />
              </div>

              <div className="flex flex-col gap-1.5 md:col-span-2">
                <label htmlFor="receiver-aadhaar" className="text-sm font-semibold text-slate-800">
                  Aadhaar Number <span className="text-red-700" aria-hidden="true">*</span>
                </label>
                <input
                  id="receiver-aadhaar"
                  name="receiverAadhaar"
                  type="text"
                  inputMode="numeric"
                  value={receiverAadhaar}
                  onChange={(e) => setReceiverAadhaar(e.target.value)}
                  required
                  pattern="[\d\s\-]{12,16}"
                  placeholder="12-digit Aadhaar number (e.g. 123456789012)"
                  className="min-h-[44px] rounded border border-slate-400 bg-white px-3 py-2 text-sm font-mono"
                />
              </div>

              <div className="flex flex-col gap-1.5 md:col-span-2">
                <label htmlFor="receiver-address" className="text-sm font-semibold text-slate-800">
                  Receiver Full Address <span className="text-red-700" aria-hidden="true">*</span>
                </label>
                <textarea
                  id="receiver-address"
                  name="receiverAddress"
                  value={receiverAddress}
                  onChange={(e) => setReceiverAddress(e.target.value)}
                  required
                  minLength={5}
                  maxLength={500}
                  rows={2}
                  autoComplete="street-address"
                  placeholder="Village / Mohalla, Post, Police Station, District, PIN"
                  className="rounded border border-slate-400 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          </fieldset>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="disposal-remarks" className="text-sm font-semibold text-slate-800">
            Panchnama / Compliance Remarks
          </label>
          <textarea
            id="disposal-remarks"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            rows={3}
            maxLength={1000}
            className="rounded border border-slate-400 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-slate-200">
          <EvidenceUploaderClient
            id="disposal-court-pdf"
            label="Scanned Court Order (PDF)"
            entityType="COURT_ORDER_PDF"
            disabled={submitting}
            uploading={uploadingPdf}
            setUploading={setUploadingPdf}
            accept="application/pdf"
            multiple={false}
            maxFiles={1}
            helperText="Optional but recommended: genuine PDF document up to 10 MB."
            files={pdfFiles}
            onChange={setPdfFiles}
          />

          <EvidenceUploaderClient
            id="disposal-photo"
            label="Disposal / Handover Photo"
            entityType="DISPOSAL_PHOTO"
            disabled={submitting}
            uploading={uploadingPhoto}
            setUploading={setUploadingPhoto}
            accept="image/jpeg,image/png,image/webp"
            multiple={false}
            maxFiles={1}
            helperText="Optional photographic proof of destruction/return."
            files={photoFiles}
            onChange={setPhotoFiles}
          />
        </div>

        <div className="pt-2 flex items-center gap-3 border-t border-slate-200">
          <button
            type="submit"
            disabled={uploading || submitting}
            className="inline-flex items-center gap-2 rounded bg-red-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-900 cursor-pointer"
          >
            <Gavel size={17} weight="bold" aria-hidden="true" />
            <span>{uploading ? "Uploading evidence..." : "Execute Final Disposal"}</span>
          </button>
          <button
            type="button"
            onClick={() => router.push(redirectHref)}
            className="rounded border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </form>

      <dialog
        ref={confirmDialogRef}
        aria-labelledby="confirm-disposal-title"
        className="m-auto max-w-md w-[calc(100%-2rem)] rounded-md border border-slate-300 bg-white p-6 shadow-xl"
      >
        <h2 id="confirm-disposal-title" className="text-lg font-bold text-slate-900">
          Confirm Final Property Disposal
        </h2>
        <p className="mt-2 text-sm text-slate-700">
          You are about to permanently dispose <strong className="font-mono">{propertyTag}</strong>{" "}
          under order <strong className="font-mono">{courtOrderReference}</strong> ({disposalType}).
          This action is locked in the audit and custody ledger.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            autoFocus
            onClick={() => confirmDialogRef.current?.close()}
            className="rounded border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={executeDisposal}
            className="rounded bg-red-800 px-4 py-2 text-sm font-semibold text-white hover:bg-red-900 disabled:opacity-60"
          >
            {submitting ? "Recording Disposal..." : "Confirm & Dispose"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
