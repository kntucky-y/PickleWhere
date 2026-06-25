import { connectDB } from "./db";
import Court from "@/models/Court";
import Slot from "@/models/Slot";
import Booking from "@/models/Booking";
import Payment from "@/models/Payment"; // ensure model is registered for populate()
import { serialize } from "./serialize";
import { CourtDTO, SlotDTO, BookingDTO, PaymentDTO } from "@/types";

void Payment;

/** Server-side data helpers used by page server components. */

export async function getCourts(filter: Record<string, any> = {}): Promise<CourtDTO[]> {
  await connectDB();
  const courts = await Court.find({ isActive: true, ...filter })
    .sort({ rating: -1 })
    .lean();
  return serialize<CourtDTO[]>(courts);
}

export async function getPopularCourts(limit = 3): Promise<CourtDTO[]> {
  await connectDB();
  const courts = await Court.find({ isActive: true, isBookable: true })
    .sort({ rating: -1 })
    .limit(limit)
    .lean();
  return serialize<CourtDTO[]>(courts);
}

export async function getCourtBySlug(slug: string): Promise<CourtDTO | null> {
  await connectDB();
  const court = await Court.findOne({ slug, isActive: true }).lean();
  return court ? serialize<CourtDTO>(court) : null;
}

export async function getSlots(courtId: string, date: string): Promise<SlotDTO[]> {
  await connectDB();
  const slots = await Slot.find({ courtId, date }).sort({ startTime: 1 }).lean();
  return serialize<SlotDTO[]>(slots);
}

export async function getBookingByRef(
  ref: string
): Promise<(BookingDTO & { courtId: CourtDTO; paymentId?: PaymentDTO }) | null> {
  await connectDB();
  const booking = await Booking.findOne({ bookingRef: ref.toUpperCase() })
    .populate("courtId")
    .populate("paymentId")
    .lean();
  return booking ? serialize(booking) : null;
}

// ---- Operator portal helpers ----

export async function getAdminStats(courtId: string) {
  await connectDB();
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [pendingPayments, todayBookings, weekBookings, slotsToday, bookedToday] =
    await Promise.all([
      Payment.countDocuments({ courtId, status: "PENDING" }),
      Booking.countDocuments({ courtId, date: today, status: { $ne: "CANCELLED" } }),
      Booking.countDocuments({ courtId, createdAt: { $gte: weekAgo } }),
      Slot.countDocuments({ courtId, date: today }),
      Slot.countDocuments({ courtId, date: today, isAvailable: false }),
    ]);

  const utilization = slotsToday > 0 ? Math.round((bookedToday / slotsToday) * 100) : 0;
  return { pendingPayments, todayBookings, weekBookings, utilization };
}

export async function getPendingPayments(courtId: string) {
  await connectDB();
  const payments = await Payment.find({ courtId, status: "PENDING" })
    .populate("bookingId")
    .sort({ createdAt: 1 })
    .lean();
  return serialize<any[]>(payments);
}

export async function getCourtPayments(courtId: string) {
  await connectDB();
  const payments = await Payment.find({ courtId })
    .populate("bookingId")
    .sort({ createdAt: -1 })
    .lean();
  return serialize<any[]>(payments);
}

export async function getCourtBookings(
  courtId: string,
  opts: { status?: string; date?: string } = {}
) {
  await connectDB();
  const q: Record<string, any> = { courtId };
  if (opts.status) q.status = opts.status;
  if (opts.date) q.date = opts.date;
  const bookings = await Booking.find(q).populate("paymentId").sort({ date: 1, startTime: 1 }).lean();
  return serialize<any[]>(bookings);
}

/** Distinct cities present in active courts — drives the city filter dropdown. */
export async function getCities(): Promise<string[]> {
  await connectDB();
  const cities = await Court.distinct("city", { isActive: true });
  return (cities as string[]).sort();
}
