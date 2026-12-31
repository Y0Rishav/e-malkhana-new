const BADGE_STYLES: Record<string, string> = {
  // Case Status
  PENDING: "bg-amber-50 text-amber-900 border-amber-300",
  UNDER_INVESTIGATION: "bg-blue-50 text-blue-900 border-blue-300",
  IN_COURT: "bg-indigo-50 text-indigo-900 border-indigo-300",
  DISPOSED: "bg-slate-100 text-slate-800 border-slate-400",

  // Property Status
  SEIZED: "bg-emerald-50 text-emerald-900 border-emerald-300",
  IN_TRANSIT: "bg-amber-50 text-amber-900 border-amber-300",
  IN_LAB: "bg-cyan-50 text-cyan-900 border-cyan-300",
  RELEASED: "bg-teal-50 text-teal-900 border-teal-300",

  // User & Station Status
  ACTIVE: "bg-emerald-50 text-emerald-900 border-emerald-300",
  SUSPENDED: "bg-red-50 text-red-900 border-red-300",
  INACTIVE: "bg-slate-100 text-slate-700 border-slate-400",

  // Transfer Status
  COMPLETED: "bg-emerald-50 text-emerald-900 border-emerald-300",
  ACCEPTED: "bg-emerald-50 text-emerald-900 border-emerald-300",
  REJECTED: "bg-red-50 text-red-900 border-red-300",

  // Roles
  ADMIN: "bg-[#1e3a8a] text-white border-[#172554]",
  SHO: "bg-amber-100 text-amber-950 border-amber-400",
  OFFICER: "bg-slate-100 text-slate-900 border-slate-300",
};

export function StatusBadge({ value }: { value: string }) {
  const style = BADGE_STYLES[value] ?? "bg-slate-100 text-slate-800 border-slate-300";
  const label = value.replace(/_/g, " ");

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-xs font-semibold tracking-wide whitespace-nowrap ${style}`}
    >
      {label}
    </span>
  );
}
