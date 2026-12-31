"use client";

import { useState, type ChangeEvent } from "react";
import { CheckCircle, FileArrowUp, Trash, WarningCircle } from "@phosphor-icons/react";
import type { EvidenceEntityType } from "@/lib/file-storage";

export interface UploadedEvidenceFile {
  id: string;
  originalFilename: string;
  mimeType: string;
  byteSize: number;
  sha256Checksum: string;
}

export function EvidenceUploaderClient({
  id,
  label,
  entityType,
  multiple = true,
  maxFiles = 5,
  required = false,
  accept,
  helperText,
  files,
  onChange,
  uploading,
  setUploading,
  disabled,
}: {
  id: string;
  label: string;
  entityType: EvidenceEntityType;
  multiple?: boolean;
  maxFiles?: number;
  required?: boolean;
  accept: string;
  helperText: string;
  files: UploadedEvidenceFile[];
  uploading: boolean;
  setUploading: (busy: boolean) => void;
  disabled: boolean;
  onChange: (nextFiles: UploadedEvidenceFile[]) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    if (disabled || uploading || selected.length === 0) return;

    if (files.length + selected.length > maxFiles) {
      setError(`Maximum ${maxFiles} file(s) allowed.`);
      return;
    }

    setError(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("entityType", entityType);
      for (const f of selected) {
        formData.append("files", f);
      }

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        data?: { files: UploadedEvidenceFile[] };
      } | null;

      if (!res.ok || !payload?.success || !payload.data) {
        setError(payload?.message || "Evidence upload failed");
        return;
      }

      onChange(multiple ? [...files, ...payload.data.files] : payload.data.files.slice(0, 1));
    } catch {
      setError("Network error during evidence upload");
    } finally {
      setUploading(false);
    }
  }

  function removeFile(fileId: string) {
    onChange(files.filter((f) => f.id !== fileId));
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-slate-800">
        {label} {required ? <span className="text-red-700" aria-hidden="true">*</span> : null}
      </label>
      <p id={`${id}-hint`} className="text-xs text-slate-600">
        {helperText}
      </p>

      <div className="flex flex-wrap items-center gap-3 focus-within:ring-2 focus-within:ring-blue-700">
        <label
          htmlFor={id}
          className={`inline-flex items-center gap-2 rounded border border-slate-400 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer ${
            disabled || uploading ? "opacity-60 pointer-events-none" : ""
          }`}
        >
          <FileArrowUp size={18} weight="bold" aria-hidden="true" />
          <span>{uploading ? "Uploading Evidence..." : "Select & Upload Evidence"}</span>
        </label>
        <input
          id={id}
          type="file"
          disabled={disabled || uploading}
          accept={accept}
          multiple={multiple}
          onChange={handleFileSelect}
          aria-describedby={`${id}-hint`}
          className="sr-only"
        />
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900"
        >
          <WarningCircle size={16} weight="fill" className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {files.length > 0 ? (
        <ul className="space-y-2 mt-1">
          {files.map((f) => (
            <li
              key={f.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-300 bg-emerald-50/60 px-3 py-2 text-xs"
            >
              <div className="flex items-start gap-2 min-w-0">
                <CheckCircle size={16} weight="fill" className="text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">
                    {f.originalFilename} ({Math.max(1, Math.round(f.byteSize / 1024))} KB)
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={() => removeFile(f.id)}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                aria-label={`Remove ${f.originalFilename}`}
              >
                <Trash size={14} aria-hidden="true" />
                <span>Remove</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
