import { coarse, type LatLng } from "./geo";

/** Why the browser gave no location, in words a player can act on. */
export class LocationError extends Error {}

/**
 * Ask the browser for the player's position, rounded to about 100 m. Only call
 * it from something the player did (a tap, or a search that says "near me"):
 * the browser asks for permission the first time. Nothing here stores it.
 */
export function requestDeviceLocation(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new LocationError("This browser can't share a location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: coarse(p.coords.latitude), lng: coarse(p.coords.longitude) }),
      (e) =>
        reject(
          new LocationError(
            e.code === e.PERMISSION_DENIED
              ? "Location is turned off for this site. Allow it in your browser's settings to sort courts by distance."
              : e.code === e.TIMEOUT
                ? "Finding your location took too long. Try again."
                : "Couldn't find your location. Try again."
          )
        ),
      // A city-level fix is enough, and a recent one saves waiting for GPS.
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 }
    );
  });
}
