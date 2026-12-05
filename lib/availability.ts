import { connectDB } from "./db";
import Court from "@/models/Court";
import CourtUnit from "@/models/CourtUnit";
import Booking from "@/models/Booking";
import Blackout from "@/models/Blackout";
import { priceForHour } from "./pricing";
import { todayStr, manilaHour } from "./utils";
import { SlotDTO } from "@/types";

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const hourOf = (t: string) => parseInt(t.split(":")[0], 10);

/**
 * Virtual hourly availability for one court (unit) on one date — derived from
 * the court's operating hours, minus any **CONFIRMED** booking (a paid, verified
 * reservation that owns the slot) or owner blackout. PENDING bookings do NOT
 * block: several players may reserve the same slot and the first one whose
 * payment is verified wins it (the rest are auto-released — see the payments
 * PATCH). Returns SlotDTO-shaped objects so the booking UI + lib/booking.ts
 * helpers work unchanged. No Slot documents are stored.
 */
export async function getUnitAvailability(unitId: string, date: string): Promise<SlotDTO[]> {
  await connectDB();
  const unit = await CourtUnit.findById(unitId).select("courtId isActive pricing").lean<any>();
  if (!unit || !unit.isActive) return [];

  // The court, its bookings and its blackouts only need the unit, so they go
  // out together: two round trips to the database instead of three.
  const [court, bookings, blackouts] = await Promise.all([
    Court.findById(unit.courtId).select("operatingHours").lean<any>(),
    Booking.find({ unitId, date, status: { $in: ["CONFIRMED", "COMPLETED"] } })
      .select("startTime endTime")
      .lean<any[]>(),
    Blackout.find({ unitId, date, isActive: { $ne: false } })
      .select("startTime endTime")
      .lean<any[]>(),
  ]);
  if (!court) return [];

  // Respect operating days (if specified).
  const dow = DOW[new Date(date + "T00:00:00").getDay()];
  if (court.operatingHours?.days?.length && !court.operatingHours.days.includes(dow)) return [];

  const openH = hourOf(court.operatingHours?.open ?? "07:00");
  let closeH = hourOf(court.operatingHours?.close ?? "21:00");
  if (closeH <= openH) closeH = 24; // 24-hour venues (e.g. 00:00–23:59)

  const blocked = new Set<number>();
  for (const r of [...bookings, ...blackouts]) {
    for (let h = hourOf(r.startTime); h < hourOf(r.endTime); h++) blocked.add(h);
  }

  // Hours that have already started (Cebu time) can't be booked. A past date is
  // wholly past; today, any hour up to and including the current one is.
  const today = todayStr();
  const nowH = manilaHour();
  const isPastHour = (h: number) => date < today || (date === today && h <= nowH);

  const slots: SlotDTO[] = [];
  for (let h = openH; h < closeH; h++) {
    const taken = blocked.has(h);
    const past = isPastHour(h);
    slots.push({
      _id: `${unitId}-${date}-${String(h).padStart(2, "0")}`,
      courtId: String(unit.courtId),
      unitId: String(unitId),
      date,
      startTime: `${String(h).padStart(2, "0")}:00`,
      endTime: `${String(h + 1).padStart(2, "0")}:00`,
      durationHours: 1,
      maxBookings: 1,
      currentBookings: taken ? 1 : 0,
      isAvailable: !taken && !past,
      isPast: past,
      price: priceForHour(unit.pricing, h),
    });
  }
  return slots;
}
