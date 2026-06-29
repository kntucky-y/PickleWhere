"use client";

import { useMemo, useState } from "react";
import { GoogleMap, useJsApiLoader, MarkerF, InfoWindowF } from "@react-google-maps/api";
import { CourtDTO } from "@/types";

type Court = CourtDTO & { distanceKm?: number };

const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

/** Neo-brutalist teardrop pin as an SVG string. Active = pickle-volt body. */
function pinSvg(active: boolean): string {
  const body = active ? "#CCFF00" : "#004B23";
  const dot = active ? "#004B23" : "#CCFF00";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48">
    <path d="M18 1C9 1 1.5 8.2 1.5 17.5 1.5 29 18 46 18 46s16.5-17 16.5-28.5C34.5 8.2 27 1 18 1z" fill="${body}" stroke="#121212" stroke-width="2.5"/>
    <circle cx="18" cy="17.5" r="6.5" fill="${dot}" stroke="#121212" stroke-width="2"/>
  </svg>`;
}

const pinDataUri = (active: boolean) =>
  `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(pinSvg(active))}`;

type MapProps = {
  courts: Court[];
  activeId?: string;
  onSelect?: (id: string) => void;
  comparedIds?: string[];
  onCompareToggle?: (id: string) => void;
};

/** Live Google Map when a key is configured. */
function LiveMap({ courts, activeId, onSelect, comparedIds, onCompareToggle }: MapProps) {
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

  const icon = (active: boolean): google.maps.Icon => {
    const w = active ? 46 : 36;
    const h = active ? 61 : 48;
    return {
      url: pinDataUri(active),
      scaledSize: new google.maps.Size(w, h),
      anchor: new google.maps.Point(w / 2, h),
    };
  };

  return (
    <GoogleMap
      mapContainerStyle={{ width: "100%", height: "100%" }}
      center={center}
      zoom={courts.length === 1 ? 15 : 12}
      options={{ disableDefaultUI: true, zoomControl: true }}
    >
      {courts.map((c) => {
        const active = activeId === c._id;
        return (
          <MarkerF
            key={c._id}
            position={c.coordinates}
            icon={icon(active)}
            zIndex={active ? 999 : undefined}
            onClick={() => {
              setOpen(c._id);
              onSelect?.(c._id);
            }}
          >
            {open === c._id && (
              <InfoWindowF position={c.coordinates} onCloseClick={() => setOpen(null)}>
                <div style={{ minWidth: 150 }}>
                  <div style={{ fontWeight: 700 }}>{c.name}</div>
                  <div style={{ fontWeight: 400, marginBottom: 8 }}>{c.city}</div>
                  {onCompareToggle && (
                    <button
                      onClick={() => onCompareToggle(c._id)}
                      style={{
                        cursor: "pointer",
                        border: "2px solid #121212",
                        background: comparedIds?.includes(c._id) ? "#CCFF00" : "#fff",
                        color: "#121212",
                        font: "700 11px/1 sans-serif",
                        textTransform: "uppercase",
                        padding: "6px 10px",
                      }}
                    >
                      {comparedIds?.includes(c._id) ? "✓ In Compare" : "Add to Compare"}
                    </button>
                  )}
                </div>
              </InfoWindowF>
            )}
          </MarkerF>
        );
      })}
    </GoogleMap>
  );
}

/** Stub map — styled grid with positioned pins. Used until a Maps key is set. */
function StubMap({ courts, activeId, onSelect }: MapProps) {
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
            aria-label={c.name}
            title={c.name}
            className="absolute -translate-x-1/2 -translate-y-full origin-bottom transition-transform hover:scale-110"
            style={{ ...pos(c), zIndex: active ? 50 : 10 }}
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{ __html: pinSvg(active) }}
          />
        );
      })}
    </div>
  );
}

export function CourtMap(props: MapProps) {
  return MAPS_KEY ? <LiveMap {...props} /> : <StubMap {...props} />;
}
