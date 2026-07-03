"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { CourtDTO } from "@/types";

type Court = CourtDTO & { distanceKm?: number };

// Defer the Google Maps bundle (@react-google-maps/api) out of the initial
// chunk — it loads client-side after paint instead of blocking first render.
const CourtMap = dynamic(() => import("./CourtMap").then((m) => m.CourtMap), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-surface-container animate-pulse" />,
});

/**
 * Only mount the actual map once its container scrolls near the viewport.
 * This keeps the heavy Google Maps JS + tiles from competing with the page's
 * LCP image (court detail), and skips loading it entirely where the map is
 * CSS-hidden (e.g. /courts on mobile, where it never intersects).
 */
export function LazyCourtMap(props: {
  courts: Court[];
  activeId?: string;
  focusId?: string;
  onSelect?: (id: string) => void;
  onMapClick?: () => void;
  onPinClick?: (id: string) => void;
  comparedIds?: string[];
  onCompareToggle?: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (show || !ref.current) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [show]);

  return (
    <div ref={ref} className="w-full h-full">
      {show ? <CourtMap {...props} /> : <div className="w-full h-full bg-surface-container" />}
    </div>
  );
}
