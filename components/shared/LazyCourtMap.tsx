"use client";

import dynamic from "next/dynamic";
import { CourtDTO } from "@/types";

type Court = CourtDTO & { distanceKm?: number };

// Defer the Google Maps bundle (@react-google-maps/api) out of the initial
// chunk — it loads client-side after paint instead of blocking first render.
const CourtMap = dynamic(() => import("./CourtMap").then((m) => m.CourtMap), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-surface-container animate-pulse" />,
});

export function LazyCourtMap(props: {
  courts: Court[];
  activeId?: string;
  onSelect?: (id: string) => void;
}) {
  return <CourtMap {...props} />;
}
