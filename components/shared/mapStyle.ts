import type { LngLatLike, Map as MapLibreMap, Offset } from "maplibre-gl";

/**
 * Shared map presentation — the OpenFreeMap base styles and the teardrop pin.
 * Extracted so the public court map and the admin location picker can't drift
 * apart visually.
 *
 * Maps are MapLibre GL (vector tiles) on OpenFreeMap's public instance: free,
 * no API key, no registration. The styles carry their own attribution
 * (OpenFreeMap · OpenMapTiles · OpenStreetMap), which must stay visible.
 */

type MapLibre = typeof import("maplibre-gl");

/** Cebu City centre — where a map opens when it has nothing better to show. */
export const CEBU = { lat: 10.3157, lng: 123.8854 };

/** Soft grey Positron by day; the matching Dark style at night (a real dark map, not a filter). */
export const mapStyleUrl = (dark: boolean) =>
  `https://tiles.openfreemap.org/styles/${dark ? "dark" : "positron"}`;

/**
 * Create a MapLibre map with the app's defaults: zoom buttons bottom-right
 * (top-left sits under the floating search on /courts), the attribution always
 * expanded, and rotation/tilt off — a flat, north-up map is all a court finder
 * needs, and it stops a two-finger pinch from accidentally spinning it.
 * Throws when WebGL is unavailable; callers show a fallback.
 */
export function createMap(
  ml: MapLibre,
  container: HTMLElement,
  { center, zoom, dark }: { center: LngLatLike; zoom: number; dark: boolean }
): MapLibreMap {
  // MapLibre guesses its worker's URL from its own file, which 404s once
  // webpack bundles it. The worker is copied into public/ before dev/build
  // (scripts/copy-maplibre-worker.mjs); the version query busts stale caches.
  ml.setWorkerUrl(`/maplibre-gl-worker.js?v=${ml.getVersion()}`);
  const map = new ml.Map({
    container,
    style: mapStyleUrl(dark),
    center,
    zoom,
    attributionControl: { compact: false },
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new ml.NavigationControl({ showCompass: false }), "bottom-right");
  return map;
}

function pinColors(active: boolean, dark: boolean) {
  return {
    body: active ? "#B5DD3F" : dark ? "#5FB574" : "#08502B",
    dot: active ? "#08502B" : dark ? "#0F1613" : "#B5DD3F",
    stroke: dark ? "#0F1613" : "#16223D",
  };
}

/** Teardrop pin as an SVG string. Active = tennis-lime; inactive greens up on dark. */
export function pinSvg(active: boolean, dark = false): string {
  const { body, dot, stroke } = pinColors(active, dark);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48">
    <path d="M18 1C9 1 1.5 8.2 1.5 17.5 1.5 29 18 46 18 46s16.5-17 16.5-28.5C34.5 8.2 27 1 18 1z" fill="${body}" stroke="${stroke}" stroke-width="2.5"/>
    <circle cx="18" cy="17.5" r="6.5" fill="${dot}" stroke="${stroke}" stroke-width="2"/>
  </svg>`;
}

/**
 * Marker element for a pin. MapLibre positions the outer element with a
 * transform, so the hover lift lives on an inner wrapper where it can't fight it.
 */
export function pinElement(label: string): HTMLDivElement {
  const el = document.createElement("div");
  el.setAttribute("role", "button");
  el.setAttribute("aria-label", label);
  el.title = label;
  el.className = "cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-court-green/60";
  const inner = document.createElement("div");
  inner.className =
    "origin-bottom transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:scale-105 motion-reduce:transition-none [&>svg]:block [&>svg]:w-full [&>svg]:h-full";
  // A fixed SVG from the constants above — no user text reaches innerHTML.
  inner.innerHTML = pinSvg(false);
  el.append(inner);
  return el;
}

/**
 * Paint a pin: colour, size (the active pin is drawn larger) and stacking.
 * Recolours the existing SVG in place on purpose — swapping it out would detach
 * the node a click landed on mid-event, so MapLibre would no longer see the
 * click as a marker click (no popup, and it would count as a bare-map click).
 */
export function paintPin(el: HTMLElement, active: boolean, dark: boolean) {
  const [w, h] = active ? [46, 61] : [36, 48];
  const { body, dot, stroke } = pinColors(active, dark);
  const inner = el.firstElementChild as HTMLElement;
  const [path, circle] = Array.from(inner.querySelectorAll("path, circle"));
  path?.setAttribute("fill", body);
  path?.setAttribute("stroke", stroke);
  circle?.setAttribute("fill", dot);
  circle?.setAttribute("stroke", stroke);
  inner.style.width = `${w}px`;
  inner.style.height = `${h}px`;
  el.style.zIndex = active ? "2" : "1";
}

/** Popup offsets that clear the (active, larger) pin for every side MapLibre may open on. */
const PIN_H = 58;
export const PIN_POPUP_OFFSET: Offset = {
  center: [0, -PIN_H / 2],
  top: [0, 0],
  "top-left": [0, 0],
  "top-right": [0, 0],
  bottom: [0, -PIN_H],
  "bottom-left": [0, -PIN_H],
  "bottom-right": [0, -PIN_H],
  left: [20, -PIN_H / 2],
  right: [-20, -PIN_H / 2],
};

// Google Maps–only, still used by the admin LocationPicker until it moves to MapLibre.
export const pinDataUri = (active: boolean, dark = false) =>
  `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(pinSvg(active, dark))}`;

/** Compact dark Google Maps style, applied when the site is in dark mode. */
export const DARK_MAP_STYLE: google.maps.MapTypeStyle[] = [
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
