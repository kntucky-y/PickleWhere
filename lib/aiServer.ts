import type { NextRequest } from "next/server";
import { todayStr } from "./utils";

/**
 * Server-side helpers shared by the AI routes (Ask PickleWhere search and the
 * chat assistant). Kept apart from lib/aiSearch.ts, which the /courts page
 * imports on the client.
 */

// Relative days the model names; the server turns them into dates. Left to the
// model, "this saturday" sometimes came back as the wrong date entirely.
export const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
export const DAYS = ["today", "tomorrow", "weekend", ...WEEKDAYS] as const;
export type DayWord = (typeof DAYS)[number];

/**
 * Turn a named day into a date, counting from today in Cebu. A weekday is its
 * next occurrence with today included; "weekend" is the coming Saturday, or
 * today when today is Sunday.
 */
export function resolveDay(day: DayWord): string {
  const [y, m, d] = todayStr().split("-").map(Number);
  const today = Date.UTC(y, m - 1, d);
  const dow = new Date(today).getUTCDay();
  let ahead = 0;
  if (day === "tomorrow") ahead = 1;
  else if (day === "weekend") ahead = dow === 0 ? 0 : 6 - dow;
  else if (day !== "today") ahead = (WEEKDAYS.indexOf(day) - dow + 7) % 7;
  return new Date(today + ahead * 86_400_000).toISOString().slice(0, 10);
}

/** Days between two YYYY-MM-DD dates (b − a), or null if either isn't a real date. */
export function daysBetween(a: string, b: string): number | null {
  const ms = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    const t = Date.UTC(y, m - 1, d);
    // Reject roll-overs like 2026-02-31, which Date.UTC quietly turns into March.
    return new Date(t).toISOString().slice(0, 10) === s ? t : NaN;
  };
  const diff = (ms(b) - ms(a)) / 86_400_000;
  return Number.isFinite(diff) ? diff : null;
}

/**
 * The date a reply asked for: a named day resolved in Cebu, or a typed calendar
 * date that falls between today and 60 days out. Anything else is null.
 */
export function askedDate(day: DayWord | null, date: string | null): string | null {
  if (day) return resolveDay(day);
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const ahead = daysBetween(todayStr(), date);
    if (ahead !== null && ahead >= 0 && ahead <= 60) return date;
  }
  return null;
}

/**
 * Browsers send Sec-Fetch-Site (and Origin) on every fetch. Anything other than
 * our own pages calling is another site spending our AI quota, so turn it away.
 * Scripts can omit the headers; the rate limits cover those.
 */
export function isSameOrigin(req: NextRequest): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.nextUrl.host;
  } catch {
    return false;
  }
}
