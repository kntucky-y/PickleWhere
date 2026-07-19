"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GoogleMap, useJsApiLoader, MarkerF } from "@react-google-maps/api";
import { useTheme } from "next-themes";
import { Icon } from "@/components/shared/Icon";
import { DARK_MAP_STYLE, pinDataUri } from "@/components/shared/mapStyle";

const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
/** Cebu City centre — where the map opens when a court has no pin yet. */
const CEBU = { lat: 10.3157, lng: 123.8854 };

export type LatLng = { lat: number; lng: number };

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
  const { isLoaded } = useJsApiLoader({ googleMapsApiKey: MAPS_KEY });
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const mapRef = useRef<google.maps.Map | null>(null);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  // A court with no pin yet opens over Cebu; the marker only appears once set.
  const hasPin = !!value && Number.isFinite(value.lat) && Number.isFinite(value.lng);
  const center = hasPin ? value! : CEBU;

  const set = useCallback(
    (lat: number, lng: number) => {
      // 6 dp ≈ 0.1 m — far more precision than a venue pin needs, and keeps the
      // stored value tidy instead of 15 floating-point digits.
      onChange({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
      setNote(null);
    },
    [onChange]
  );

  // Keep the map centred on the pin when it's set from outside (e.g. geocoding).
  useEffect(() => {
    if (hasPin && mapRef.current) mapRef.current.panTo(value!);
  }, [hasPin, value?.lat, value?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Geocode the court's address so the admin doesn't hunt for it manually. */
  async function findFromAddress() {
    if (!address?.trim() || !isLoaded) return;
    setLocating(true);
    setNote(null);
    try {
      const geocoder = new google.maps.Geocoder();
      const { results } = await geocoder.geocode({ address });
      const loc = results?.[0]?.geometry?.location;
      if (loc) {
        set(loc.lat(), loc.lng());
        mapRef.current?.setZoom(17);
      } else {
        setNote("Couldn't find that address — drop the pin manually.");
      }
    } catch {
      setNote("Couldn't find that address — drop the pin manually.");
    } finally {
      setLocating(false);
    }
  }

  if (!MAPS_KEY) {
    return (
      <p className="rounded-lg border-2 border-dashed border-outline-variant p-4 font-body-md text-sm text-on-surface-variant">
        Map picker unavailable — NEXT_PUBLIC_GOOGLE_MAPS_API_KEY isn&apos;t set.
      </p>
    );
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
            disabled={locating || !isLoaded}
            className="inline-flex items-center gap-1 rounded-full border border-outline-variant px-3 py-1.5 font-label-bold text-label-bold uppercase text-deep-ink hover:bg-surface-container transition-colors disabled:opacity-50"
          >
            <Icon name="search" className="text-base" />
            {locating ? "Locating…" : "Find from address"}
          </button>
        )}
      </div>

      <div className="rounded-xl overflow-hidden border border-outline-variant h-72">
        {isLoaded ? (
          <GoogleMap
            mapContainerStyle={{ width: "100%", height: "100%" }}
            center={center}
            zoom={hasPin ? 16 : 12}
            onLoad={(m) => {
              mapRef.current = m;
            }}
            onUnmount={() => {
              mapRef.current = null;
            }}
            onClick={(e) => {
              if (e.latLng) set(e.latLng.lat(), e.latLng.lng());
            }}
            options={{
              streetViewControl: false,
              mapTypeControl: false,
              fullscreenControl: false,
              clickableIcons: false,
              styles: dark ? DARK_MAP_STYLE : undefined,
            }}
          >
            {hasPin && (
              <MarkerF
                position={value!}
                draggable
                onDragEnd={(e) => {
                  if (e.latLng) set(e.latLng.lat(), e.latLng.lng());
                }}
                icon={{
                  url: pinDataUri(true, dark),
                  scaledSize: new google.maps.Size(36, 48),
                  anchor: new google.maps.Point(18, 46),
                }}
              />
            )}
          </GoogleMap>
        ) : (
          <div className="w-full h-full grid place-items-center bg-surface-container">
            <span className="font-body-md text-sm text-on-surface-variant">Loading map…</span>
          </div>
        )}
      </div>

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
