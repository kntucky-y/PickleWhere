import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Booking from "@/models/Booking";
import Court from "@/models/Court";
import CourtUnit from "@/models/CourtUnit";
import { serialize } from "@/lib/serialize";
import { generateBookingRef, formatDate, formatTime, peso } from "@/lib/utils";
import { requireAdmin, requirePlayer } from "@/lib/session";
import { getUnitAvailability } from "@/lib/availability";
import { phoneSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rateLimit";
import { apiHandler, parseJson } from "@/lib/apiError";
import { logError } from "@/lib/logger";
import { sendBookingPlaced } from "@/lib/mailgun";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  courtId: z.string(),
  unitId: z.string(),
  date: z.string().min(8),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  // Upper bound is just a sanity cap; real limit is consecutive availability.
  durationHours: z.number().int().min(1).max(24).default(1),
  playerName: z.string().min(2),
  playerEmail: z.string().email(),
  playerPhone: phoneSchema,
  notes: z.string().optional(),
});

// GET /api/bookings?status= — operator list, or a logged-in player's own list.
// Guests do NOT get an open email lookup (that leaked anyone's PII); they use
// the per-booking ref endpoint /api/bookings/[ref] instead.
export const GET = apiHandler(async (req: NextRequest) => {
  await connectDB();
  const sp = req.nextUrl.searchParams;
  const query: Record<string, any> = {};
  const status = sp.get("status");
  if (status) query.status = status;

  const admin = await requireAdmin();
  if (admin) {
    // Owners are scoped to their court; platform admins see every court.
    if (admin.role === "OWNER") query.courtId = admin.courtId;
  } else {
    // Otherwise only a logged-in player may list, and only their own bookings.
    const player = await requirePlayer();
    const email = player?.email?.toLowerCase();
    if (!email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    query.playerEmail = email;
  }

  const bookings = await Booking.find(query)
    .populate("courtId", "name slug city")
    .populate("paymentId")
    .sort({ createdAt: -1 })
    .lean();
  return NextResponse.json({ bookings: serialize(bookings) });
});

// POST /api/bookings — create a guest booking (no login). Returns the booking ref.
export const POST = apiHandler(async (req: NextRequest) => {
  const limited = await enforceRateLimit(req, "booking", { limit: 15, windowSec: 600 });
  if (limited) return limited;

  await connectDB();
  const parsed = createSchema.safeParse(await parseJson(req));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid booking", details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const data = parsed.data;

  // A hidden court or an archived unit is soft-deleted, so it books like one
  // that doesn't exist. `$ne: false` keeps rows that predate the field.
  const [court, unit] = await Promise.all([
    Court.findOne({ _id: data.courtId, isActive: { $ne: false } })
      .lean<{ isBookable: boolean; name: string }>(),
    CourtUnit.findOne({ _id: data.unitId, isActive: { $ne: false } })
      .select("label courtId")
      .lean<{ label: string; courtId: unknown }>(),
  ]);
  if (!court) return NextResponse.json({ error: "Court not found" }, { status: 404 });
  if (!court.isBookable) {
    return NextResponse.json(
      { error: "This court is not available for online booking." },
      { status: 400 }
    );
  }
  if (!unit || String(unit.courtId) !== data.courtId) {
    return NextResponse.json({ error: "Court unit not found" }, { status: 404 });
  }

  // Availability is derived live from operating hours minus bookings + blackouts.
  // Re-check it at write time so the requested consecutive hours are all open.
  const startHour = parseInt(data.startTime.split(":")[0], 10);
  const slots = await getUnitAvailability(data.unitId, data.date);
  const byHour = new Map(slots.map((s) => [parseInt(s.startTime.split(":")[0], 10), s]));

  const consumed = [];
  for (let i = 0; i < data.durationHours; i++) {
    const s = byHour.get(startHour + i);
    if (!s || !s.isAvailable) {
      return NextResponse.json(
        i === 0
          ? { error: "This time is no longer available." }
          : { error: `Only ${i} consecutive hour${i > 1 ? "s" : ""} available from this time.` },
        { status: 409 }
      );
    }
    consumed.push(s);
  }

  const amount = consumed.reduce((sum, s) => sum + s.price, 0);
  const endHour = startHour + data.durationHours;

  // Attach the player account when one is logged in (guests stay accountless).
  const player = await requirePlayer();

  // Multiple players may hold a PENDING booking for the same slot — the first to
  // get their payment verified wins it (the availability check above only rejects
  // slots already CONFIRMED). The single-confirmed guard is enforced at verify.
  const booking = await Booking.create({
    courtId: data.courtId,
    unitId: data.unitId,
    unitLabel: unit.label,
    bookingRef: generateBookingRef(),
    date: data.date,
    startTime: data.startTime,
    endTime: `${String(endHour).padStart(2, "0")}:00`,
    durationHours: data.durationHours,
    amount,
    playerId: player?.id,
    playerName: data.playerName,
    playerEmail: data.playerEmail.toLowerCase(),
    playerPhone: data.playerPhone,
    notes: data.notes,
    status: "PENDING",
  });

  // A brand-new booking has to show up in the operator views; only status
  // *changes* revalidated before, so a fresh booking looked "missing".
  revalidatePath("/admin/bookings");
  revalidatePath("/admin");

  // Confirm the booking by email straight away, to the address typed into the
  // FORM — most bookers are guests who never sign in, and until now nothing was
  // sent until the payment step, so anyone who stopped at checkout had no record
  // of their booking (not even the reference needed to look it up).
  // Best-effort: a mail failure must not undo a booking that's already stored.
  sendBookingPlaced({
    to: booking.playerEmail,
    playerName: booking.playerName,
    courtName: court.name,
    unitLabel: booking.unitLabel,
    date: formatDate(booking.date),
    time: `${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`,
    amount: peso(booking.amount),
    bookingRef: booking.bookingRef,
  }).catch((err) => logError("booking-placed-email", err, { bookingRef: booking.bookingRef }));

  return NextResponse.json({ booking: serialize(booking) }, { status: 201 });
});
