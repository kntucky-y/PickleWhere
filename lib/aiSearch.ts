import { z } from "zod";

/**
 * Vocabulary for the AI court search ("Ask PickleWhere"), shared by the API
 * route (which tells the model what it may answer) and the /courts page (which
 * applies the answer). Nothing here touches the server, so it is safe to import
 * from a client component.
 */

/** Hour ranges (Cebu time) a player can ask for. `to` may pass midnight. */
export const TIME_WINDOWS = {
  morning: { label: "Mornings", from: 6, to: 12 },
  afternoon: { label: "Afternoons", from: 12, to: 17 },
  evening: { label: "Evenings", from: 17, to: 21 },
  night: { label: "Late night", from: 21, to: 24 },
} as const;
export type TimeOfDay = keyof typeof TIME_WINDOWS;
export const TIME_KEYS = Object.keys(TIME_WINDOWS) as [TimeOfDay, ...TimeOfDay[]];

/**
 * Amenity tags the model may pick, each matched against the free-text amenity
 * labels owners and the import data use ("Clean CR", "Paddle Rent", "Aircon
 * lounge"…), so one tag covers every spelling.
 */
export const AMENITY_TAGS = {
  parking: { label: "Parking", match: /park/i },
  restrooms: { label: "Restrooms", match: /restroom|toilet|\bcr\b/i },
  showers: { label: "Showers", match: /shower/i },
  aircon: { label: "Air-conditioned", match: /\bair|aircon|a\/c/i },
  lights: { label: "Night lights", match: /light|day\/night/i },
  paddleRental: { label: "Paddle rental", match: /paddle|racket|^rentals?$/i },
  openPlay: { label: "Open play", match: /open play|walk-in|queu/i },
  food: { label: "Food & drinks", match: /caf[eé]|food|drink|snack|coffee|kitchen|vending|meal/i },
  covered: { label: "Covered courts", match: /covered (court|pavilion)|shaded/i },
  coaching: { label: "Coaching", match: /coach/i },
} as const;
export type AmenityTag = keyof typeof AMENITY_TAGS;
export const AMENITY_KEYS = Object.keys(AMENITY_TAGS) as [AmenityTag, ...AmenityTag[]];

export const SORTS = ["rating", "price", "price-desc", "distance"] as const;

/** "Which courts can I book?": only courts that take online bookings. */
export const ASKS_TO_BOOK = /\b(book|bookable|reserve|reservable)\b/i;

/** What POST /api/ai/search returns, after the server has checked it. */
export const aiSearchResultSchema = z.object({
  city: z.string().nullable(),
  type: z.enum(["indoor", "outdoor"]).nullable(),
  maxPrice: z.number().int().positive().nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  timeOfDay: z.enum(TIME_KEYS).nullable(),
  amenities: z.array(z.enum(AMENITY_KEYS)),
  sort: z.enum(SORTS).nullable(),
  bookable: z.boolean(),
  keywords: z.string().nullable(),
});
export type AiSearchResult = z.infer<typeof aiSearchResultSchema>;

export function hasAmenity(amenities: string[], tag: AmenityTag): boolean {
  const { match } = AMENITY_TAGS[tag];
  return amenities.some((a) => match.test(a.trim()));
}

function toHours(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  return m ? Number(m[1]) + Number(m[2]) / 60 : null;
}

/**
 * Whether a venue is open for at least an hour of the window. A closing time at
 * or before opening means it runs past midnight ("06:00"–"04:00", "07:00"–"00:00").
 * Unknown hours count as open rather than hiding the court.
 */
export function isOpenDuring(hours: { open: string; close: string }, time: TimeOfDay): boolean {
  const open = toHours(hours.open);
  let close = toHours(hours.close);
  if (open === null || close === null) return true;
  if (close <= open) close += 24;
  const { from, to } = TIME_WINDOWS[time];
  return Math.min(close, to) - Math.max(open, from) >= 1;
}

/** True when the result asks for nothing at all, so a name search fits better. */
export function isEmptyResult(r: AiSearchResult): boolean {
  return (
    !r.city && !r.type && !r.maxPrice && !r.date && !r.timeOfDay && !r.sort && !r.keywords && !r.bookable &&
    r.amenities.length === 0
  );
}
