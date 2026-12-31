import { GovEmblem } from "./GovEmblem";
import { GovFooter } from "./GovFooter";
import { GovUtilityStrip } from "./GovUtilityStrip";

export function PortalSkeleton({ heading = "Loading Official Records..." }: { heading?: string }) {
  return (
    <div className="min-h-[100dvh] flex flex-col">
      <GovUtilityStrip />
      <header className="bg-white border-b border-slate-300">
        <div className="max-w-[1400px] mx-auto px-4 py-3 flex items-center gap-3">
          <GovEmblem className="h-11 w-11 shrink-0" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1e3a8a]">
              Jharkhand Police • Official Evidence Registry
            </p>
            <p className="text-lg font-bold text-slate-900">e-Malkhana Jharkhand</p>
          </div>
        </div>
      </header>
      <div className="h-11 bg-[#1e3a8a]" aria-hidden="true" />
      <main id="main-content" className="flex-1 max-w-[1400px] w-full mx-auto px-4 py-6">
        <div className="mb-6 pb-3 border-b border-slate-300">
          <h1 className="text-xl font-bold text-slate-800">{heading}</h1>
        </div>
        <div className="space-y-4" aria-busy="true">
          <div className="h-24 rounded border border-slate-200 bg-white animate-pulse" />
          <div className="h-64 rounded border border-slate-200 bg-white animate-pulse" />
        </div>
      </main>
      <GovFooter />
    </div>
  );
}
