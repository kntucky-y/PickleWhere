/**
 * Distances between a player and the courts. Pure functions, safe on the client
 * and the server.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

/** Haversine distance in km. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** One decimal, the precision every distance is shown at. */
export const roundKm = (km: number) => Math.round(km * 10) / 10;

/** "800 m", "2.4 km", "15 km". */
export function distanceLabel(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round(km * 10) * 100)} m`;
  return km < 10 ? `${roundKm(km)} km` : `${Math.round(km)} km`;
}

/**
 * About 100 m of precision: plenty to sort courts by distance, without passing
 * a player's exact position around.
 */
export const coarse = (n: number) => Math.round(n * 1000) / 1000;

/**
 * A player asking for courts close to them. "near IT Park" names a place and
 * is left to the place filter.
 */
export const NEAR_ME =
  /\b(near (me|here|us|my (place|location|area))|nearby|nearest|closest|close (to me|by)|around (me|here)|within walking distance)\b/i;
