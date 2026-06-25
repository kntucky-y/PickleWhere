import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Booking from "@/models/Booking";
import Slot from "@/models/Slot";
import { serialize } from "@/lib/serialize";
import { requireAdmin, canAccessCourt } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Resolve by booking ref (e.g. PW-XXXX) or Mongo _id. */
async function findBooking(idOrRef: string) {
  const query = mongoose.isValidObjectId(idOrRef)
    ? { _id: idOrRef }
    : { bookingRef: idOrRef.toUpperCase() };
  return Booking.findOne(query)
    .populate("courtId")
    .populate("paymentId");
}

// GET /api/bookings/[ref] — used by My Bookings history lookup.
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  await connectDB();
  const booking = await findBooking(params.id);
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  return NextResponse.json({ booking: serialize(booking) });
}

// PATCH /api/bookings/[id] — update status (guest cancel, or admin confirm/cancel).
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  await connectDB();
  const body = await req.json();
  const booking = await findBooking(params.id);
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

  // Operators may manage bookings for their own court (admins: any court).
  // Guests (no operator session) may only self-cancel via their booking ref.
  const admin = await requireAdmin();
  if (admin) {
    if (!canAccessCourt(admin, String(booking.courtId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (body.status && body.status !== "CANCELLED") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const prevStatus = booking.status;
  if (body.status) booking.status = body.status;
  if (body.notes !== undefined) booking.notes = body.notes;
  await booking.save();

  // Free the slot when a previously-confirmed booking is cancelled.
  if (body.status === "CANCELLED" && prevStatus === "CONFIRMED") {
    const slot = await Slot.findById(booking.slotId);
    if (slot) {
      slot.currentBookings = Math.max(0, slot.currentBookings - 1);
      slot.isAvailable = slot.currentBookings < slot.maxBookings;
      await slot.save();
    }
  }

  return NextResponse.json({ booking: serialize(booking) });
}
