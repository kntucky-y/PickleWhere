import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Booking from "@/models/Booking";
import Slot from "@/models/Slot";
import Court from "@/models/Court";
import CourtUnit from "@/models/CourtUnit";
import { serialize } from "@/lib/serialize";
import { generateBookingRef } from "@/lib/utils";
import { requireAdmin, requirePlayer } from "@/lib/session";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  courtId: z.string(),
  slotId: z.string(),
  // Upper bound is just a sanity cap; real limit is consecutive availability.
  durationHours: z.number().int().min(1).max(24).default(1),
  playerName: z.string().min(2),
  playerEmail: z.string().email(),
  playerPhone: z.string().min(7),
  notes: z.string().optional(),
});

// GET /api/bookings?courtId=&status=  → admin list (auth scoping added in Phase 3).
export async function GET(req: NextRequest) {
  await connectDB();
  const sp = req.nextUrl.searchParams;
  const query: Record<string, any> = {};
  const status = sp.get("status");
  if (status) query.status = status;

  // Guest retrieval (My Bookings) is public when an email is provided.
  const email = sp.get("email");
  if (email) {
    query.playerEmail = email.toLowerCase();
  } else {
    // Otherwise this is the operator booking list — require auth.
    // Owners are scoped to their court; platform admins see every court.
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (admin.role === "OWNER") query.courtId = admin.courtId;
  }

  const bookings = await Booking.find(query)
    .populate("courtId", "name slug city")
    .populate("paymentId")
    .sort({ createdAt: -1 })
    .lean();
  return NextResponse.json({ bookings: serialize(bookings) });
}

// POST /api/bookings — create a guest booking (no login). Returns the booking ref.
export async function POST(req: NextRequest) {
  await connectDB();
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid booking", details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const data = parsed.data;

  const [court, slot] = await Promise.all([
    Court.findById(data.courtId).lean<{ pricePerHour: number; isBookable: boolean }>(),
    Slot.findById(data.slotId),
  ]);
  if (!court) return NextResponse.json({ error: "Court not found" }, { status: 404 });
  if (!court.isBookable) {
    return NextResponse.json(
      { error: "This court is not available for online booking." },
      { status: 400 }
    );
  }
  if (!slot) return NextResponse.json({ error: "Slot not found" }, { status: 404 });
  if (!slot.isAvailable || slot.currentBookings >= slot.maxBookings) {
    return NextResponse.json({ error: "This slot is no longer available." }, { status: 409 });
  }

  const startHour = parseInt(slot.startTime.split(":")[0], 10);

  // Multi-hour bookings consume consecutive hourly slots ON THE SAME COURT (unit).
  // Verify every hour is open before reserving any of them, then mark them booked.
  const consumed = [slot];
  for (let i = 1; i < data.durationHours; i++) {
    const next = await Slot.findOne({
      unitId: slot.unitId,
      date: slot.date,
      startTime: `${String(startHour + i).padStart(2, "0")}:00`,
    });
    if (!next || !next.isAvailable || next.currentBookings >= next.maxBookings) {
      return NextResponse.json(
        { error: `Only ${i} consecutive hour${i > 1 ? "s" : ""} available from this slot.` },
        { status: 409 }
      );
    }
    consumed.push(next);
  }

  // Sum the actual per-hour prices of every consumed slot.
  const amount = consumed.reduce((sum, s) => sum + s.price, 0);
  const endHour = startHour + data.durationHours;

  // Snapshot the unit label for receipts/admin.
  const unit = slot.unitId
    ? await CourtUnit.findById(slot.unitId).select("label").lean<{ label: string }>()
    : null;

  // Attach the player account when one is logged in (guests stay accountless).
  const player = await requirePlayer();

  const booking = await Booking.create({
    courtId: data.courtId,
    unitId: slot.unitId,
    unitLabel: unit?.label,
    slotId: data.slotId,
    bookingRef: generateBookingRef(),
    date: slot.date,
    startTime: slot.startTime,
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

  // Reserve each consumed hour; flip isAvailable off when a slot fills up.
  await Promise.all(
    consumed.map((s) => {
      s.currentBookings += 1;
      if (s.currentBookings >= s.maxBookings) s.isAvailable = false;
      return s.save();
    })
  );

  return NextResponse.json({ booking: serialize(booking) }, { status: 201 });
}
