import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Booking from "@/models/Booking";
import { serialize } from "@/lib/serialize";
import { requireAdmin, canAccessCourt } from "@/lib/session";
import { apiHandler, parseJson } from "@/lib/apiError";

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
export const GET = apiHandler(async (
  _req: NextRequest,
  { params }: { params: { id: string } }
) => {
  await connectDB();
  const booking = await findBooking(params.id);
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  return NextResponse.json({ booking: serialize(booking) });
});

// PATCH /api/bookings/[id] — update status (guest cancel, or admin confirm/cancel).
export const PATCH = apiHandler(async (
  req: NextRequest,
  { params }: { params: { id: string } }
) => {
  await connectDB();
  const body = (await parseJson(req)) as { status?: string; notes?: string };
  const booking = await findBooking(params.id);
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

  const ALLOWED = ["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"];
  if (body.status && !ALLOWED.includes(body.status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  // Operators may manage bookings for their own court (admins: any court).
  // Guests hold only the booking ref (a bearer secret): they may ONLY cancel,
  // and may not edit notes or set any other status.
  const admin = await requireAdmin();
  if (admin) {
    if (!canAccessCourt(admin, String(booking.courtId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (body.status !== "CANCELLED" || body.notes !== undefined) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (body.status) booking.status = body.status;
  if (admin && body.notes !== undefined) booking.notes = body.notes;
  await booking.save();

  // Availability is derived from booking status, so cancelling a booking
  // automatically frees those hours — no slot bookkeeping required.
  return NextResponse.json({ booking: serialize(booking) });
});
