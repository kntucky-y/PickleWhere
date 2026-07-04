"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GoogleMap, useJsApiLoader, MarkerF, InfoWindowF } from "@react-google-maps/api";
import { useTheme } from "next-themes";
import { CourtDTO } from "@/types";

type Court = CourtDTO & { distanceKm?: number };

const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

/** Teardrop pin as an SVG string. Active = tennis-lime; inactive greens up on dark. */
function pinSvg(active: boolean, dark = false): string {
  const body = active ? "#B5DD3F" : dark ? "#5FB574" : "#08502B";
  const dot = active ? "#08502B" : dark ? "#0F1613" : "#B5DD3F";
  const stroke = dark ? "#0F1613" : "#16223D";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48">
    <path d="M18 1C9 1 1.5 8.2 1.5 17.5 1.5 29 18 46 18 46s16.5-17 16.5-28.5C34.5 8.2 27 1 18 1z" fill="${body}" stroke="${stroke}" stroke-width="2.5"/>
    <circle cx="18" cy="17.5" r="6.5" fill="${dot}" stroke="${stroke}" stroke-width="2"/>
  </svg>`;
}

const pinDataUri = (active: boolean, dark = false) =>
  `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(pinSvg(active, dark))}`;

/** Compact dark Google Maps style, applied when the site is in dark mode. */
const DARK_MAP_STYLE: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#1b2620" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0f1613" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#9fb0a4" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#8aa392" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#1f3327" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#2a352e" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#9aa79f" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#3a4a40" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#2a352e" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0e1a20" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#4e6b78" }] },
];

type MapProps = {
  courts: Court[];
  activeId?: string;
  /** When this changes, the live map pans to that court. */
  focusId?: string;
  onSelect?: (id: string) => void;
  /** Clicking empty map space (not a pin). */
  onMapClick?: () => void;
  /** Clicking a court pin. */
  onPinClick?: (id: string) => void;
  comparedIds?: string[];
  onCompareToggle?: (id: string) => void;
};

/** Live Google Map when a key is configured. */
function LiveMap({ courts, activeId, focusId, onSelect, onMapClick, onPinClick, comparedIds, onCompareToggle }: MapProps) {
  const { isLoaded } = useJsApiLoader({ googleMapsApiKey: MAPS_KEY });
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const [open, setOpen] = useState<string | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  // Keep the latest courts without making the focus effect depend on them, so
  // filtering the list doesn't re-pan/zoom the map — only a card click does.
  const courtsRef = useRef(courts);
  courtsRef.current = courts;

  const center = useMemo(() => {
    if (!courts.length) return { lat: 10.3157, lng: 123.8854 };
    const lat = courts.reduce((s, c) => s + c.coordinates.lat, 0) / courts.length;
    const lng = courts.reduce((s, c) => s + c.coordinates.lng, 0) / courts.length;
    return { lat, lng };
  }, [courts]);

  // Pan to a court only when a result card is clicked (focusId changes).
  useEffect(() => {
    if (!focusId || !mapRef.current) return;
    const c = courtsRef.current.find((x) => x._id === focusId);
    if (c) {
      mapRef.current.panTo(c.coordinates);
      if ((mapRef.current.getZoom() ?? 12) < 15) mapRef.current.setZoom(15);
    }
  }, [focusId]);

  if (!isLoaded) {
    return <div className="w-full h-full flex items-center justify-center bg-surface-variant">Loading map…</div>;
  }

  const icon = (active: boolean): google.maps.Icon => {
    const w = active ? 46 : 36;
    const h = active ? 61 : 48;
    return {
      url: pinDataUri(active, dark),
      scaledSize: new google.maps.Size(w, h),
      anchor: new google.maps.Point(w / 2, h),
    };
  };

  return (
    <GoogleMap
      mapContainerStyle={{ width: "100%", height: "100%" }}
      center={center}
      zoom={courts.length === 1 ? 15 : 12}
      onLoad={(map) => {
        mapRef.current = map;
      }}
      onClick={() => onMapClick?.()}
      options={{ disableDefaultUI: true, zoomControl: true, styles: dark ? DARK_MAP_STYLE : undefined }}
    >
      {courts.map((c) => {
        const active = activeId === c._id;
        return (
          <MarkerF
            key={c._id}
            position={c.coordinates}
            icon={icon(active)}
            title={c.name}
            zIndex={active ? 999 : undefined}
            onClick={() => {
              setOpen(c._id);
              onSelect?.(c._id);
              onPinClick?.(c._id);
            }}
          >
            {open === c._id && (
              <InfoWindowF position={c.coordinates} onCloseClick={() => setOpen(null)}>
                <div style={{ minWidth: 150 }}>
                  <div style={{ fontWeight: 700, color: "#16223D" }}>{c.name}</div>
                  <div style={{ fontWeight: 400, marginBottom: 8, color: "#404941" }}>{c.city}</div>
                  {onCompareToggle && (
                    <button
                      onClick={() => onCompareToggle(c._id)}
                      style={{
                        cursor: "pointer",
                        borderRadius: 999,
                        border: "1px solid #08502B",
                        background: comparedIds?.includes(c._id) ? "#B5DD3F" : "#fff",
                        color: "#16223D",
                        font: "700 11px/1 sans-serif",
                        textTransform: "uppercase",
                        padding: "6px 12px",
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
function StubMap({ courts, activeId, onSelect, onMapClick, onPinClick }: MapProps) {
  const lats = courts.map((c) => c.coordinates.lat);
  const lngs = courts.map((c) => c.coordinates.lng);
  const minLat = Math.min(...lats, 10.2), maxLat = Math.max(...lats, 10.4);
  const minLng = Math.min(...lngs, 123.8), maxLng = Math.max(...lngs, 124.0);
  const pos = (c: Court) => ({
    top: `${90 - ((c.coordinates.lat - minLat) / (maxLat - minLat || 1)) * 80}%`,
    left: `${10 + ((c.coordinates.lng - minLng) / (maxLng - minLng || 1)) * 80}%`,
  });

  return (
    <div
      onClick={() => onMapClick?.()}
      className="absolute inset-0 overflow-hidden bg-[#e5e3df] bg-[linear-gradient(0deg,transparent_29px,#d8dbd5_30px),linear-gradient(90deg,transparent_29px,#d8dbd5_30px)] bg-[size:30px_30px]"
    >
      <div className="absolute top-3 left-3 bg-surface-container-lowest border border-outline-variant rounded-full px-3 py-1 font-label-bold text-label-bold uppercase shadow-hard-sm">
        Map preview · add a Maps key to go live
      </div>
      {courts.map((c) => {
        const active = activeId === c._id;
        return (
          <button
            key={c._id}
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.(c._id);
              onPinClick?.(c._id);
            }}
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
