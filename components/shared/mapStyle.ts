/**
 * Shared Google Maps presentation — the teardrop pin and the dark-mode map
 * style. Extracted so the public court map and the admin location picker can't
 * drift apart visually.
 */

/** Teardrop pin as an SVG string. Active = tennis-lime; inactive greens up on dark. */
export function pinSvg(active: boolean, dark = false): string {
  const body = active ? "#B5DD3F" : dark ? "#5FB574" : "#08502B";
  const dot = active ? "#08502B" : dark ? "#0F1613" : "#B5DD3F";
  const stroke = dark ? "#0F1613" : "#16223D";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48">
    <path d="M18 1C9 1 1.5 8.2 1.5 17.5 1.5 29 18 46 18 46s16.5-17 16.5-28.5C34.5 8.2 27 1 18 1z" fill="${body}" stroke="${stroke}" stroke-width="2.5"/>
    <circle cx="18" cy="17.5" r="6.5" fill="${dot}" stroke="${stroke}" stroke-width="2"/>
  </svg>`;
}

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
