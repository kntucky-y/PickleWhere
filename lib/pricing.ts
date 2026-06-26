import { peso } from "./utils";

export interface UnitPricing {
  day: number;
  night: number;
  nightStart: number; // hour 0–23
}

/** Rate for a given hour-of-day: night pricing applies from nightStart onward. */
export function priceForHour(p: UnitPricing, hour: number): number {
  return hour >= p.nightStart ? p.night : p.day;
}

/** True when a unit charges a different night rate. */
export const hasNightPricing = (p: UnitPricing): boolean => p.night !== p.day;

/** Short price label for cards/selectors, e.g. "₱400/hr" or "₱400 day · ₱550 night". */
export function priceLabel(p: UnitPricing): string {
  if (!hasNightPricing(p)) return `${peso(p.day)}/hr`;
  return `${peso(p.day)} day · ${peso(p.night)} night`;
}

/** "6 PM" style label for the night cutoff. */
export function nightStartLabel(p: UnitPricing): string {
  const h = p.nightStart % 12 === 0 ? 12 : p.nightStart % 12;
  return `${h} ${p.nightStart >= 12 ? "PM" : "AM"}`;
}
