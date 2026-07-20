import { connectDB } from "./db";
import Court from "@/models/Court";
import Booking from "@/models/Booking";
import Payment from "@/models/Payment"; // ensure model is registered for populate()
import User from "@/models/User";
import CourtUnit from "@/models/CourtUnit";
import PartnerApplication from "@/models/PartnerApplication";
import Review from "@/models/Review";
import { serialize } from "./serialize";
import { signedUrl } from "./cloudinary";
import { todayStr } from "./utils";
import { CourtDTO, CourtUnitDTO, BookingDTO, PaymentDTO, ReviewDTO } from "@/types";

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
  // Top-rated active courts — includes discovery-only listings so the homepage
  // still showcases venues before any are bookable.
  const courts = await Court.find({ isActive: true })
    .sort({ rating: -1 })
    .limit(limit)
    .lean();
  return serialize<CourtDTO[]>(courts);
}

/**
 * Slugs only — feeds generateStaticParams so /courts/[slug] is prerendered and
 * ISR-cached. Without it the segment renders on demand on every single request.
 */
export async function getCourtSlugs(): Promise<string[]> {
  await connectDB();
  const courts = await Court.find({ isActive: true }).select("slug").lean<{ slug: string }[]>();
  return courts.map((c) => c.slug);
}

export async function getCourtBySlug(slug: string): Promise<CourtDTO | null> {
  await connectDB();
  const court = await Court.findOne({ slug, isActive: true }).lean();
  return court ? serialize<CourtDTO>(court) : null;
}

/** Active individual courts (units) for a venue. */
export async function getCourtUnits(courtId: string): Promise<CourtUnitDTO[]> {
  await connectDB();
  const units = await CourtUnit.find({ courtId, isActive: true }).sort({ label: 1 }).lean();
  return serialize<CourtUnitDTO[]>(units);
}

/** A court's reviews (newest first) for the public detail page. */
export async function getCourtReviews(courtId: string, limit = 30): Promise<ReviewDTO[]> {
  await connectDB();
  const reviews = await Review.find({ courtId }).sort({ createdAt: -1 }).limit(limit).lean();
  return serialize<ReviewDTO[]>(reviews);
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
  const today = todayStr();
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [pendingPayments, todayBookings, weekBookings, todaysBookings, activeUnits, court] =
    await Promise.all([
      Payment.countDocuments({ courtId, status: "PENDING" }),
      Booking.countDocuments({ courtId, date: today, status: { $ne: "CANCELLED" } }),
      Booking.countDocuments({ courtId, createdAt: { $gte: weekAgo } }),
      Booking.find({ courtId, date: today, status: { $ne: "CANCELLED" } }).select("durationHours").lean<any[]>(),
      CourtUnit.countDocuments({ courtId, isActive: true }),
      Court.findById(courtId).select("operatingHours").lean<any>(),
    ]);

  // Utilization = booked hours today ÷ (open hours × active courts).
  const bookedHours = todaysBookings.reduce((n, b) => n + (b.durationHours ?? 1), 0);
  const openH = parseInt((court?.operatingHours?.open ?? "07:00").split(":")[0], 10);
  let closeH = parseInt((court?.operatingHours?.close ?? "21:00").split(":")[0], 10);
  if (closeH <= openH) closeH = 24;
  const capacity = Math.max(1, (closeH - openH) * Math.max(1, activeUnits));
  const utilization = Math.min(100, Math.round((bookedHours / capacity) * 100));
  return { pendingPayments, todayBookings, weekBookings, utilization };
}

/**
 * Payment proofs are stored privately, so the URL the operator's UI renders is
 * minted here — signed, at read time, and never persisted. `screenshotUrl` keeps
 * its name so the components don't care where the link came from; rows predating
 * the change still carry a plain URL and pass straight through.
 */
function withProof<T extends Record<string, any>>(payment: T): T {
  if (!payment) return payment;
  return { ...payment, screenshotUrl: signedUrl(payment.screenshotId ?? payment.screenshotUrl) };
}

/** Same, for a booking whose paymentId has been populated. */
function withBookingProof<T extends Record<string, any>>(booking: T): T {
  if (!booking?.paymentId || typeof booking.paymentId !== "object") return booking;
  return { ...booking, paymentId: withProof(booking.paymentId) };
}

export async function getPendingPayments(courtId: string) {
  await connectDB();
  const payments = await Payment.find({ courtId, status: "PENDING" })
    .populate("bookingId")
    .sort({ createdAt: 1 })
    .lean();
  return serialize<any[]>(payments).map(withProof);
}

export async function getCourtPayments(courtId: string) {
  await connectDB();
  const payments = await Payment.find({ courtId })
    .populate("bookingId")
    .sort({ createdAt: -1 })
    .lean();
  return serialize<any[]>(payments).map(withProof);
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
  return serialize<any[]>(bookings).map(withBookingProof);
}

/** Distinct cities present in active courts — drives the city filter dropdown. */
export async function getCities(): Promise<string[]> {
  await connectDB();
  const cities = await Court.distinct("city", { isActive: true });
  return (cities as string[]).sort();
}

/** A logged-in player's bookings, matched by their account email. */
export async function getPlayerBookings(email: string) {
  await connectDB();
  const bookings = await Booking.find({ playerEmail: email.toLowerCase() })
    .populate("courtId", "name slug city")
    .populate("paymentId")
    .sort({ date: -1, startTime: 1 })
    .lean();
  return serialize<any[]>(bookings);
}

/**
 * Every court this owner holds. Ownership is `Court.adminId` (an owner can hold
 * several); `User.courtId` only remembers which one is currently selected.
 */
export async function getOwnedCourts(userId: string): Promise<CourtDTO[]> {
  await connectDB();
  const courts = await Court.find({ adminId: userId, isActive: true })
    .sort({ name: 1 })
    .lean();
  return serialize<CourtDTO[]>(courts);
}

// ---- Platform admin helpers (cross-court) ----

export async function getPlatformStats() {
  await connectDB();
  const [
    totalCourts,
    bookableCourts,
    totalOwners,
    totalBookings,
    pendingPayments,
  ] = await Promise.all([
    Court.countDocuments({ isActive: true }),
    Court.countDocuments({ isActive: true, isBookable: true }),
    User.countDocuments({ role: "OWNER", isArchived: { $ne: true } }),
    Booking.countDocuments({ status: { $ne: "CANCELLED" } }),
    Payment.countDocuments({ status: "PENDING" }),
  ]);
  return {
    totalCourts,
    bookableCourts,
    totalOwners,
    totalBookings,
    pendingPayments,
  };
}

export async function getAllBookings(opts: { status?: string; date?: string } = {}) {
  await connectDB();
  const q: Record<string, any> = {};
  if (opts.status) q.status = opts.status;
  if (opts.date) q.date = opts.date;
  const bookings = await Booking.find(q)
    .populate("courtId", "name slug city")
    .populate("paymentId")
    .sort({ date: -1, startTime: 1 })
    .lean();
  return serialize<any[]>(bookings).map(withBookingProof);
}

export async function getAllPayments() {
  await connectDB();
  const payments = await Payment.find({})
    .populate({ path: "bookingId", populate: { path: "courtId", select: "name slug" } })
    .sort({ createdAt: -1 })
    .lean();
  return serialize<any[]>(payments).map(withProof);
}

export async function getAllCourts(): Promise<CourtDTO[]> {
  await connectDB();
  const courts = await Court.find({}).sort({ createdAt: -1 }).lean();
  return serialize<CourtDTO[]>(courts);
}

/**
 * Courts with no owner yet — the ones an admin can assign to a new owner.
 * Includes existing "discovery only" listings, so onboarding an owner can
 * simply claim the venue that already exists rather than duplicating it.
 */
export async function getUnclaimedCourts(): Promise<CourtDTO[]> {
  await connectDB();
  const courts = await Court.find({
    isActive: true,
    $or: [{ adminId: { $exists: false } }, { adminId: null }],
  })
    .sort({ isBookable: 1, name: 1 })
    .lean();
  return serialize<CourtDTO[]>(courts);
}

/** Partner ("list your court") applications for the admin review queue. */
export async function getApplications() {
  await connectDB();
  const applications = await PartnerApplication.find({ isArchived: { $ne: true } })
    .sort({ createdAt: -1 })
    .lean();
  // Proof-of-ownership documents are private; sign them for the admin viewing them.
  return serialize<any[]>(applications).map((a) => ({
    ...a,
    documents: (a.documents ?? []).map(signedUrl),
  }));
}

/** Archived (soft-deleted) applications — for the admin's "view archived" list. */
export async function getArchivedApplications() {
  await connectDB();
  const applications = await PartnerApplication.find({ isArchived: true })
    .sort({ archivedAt: -1, createdAt: -1 })
    .lean();
  return serialize<any[]>(applications).map((a) => ({
    ...a,
    documents: (a.documents ?? []).map(signedUrl),
  }));
}

export async function getPendingApplicationCount(): Promise<number> {
  await connectDB();
  return PartnerApplication.countDocuments({ status: "PENDING", isArchived: { $ne: true } });
}

/** Owner accounts with their linked court name — drives the Owners admin page. */
export async function getOwners() {
  await connectDB();
  const owners = await User.find({ role: "OWNER", isArchived: { $ne: true } })
    .select("-passwordHash")
    .populate("courtId", "name slug")
    .sort({ createdAt: 1 })
    .lean();
  return serialize<any[]>(owners);
}

/** Legacy archived owner accounts — restorable from the Owners admin page. */
export async function getArchivedOwners() {
  await connectDB();
  const owners = await User.find({ role: "OWNER", isArchived: true })
    .select("-passwordHash")
    .populate("courtId", "name slug")
    .sort({ archivedAt: -1 })
    .lean();
  return serialize<any[]>(owners);
}
