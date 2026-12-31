"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function UserStatusToggleButton({
  userId,
  currentStatus,
  isSelf,
}: {
  userId: string;
  currentStatus: "ACTIVE" | "SUSPENDED";
  isSelf: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isSelf) {
    return <span className="text-xs text-slate-500">Current Session</span>;
  }

  const nextStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";

  async function handleToggle() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/users/${userId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = (await res.json().catch(() => null)) as { message?: string } | null;
      if (res.ok) {
        router.refresh();
      } else {
        setError(payload?.message || "Failed to update status");
      }
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleToggle}
        disabled={loading}
        className={`rounded border px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-60 ${
          currentStatus === "ACTIVE"
            ? "border-red-300 bg-red-50 text-red-800 hover:bg-red-100"
            : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
        }`}
      >
        {loading ? "Updating..." : currentStatus === "ACTIVE" ? "Suspend" : "Activate"}
      </button>
      {error ? (
        <span role="alert" className="text-[11px] text-red-700">
          {error}
        </span>
      ) : null}
    </div>
  );
}
