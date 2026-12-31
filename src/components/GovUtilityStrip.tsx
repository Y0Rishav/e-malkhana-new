"use client";

import { useEffect, useState } from "react";

export function GovUtilityStrip() {
  const [fontScale, setFontScale] = useState<"sm" | "md" | "lg">("md");
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    html.style.fontSize = fontScale === "sm" ? "15px" : fontScale === "lg" ? "18px" : "16px";
  }, [fontScale]);

  useEffect(() => {
    const html = document.documentElement;
    if (highContrast) {
      html.classList.add("gov-high-contrast");
    } else {
      html.classList.remove("gov-high-contrast");
    }
  }, [highContrast]);

  return (
    <div className="no-print bg-[#0f1f4b] text-slate-100 text-xs border-b border-slate-700/60">
      {/* Indian Tricolor Top Accent Bar */}
      <div className="h-1 w-full flex" aria-hidden="true">
        <div className="flex-1 bg-[#ff9933]" />
        <div className="flex-1 bg-[#ffffff]" />
        <div className="flex-1 bg-[#138808]" />
      </div>

      <div className="max-w-[1400px] mx-auto px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-medium tracking-wide">
            <span lang="hi">झारखण्ड पुलिस</span>
            <span className="mx-1.5 text-slate-400" aria-hidden="true">|</span>
            <span>RAMGARH POLICE, JHARKHAND</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <a
            href="#main-content"
            className="hover:underline text-slate-200 hidden sm:inline"
          >
            Skip to Main Content
          </a>
          <div className="flex items-center border border-slate-600 rounded overflow-hidden" role="group" aria-label="Text size controls">
            <button
              type="button"
              onClick={() => setFontScale("sm")}
              aria-pressed={fontScale === "sm"}
              className={`px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                fontScale === "sm" ? "bg-white text-[#0f1f4b]" : "hover:bg-slate-800"
              }`}
              title="Decrease text size"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontScale("md")}
              aria-pressed={fontScale === "md"}
              className={`px-2 py-0.5 text-[11px] font-semibold border-x border-slate-600 transition-colors ${
                fontScale === "md" ? "bg-white text-[#0f1f4b]" : "hover:bg-slate-800"
              }`}
              title="Default text size"
            >
              A
            </button>
            <button
              type="button"
              onClick={() => setFontScale("lg")}
              aria-pressed={fontScale === "lg"}
              className={`px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                fontScale === "lg" ? "bg-white text-[#0f1f4b]" : "hover:bg-slate-800"
              }`}
              title="Increase text size"
            >
              A+
            </button>
          </div>
          <button
            type="button"
            onClick={() => setHighContrast((prev) => !prev)}
            aria-pressed={highContrast}
            className={`px-2 py-0.5 rounded border text-[11px] font-medium transition-colors ${
              highContrast
                ? "bg-amber-300 text-slate-950 border-amber-400"
                : "border-slate-600 text-slate-100 hover:bg-slate-800"
            }`}
          >
            {highContrast ? "Standard Contrast" : "High Contrast"}
          </button>
        </div>
      </div>
    </div>
  );
}
