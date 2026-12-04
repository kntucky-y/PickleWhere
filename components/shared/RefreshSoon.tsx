"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Re-fetches the current server page once, a few seconds after mounting — for
 * a page that started background work (like rewording the dashboard briefing)
 * but doesn't poll the way AutoRefresh does. Once per mount, so work that
 * didn't finish can't turn this into a refresh loop.
 */
export function RefreshSoon({ delayMs = 8000 }: { delayMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setTimeout(() => router.refresh(), delayMs);
    return () => clearTimeout(id);
  }, [router, delayMs]);
  return null;
}
