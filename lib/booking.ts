import { SlotDTO } from "@/types";

/** Hour-of-day for an "HH:mm" start time. */
export const slotHour = (startTime: string): number => parseInt(startTime.split(":")[0], 10);

/** True when a slot can still be booked. */
export const isOpen = (s: SlotDTO): boolean => s.isAvailable && s.currentBookings < s.maxBookings;

/** Map of hour → slot for every open slot on the loaded date. */
export function openHourMap(slots: SlotDTO[]): Map<number, SlotDTO> {
  return new Map(slots.filter(isOpen).map((s) => [slotHour(s.startTime), s]));
}

/**
 * Contiguous block of open slots spanning the hours of `anchor`…`focus`
 * (in either order). Returns null if any hour in the span is taken/missing,
 * so selection can only ever be an unbroken run of available hours.
 */
export function buildRange(slots: SlotDTO[], anchorHour: number, focusHour: number): SlotDTO[] | null {
  const open = openHourMap(slots);
  const lo = Math.min(anchorHour, focusHour);
  const hi = Math.max(anchorHour, focusHour);
  const out: SlotDTO[] = [];
  for (let h = lo; h <= hi; h++) {
    const s = open.get(h);
    if (!s) return null;
    out.push(s);
  }
  return out;
}

/** Open slots starting at `startId` for up to `count` consecutive hours. */
export function rangeFromStart(slots: SlotDTO[], startId: string, count: number): SlotDTO[] {
  const start = slots.find((s) => s._id === startId);
  if (!start) return [];
  const open = openHourMap(slots);
  const startH = slotHour(start.startTime);
  const out: SlotDTO[] = [];
  for (let i = 0; i < count; i++) {
    const s = open.get(startH + i);
    if (!s) break;
    out.push(s);
  }
  return out.length ? out : [start];
}

/** Sum of the per-hour prices across a selected range. */
export const rangeTotal = (range: SlotDTO[]): number => range.reduce((sum, s) => sum + s.price, 0);

/** End time ("HH:00") for a range = its last slot's start + 1 hour. */
export function rangeEndTime(range: SlotDTO[]): string {
  if (range.length === 0) return "";
  const lastStart = slotHour(range[range.length - 1].startTime);
  return `${String(lastStart + 1).padStart(2, "0")}:00`;
}
