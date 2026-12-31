export function GovFooter() {
  return (
    <footer className="no-print mt-auto bg-[#0f1f4b] text-slate-200 border-t-4 border-[#138808]">
      <div className="max-w-[1400px] mx-auto px-4 py-6 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
        <div>
          <p className="font-semibold text-white uppercase tracking-wider">
            e-MALKHANA &bull; Ramgarh Police
          </p>
          <p className="mt-1.5 text-slate-300 leading-relaxed">
            Digital Evidence &amp; Property Management System — An Initiative of Ramgarh Police,
            Jharkhand.
          </p>
        </div>

        <div>
          <p className="font-semibold text-white uppercase tracking-wider">
            Authorized Personnel Only
          </p>
          <p className="mt-1.5 text-slate-300 leading-relaxed">
            Restricted to authorized Police Station Officers, SHOs, and Administrators of
            Jharkhand Police.
          </p>
        </div>

        <div className="md:text-right">
          <p className="font-semibold text-white uppercase tracking-wider">
            Ramgarh Police • Jharkhand Police
          </p>
          <p className="mt-2 text-slate-400">
            &copy; 2026 Ramgarh Police / Jharkhand Police.
          </p>
        </div>
      </div>
    </footer>
  );
}
