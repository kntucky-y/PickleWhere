"use client";

import { useMemo } from "react";
import { GoogleMap, useJsApiLoader, MarkerF, InfoWindowF } from "@react-google-maps/api";
import { useState } from "react";
import { CourtDTO } from "@/types";
import { peso } from "@/lib/utils";

type Court = CourtDTO & { distanceKm?: number };

const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

/** Live Google Map when a key is configured. */
function LiveMap({
  courts,
  activeId,
  onSelect,
}: {
  courts: Court[];
  activeId?: string;
  onSelect?: (id: string) => void;
}) {
  const { isLoaded } = useJsApiLoader({ googleMapsApiKey: MAPS_KEY });
  const [open, setOpen] = useState<string | null>(null);

  const center = useMemo(() => {
    if (!courts.length) return { lat: 10.3157, lng: 123.8854 };
    const lat = courts.reduce((s, c) => s + c.coordinates.lat, 0) / courts.length;
    const lng = courts.reduce((s, c) => s + c.coordinates.lng, 0) / courts.length;
    return { lat, lng };
  }, [courts]);

  if (!isLoaded) {
    return <div className="w-full h-full flex items-center justify-center bg-surface-variant">Loading map…</div>;
  }

  return (
    <GoogleMap
      mapContainerStyle={{ width: "100%", height: "100%" }}
      center={center}
      zoom={12}
      options={{ disableDefaultUI: true, zoomControl: true }}
    >
      {courts.map((c) => (
        <MarkerF
          key={c._id}
          position={c.coordinates}
          onClick={() => {
            setOpen(c._id);
            onSelect?.(c._id);
          }}
          label={{ text: peso(c.pricePerHour), className: "font-bold", color: activeId === c._id ? "#004B23" : "#121212" }}
        >
          {open === c._id && (
            <InfoWindowF position={c.coordinates} onCloseClick={() => setOpen(null)}>
              <div>
                <strong>{c.name}</strong>
                <br />
                {c.city} · {peso(c.pricePerHour)}/hr
              </div>
            </InfoWindowF>
          )}
        </MarkerF>
      ))}
    </GoogleMap>
  );
}

/** Stub map — styled grid with positioned price pins. Used until a Maps key is set. */
function StubMap({
  courts,
  activeId,
  onSelect,
}: {
  courts: Court[];
  activeId?: string;
  onSelect?: (id: string) => void;
}) {
  // Normalise coordinates into the box (Metro Cebu bounds).
  const lats = courts.map((c) => c.coordinates.lat);
  const lngs = courts.map((c) => c.coordinates.lng);
  const minLat = Math.min(...lats, 10.2), maxLat = Math.max(...lats, 10.4);
  const minLng = Math.min(...lngs, 123.8), maxLng = Math.max(...lngs, 124.0);
  const pos = (c: Court) => ({
    top: `${90 - ((c.coordinates.lat - minLat) / (maxLat - minLat || 1)) * 80}%`,
    left: `${10 + ((c.coordinates.lng - minLng) / (maxLng - minLng || 1)) * 80}%`,
  });

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#e5e3df] bg-[linear-gradient(0deg,transparent_29px,#d8dbd5_30px),linear-gradient(90deg,transparent_29px,#d8dbd5_30px)] bg-[size:30px_30px]">
      <div className="absolute top-3 left-3 bg-white border-2 border-deep-ink px-3 py-1 font-label-bold text-label-bold uppercase shadow-hard-sm">
        Map preview · add a Maps key to go live
      </div>
      {courts.map((c) => {
        const active = activeId === c._id;
        return (
          <button
            key={c._id}
            onClick={() => onSelect?.(c._id)}
            className="absolute -translate-x-1/2 -translate-y-1/2 group"
            style={pos(c)}
          >
            <div
              className={`font-headline-md text-[16px] px-3 py-1 border-2 border-deep-ink transition-colors shadow-hard ${
                active ? "bg-pickle-volt text-deep-ink scale-110" : "bg-deep-ink text-pickle-volt group-hover:bg-pickle-volt group-hover:text-deep-ink"
              }`}
            >
              {peso(c.pricePerHour)}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function CourtMap(props: {
  courts: Court[];
  activeId?: string;
  onSelect?: (id: string) => void;
}) {
  return MAPS_KEY ? <LiveMap {...props} /> : <StubMap {...props} />;
}
