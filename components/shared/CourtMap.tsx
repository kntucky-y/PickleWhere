"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { CourtDTO } from "@/types";
import {
  CEBU,
  MAP_FAILURE_TEXT,
  PIN_POPUP_OFFSET,
  createMap,
  mapStyleUrl,
  onMapFailure,
  paintPin,
  pinElement,
  setMapTheme,
  type MapFailure,
} from "@/components/shared/mapStyle";

type Court = CourtDTO & { distanceKm?: number };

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

type Pin = { marker: maplibregl.Marker; popup: maplibregl.Popup; el: HTMLElement; court: Court };

/** Where the map sits for a set of courts: their average point, closer in for a single venue. */
function viewFor(courts: Court[]): { center: maplibregl.LngLatLike; zoom: number } {
  if (!courts.length) return { center: CEBU, zoom: 11 };
  const lat = courts.reduce((s, c) => s + c.coordinates.lat, 0) / courts.length;
  const lng = courts.reduce((s, c) => s + c.coordinates.lng, 0) / courts.length;
  return { center: { lat, lng }, zoom: courts.length === 1 ? 14 : 11 };
}

/** Built as DOM nodes, not an HTML string, because court names are owner-entered text. */
function popupContent(c: Court, { comparedIds, onCompareToggle }: MapProps): HTMLElement {
  const inCompare = !!comparedIds?.includes(c._id);

  const root = document.createElement("div");
  root.className = "min-w-[150px]";
  const name = document.createElement("div");
  name.className = "font-bold text-deep-ink";
  name.textContent = c.name;
  const city = document.createElement("div");
  city.className = "mb-2 text-on-surface-variant";
  city.textContent = c.city;
  root.append(name, city);

  if (onCompareToggle) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `rounded-full border border-court-green px-3 py-1.5 font-label-bold text-[11px] leading-none uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court-green/40 ${
      inCompare ? "bg-pickle-volt text-deep-ink-fixed" : "bg-surface-container-lowest text-deep-ink hover:bg-lime-soft"
    }`;
    btn.textContent = inCompare ? "In Compare" : "Add to Compare";
    btn.addEventListener("click", () => onCompareToggle(c._id));
    root.append(btn);
  }
  return root;
}

/**
 * Court map: MapLibre GL on OpenFreeMap vector tiles. MapLibre is imperative,
 * so the map, its pins and their colours each live in their own effect and the
 * latest props are read through a ref — a parent re-render never rebuilds the
 * map, and toggling Compare doesn't close the open popup.
 */
export function CourtMap(props: MapProps) {
  const { courts, activeId, focusId, comparedIds } = props;
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";

  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const pinsRef = useRef(new Map<string, Pin>());
  const styleRef = useRef("");
  const propsRef = useRef(props);
  propsRef.current = props;
  const darkRef = useRef(dark);
  darkRef.current = dark;
  const [failed, setFailed] = useState<MapFailure | null>(null);

  // Re-place the pins only when the set of courts changes — not on a new array or a re-sort.
  const courtsKey = courts.map((c) => c._id).sort().join(",");

  useEffect(() => {
    if (!elRef.current) return;
    let map: maplibregl.Map;
    try {
      map = createMap(maplibregl, elRef.current, { ...viewFor(propsRef.current.courts), dark: darkRef.current });
    } catch {
      // No WebGL (very old device, or disabled) — show a note instead of a blank box.
      setFailed("webgl");
      return;
    }
    // Style or tiles blocked/unreachable — the same note instead of a grey box.
    onMapFailure(map, () => setFailed("load"));
    styleRef.current = mapStyleUrl(darkRef.current);
    map.on("click", (e) => {
      // Pins sit inside the map, so their clicks reach here too; only bare map counts.
      if ((e.originalEvent.target as Element | null)?.closest(".maplibregl-marker")) return;
      propsRef.current.onMapClick?.();
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // A real dark basemap rather than a filter: swap the style with the theme. Pins are DOM, so they stay.
  useEffect(() => {
    const url = mapStyleUrl(dark);
    if (mapRef.current && styleRef.current !== url) {
      setMapTheme(mapRef.current, dark);
      styleRef.current = url;
    }
  }, [dark]);

  // Pins + popups for the current set of courts.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pins = new Map<string, Pin>();

    for (const c of propsRef.current.courts) {
      const el = pinElement(c.name);
      const select = () => {
        propsRef.current.onSelect?.(c._id);
        propsRef.current.onPinClick?.(c._id);
      };
      el.addEventListener("click", select);
      // MapLibre opens the popup on Enter/Space; mirror the click's selection for keyboard users.
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") select();
      });
      const popup = new maplibregl.Popup({ offset: PIN_POPUP_OFFSET, maxWidth: "260px" });
      popup.on("open", () => popup.setDOMContent(popupContent(c, propsRef.current)));
      const marker = new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, 2] })
        .setLngLat(c.coordinates)
        .setPopup(popup)
        .addTo(map);
      pins.set(c._id, { marker, popup, el, court: c });
    }
    pinsRef.current = pins;
    map.jumpTo(viewFor(propsRef.current.courts));

    return () => {
      pins.forEach((p) => p.marker.remove());
      pinsRef.current = new Map();
    };
  }, [courtsKey]);

  // Active pin is lime, larger and on top; every pin re-colours with the theme.
  useEffect(() => {
    pinsRef.current.forEach((p, id) => paintPin(p.el, id === activeId, dark));
  }, [activeId, dark, courtsKey]);

  // Keep an open popup's Compare button in step with the compare list.
  useEffect(() => {
    pinsRef.current.forEach((p) => {
      if (p.popup.isOpen()) p.popup.setDOMContent(popupContent(p.court, propsRef.current));
    });
  }, [comparedIds]);

  // Pan to a court only when a result card is clicked (focusId changes).
  // MapLibre skips the animation itself under prefers-reduced-motion.
  useEffect(() => {
    const map = mapRef.current;
    const c = focusId && propsRef.current.courts.find((x) => x._id === focusId);
    if (!map || !c) return;
    map.easeTo({ center: c.coordinates, zoom: Math.max(map.getZoom(), 14), duration: 600 });
  }, [focusId]);

  // Distinct keys so React swaps the node: reusing the map's div would keep MapLibre's canvas inside the note.
  if (failed) {
    return (
      <div
        key="fallback"
        role="status"
        className="pw-map-fallback w-full h-full grid place-items-center bg-surface-container p-4 text-center font-body-md text-sm text-on-surface-variant"
      >
        <p className="max-w-xs">{MAP_FAILURE_TEXT[failed]}</p>
      </div>
    );
  }
  // `isolate` keeps MapLibre's control z-indexes from rising above the page's overlays and sticky navbar.
  return <div key="map" ref={elRef} className="pw-map isolate w-full h-full bg-surface-container" />;
}
