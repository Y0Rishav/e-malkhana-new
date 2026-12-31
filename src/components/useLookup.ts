"use client";

import { useEffect, useState } from "react";

// Only expose results for the current request, including during the debounce interval.
export function useLookup<T>(url: string | null) {
  const [result, setResult] = useState<{ url: string; items: T[]; failed: boolean }>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(url, { signal: controller.signal });
        const json = await res.json();
        if (!res.ok || !json?.success || !Array.isArray(json.data?.items)) {
          throw new Error("Lookup failed");
        }
        if (!controller.signal.aborted) setResult({ url, items: json.data.items, failed: false });
      } catch {
        if (!controller.signal.aborted) setResult({ url, items: [], failed: true });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url]);

  const current = result?.url === url ? result : undefined;
  return {
    items: current?.items ?? [],
    searching: Boolean(url && !current),
    failed: current?.failed ?? false,
  };
}
