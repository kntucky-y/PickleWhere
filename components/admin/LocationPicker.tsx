"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";
import {
  CEBU,
  MAP_FAILURE_TEXT,
  createMap,
  mapStyleUrl,
  onMapFailure,
  paintPin,
  pinElement,
  setMapTheme,
  type MapFailure,
} from "@/components/shared/mapStyle";

export type LatLng = { lat: number; lng: number };

type MapLibre = typeof import("maplibre-gl");

/**
 * OSM's free geocoder. Its usage policy (operations.osmfoundation.org/policies/nominatim)
 * allows at most 1 request/second, no autocomplete and no bulk lookups — so it
 * only runs on an explicit button press, and the button stays busy for at least
 * a second. The browser's Referer identifies the app, as the policy requires.
 */
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const MIN_GEOCODE_MS = 1000;

/**
 * Click-or-drag map picker for a court's location.
 *
 * Typing latitude/longitude by hand is error-prone and nobody knows their venue's
 * decimals — so the map is the input. Clicking anywhere or dragging the pin sets
 * the coordinates; the numbers stay visible (read-only) so they can still be
 * copied or sanity-checked.
 */
export function LocationPicker({
  value,
  onChange,
  address,
  className = "",
}: {
  value?: LatLng | null;
  onChange: (v: LatLng) => void;
  /** Used by "Find from address" — the court's street address + city. */
  address?: string;
  className?: string;
}) {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const elRef = useRef<HTMLDivElement>(null);
  const libRef = useRef<MapLibre | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const pinElRef = useRef<HTMLDivElement | null>(null);
  const styleRef = useRef("");
  const zoomToRef = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<MapFailure | null>(null);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  // A court with no pin yet opens over Cebu; the marker only appears once set.
  const hasPin = !!value && Number.isFinite(value.lat) && Number.isFinite(value.lng);

  const set = useCallback(
    (lat: number, lng: number) => {
      // 6 dp ≈ 0.1 m — far more precision than a venue pin needs, and keeps the
      // stored value tidy instead of 15 floating-point digits.
      onChange({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
      setNote(null);
    },
    [onChange]
  );
  const setRef = useRef(set);
  setRef.current = set;

  // MapLibre is browser-only and heavy, and this component is server-rendered
  // inside the admin forms — so it's loaded here, on demand, in the browser.
  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;
    import("maplibre-gl").then((ml) => {
      if (cancelled || !elRef.current) return;
      libRef.current = ml;
      try {
        map = createMap(ml, elRef.current, { center: hasPin ? value! : CEBU, zoom: hasPin ? 15 : 11, dark });
      } catch {
        setFailed("webgl");
        return;
      }
      onMapFailure(map, () => setFailed("load"));
      styleRef.current = mapStyleUrl(dark);
      map.on("click", (e) => setRef.current(e.lngLat.lat, e.lngLat.lng));
      mapRef.current = map;
      setReady(true);
    }).catch(() => {
      // The map's own code didn't download — say so rather than leave an empty box.
      if (!cancelled) setFailed("load");
    });
    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // The initial view only; later pin changes are handled below.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Place or move the pin, and keep the map centred on it when it's set from
  // outside (e.g. geocoding). A geocode asks for a closer zoom through
  // `zoomToRef`, so the pan and zoom run as ONE camera move instead of two
  // racing animations.
  useEffect(() => {
    const ml = libRef.current;
    const map = mapRef.current;
    if (!ready || !ml || !map || !hasPin) return;
    if (!markerRef.current) {
      const el = pinElement("Court location — drag to move");
      paintPin(el, true, dark);
      pinElRef.current = el;
      const marker = new ml.Marker({ element: el, anchor: "bottom", offset: [0, 2], draggable: true })
        .setLngLat(value!)
        .addTo(map);
      marker.on("dragend", () => {
        const p = marker.getLngLat();
        setRef.current(p.lat, p.lng);
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat(value!);
    }
    map.easeTo({ center: value!, zoom: zoomToRef.current ?? map.getZoom(), duration: 500 });
    zoomToRef.current = null;
  }, [ready, hasPin, value?.lat, value?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Follow the site theme: swap the basemap and re-colour the pin (kept apart so
  // a theme switch doesn't re-centre the map).
  useEffect(() => {
    const url = mapStyleUrl(dark);
    if (mapRef.current && styleRef.current !== url) {
      setMapTheme(mapRef.current, dark);
      styleRef.current = url;
    }
    if (pinElRef.current) paintPin(pinElRef.current, true, dark);
  }, [dark]);

  /** Geocode the court's address so the admin doesn't hunt for it manually. */
  async function findFromAddress() {
    if (!address?.trim()) return;
    setLocating(true);
    setNote(null);
    // Nominatim matches literally, so landmark notes like "(beside QC Pavilion)" make it miss.
    const q = address.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").replace(/ ,/g, ",").trim();
    const params = new URLSearchParams({ q, format: "jsonv2", limit: "1", countrycodes: "ph" });
    try {
      const [res] = await Promise.all([
        fetch(`${NOMINATIM}?${params}`, { headers: { Accept: "application/json" } }),
        new Promise((r) => setTimeout(r, MIN_GEOCODE_MS)),
      ]);
      const results: { lat: string; lon: string }[] = res.ok ? await res.json() : [];
      const hit = results[0];
      if (hit) {
        zoomToRef.current = 16;
        set(Number(hit.lat), Number(hit.lon));
      } else {
        setNote("Couldn't find that address — drop the pin manually.");
      }
    } catch {
      setNote("Couldn't find that address — drop the pin manually.");
    } finally {
      setLocating(false);
    }
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <p className="font-body-md text-sm text-on-surface-variant flex-1 min-w-[12rem]">
          Click the map or drag the pin to set this court&apos;s exact location.
        </p>
        {address?.trim() && (
          <button
            type="button"
            onClick={findFromAddress}
            disabled={locating || !ready}
            className="inline-flex items-center gap-1 rounded-full border border-outline-variant px-3 py-1.5 font-label-bold text-label-bold uppercase text-deep-ink hover:bg-surface-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court-green/40 disabled:opacity-50"
          >
            {locating ? <Spinner /> : <Icon name="search" className="text-base" />}
            {locating ? "Locating…" : "Find from address"}
          </button>
        )}
      </div>

      {/* `isolate` keeps MapLibre's control z-indexes inside the picker. */}
      {failed ? (
        <p
          role="status"
          className="rounded-xl border border-dashed border-outline-variant p-4 font-body-md text-sm text-on-surface-variant"
        >
          {MAP_FAILURE_TEXT[failed]}
          {ready && address?.trim() && " Find from address can still set the pin."}
        </p>
      ) : (
        <div ref={elRef} className="pw-map isolate rounded-xl overflow-hidden border border-outline-variant h-72 bg-surface-container" />
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-body-md text-xs text-on-surface-variant">
          {hasPin ? (
            <>
              <b className="text-deep-ink">Lat</b> {value!.lat} &nbsp;
              <b className="text-deep-ink">Lng</b> {value!.lng}
            </>
          ) : (
            "No pin set yet — click the map."
          )}
        </span>
        {note && <span className="font-body-md text-xs text-error">{note}</span>}
      </div>
    </div>
  );
}
