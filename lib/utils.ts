import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Generate a public booking reference like PW-7F3A9K2Q. Uses the Web Crypto RNG
 * (not Math.random) because the ref doubles as a bearer secret for guest
 * lookup/cancel. 32-char alphabet → 256 % 32 === 0, so no modulo bias.
 */
export function generateBookingRef(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  let ref = "";
  for (let i = 0; i < 8; i++) ref += chars[bytes[i] % chars.length];
  return `PW-${ref}`;
}

/** Escape a user string for safe literal use inside a RegExp (anti-ReDoS/injection). */
export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Local calendar date as "YYYY-MM-DD". Use this instead of
 * `new Date().toISOString().slice(0,10)`, which returns the UTC date and rolls
 * back a day in UTC+8 (Cebu) — the cause of off-by-one booking dates.
 */
export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Today's calendar date in Cebu (Asia/Manila) as "YYYY-MM-DD" — independent of
 * the server timezone, so dashboard "today" stats are correct on Vercel (UTC)
 * and match the dates clients (in Cebu) store.
 */
export function todayStr(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
}

/**
 * Current hour (0–23) in Cebu (Asia/Manila) — independent of the server's
 * timezone, same reasoning as `todayStr()`. Used to hide hours that have
 * already started today.
 */
export function manilaHour(): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Manila",
      hour: "2-digit",
      hour12: false,
    }).format(new Date())
  );
}

/** Format a YYYY-MM-DD string as e.g. "Jun 25, 2026". */
export function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Format a 24h "HH:mm" as "10:00 AM". */
export function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${period}`;
}

export const peso = (n: number) => `₱${n.toLocaleString("en-PH")}`;
