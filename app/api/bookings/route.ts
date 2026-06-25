import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Booking from "@/models/Booking";
import Slot from "@/models/Slot";
import Court from "@/models/Court";
import { serialize } from "@/lib/serialize";
import { generateBookingRef } from "@/lib/utils";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  courtId: z.string(),
  slotId: z.string(),
  durationHours: z.number().int().min(1).max(6).default(1),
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
    // Otherwise this is the operator booking list — require auth and scope to court.
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    query.courtId = admin.courtId;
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

  const amount = slot.price * data.durationHours;
  const endHour = parseInt(slot.startTime.split(":")[0], 10) + data.durationHours;

  const booking = await Booking.create({
    courtId: data.courtId,
    slotId: data.slotId,
    bookingRef: generateBookingRef(),
    date: slot.date,
    startTime: slot.startTime,
    endTime: `${String(endHour).padStart(2, "0")}:00`,
    durationHours: data.durationHours,
    amount,
    playerName: data.playerName,
    playerEmail: data.playerEmail.toLowerCase(),
    playerPhone: data.playerPhone,
    notes: data.notes,
    status: "PENDING",
  });

  return NextResponse.json({ booking: serialize(booking) }, { status: 201 });
}
