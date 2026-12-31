"use client";

import { Printer } from "@phosphor-icons/react";

export function PrintStickerButton({ label = "Print Label" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex items-center gap-2 rounded bg-[#1e3a8a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#172554] cursor-pointer"
    >
      <Printer size={17} weight="bold" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
