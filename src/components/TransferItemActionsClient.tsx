"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function TransferItemActionsClient({
  transferId,
  itemId,
}: {
  transferId: string;
  itemId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<"ACCEPTED" | "REJECTED" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(action: "ACCEPTED" | "REJECTED") {
    setError(null);
    setLoading(action);
    try {
      const res = await fetch(`/api/transfers/${transferId}/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const payload = (await res.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !payload?.success) {
        setError(payload?.message || "Action failed");
        setLoading(null);
        return;
      }

      router.refresh();
    } catch {
      setError("Network error");
      setLoading(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={loading !== null}
          onClick={() => act("ACCEPTED")}
          className="rounded bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
        >
          {loading === "ACCEPTED" ? "Accepting..." : "Accept"}
        </button>
        <button
          type="button"
          disabled={loading !== null}
          onClick={() => act("REJECTED")}
          className="rounded border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-60 cursor-pointer"
        >
          {loading === "REJECTED" ? "Rejecting..." : "Reject"}
        </button>
      </div>
      {error ? <span className="text-[11px] text-red-700">{error}</span> : null}
    </div>
  );
}
