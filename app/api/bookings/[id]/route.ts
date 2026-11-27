import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Booking from "@/models/Booking";
import Payment from "@/models/Payment";
import User from "@/models/User";
import { serialize } from "@/lib/serialize";
import { requireAdmin, canAccessCourt } from "@/lib/session";
import { apiHandler, parseJson } from "@/lib/apiError";
import { sendBookingCancelledByCourt, sendBookingCancelledReceipt, sendOwnerBookingCancelled } from "@/lib/mailgun";
import { formatDate, formatTime } from "@/lib/utils";
import { logError } from "@/lib/logger";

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
  { params }: { params: Promise<{ id: string }> }
) => {
  const { id } = await params;
  await connectDB();
  const booking = await findBooking(id);
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  return NextResponse.json({ booking: serialize(booking) });
});

// PATCH /api/bookings/[id] — update status (guest cancel, or admin confirm/cancel).
export const PATCH = apiHandler(async (
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const { id } = await params;
  await connectDB();
  const body = (await parseJson(req)) as { status?: string; notes?: string };
  const booking = await findBooking(id);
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
    // A booking's lifecycle belongs to the court OWNER — the same rule that keeps
    // payment verification out of a platform admin's hands. An admin may read a
    // booking, but may not cancel or otherwise change its status.
    if (admin.role === "ADMIN" && body.status) {
      return NextResponse.json(
        { error: "Only the court owner can change a booking's status." },
        { status: 403 }
      );
    }
    // findBooking() populates courtId, so this is a Court *document* — take its
    // _id. String()-ing the document produced a non-id string, which made
    // canAccessCourt always fail and 403'd every owner action on a booking.
    const courtId = (booking.courtId as any)?._id ?? booking.courtId;
    if (!canAccessCourt(admin, String(courtId))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (body.status !== "CANCELLED" || body.notes !== undefined) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const wasCancelled = booking.status === "CANCELLED";
  if (body.status) booking.status = body.status;
  if (admin && body.notes !== undefined) booking.notes = body.notes;
  await booking.save();

  // When a booking is cancelled: release any pending payment so it leaves the
  // owner's verification queue, and tell everyone affected. Availability is
  // derived from status, so the hours free up automatically. Only on the actual
  // change, so cancelling an already-cancelled booking can't send emails twice.
  if (body.status === "CANCELLED" && !wasCancelled) {
    const court = booking.courtId as unknown as {
      _id: unknown;
      name?: string;
      slug?: string;
      adminId?: unknown;
      contactPhone?: string;
      contactEmail?: string;
    };
    const cancelledByOwner = !!admin && admin.role === "OWNER";
    // Whether the player ever sent GCash — decides if the email mentions a refund.
    const paymentSent = Boolean(await Payment.exists({ bookingId: booking._id }));
    // Reject any pending payment for this booking (by bookingId, so it works even
    // if booking.paymentId was never linked) → it leaves the owner's queue.
    await Payment.updateMany(
      { bookingId: booking._id, status: "PENDING" },
      {
        $set: {
          status: "REJECTED",
          rejectionReason: cancelledByOwner ? "Booking cancelled by the court." : "Booking cancelled by the player.",
        },
      }
    );

    const courtName = court?.name ?? "the court";
    const details = {
      to: booking.playerEmail,
      playerName: booking.playerName,
      courtName,
      date: formatDate(booking.date),
      time: `${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`,
      bookingRef: booking.bookingRef,
      paymentSent,
      contactPhone: court?.contactPhone || undefined,
      contactEmail: court?.contactEmail || undefined,
    };
    const log = (scope: string) => (err: unknown) => logError(scope, err, { bookingRef: booking.bookingRef });

    if (cancelledByOwner) {
      // The player has to hear it from somewhere — this used to send nothing.
      sendBookingCancelledByCourt({ ...details, courtSlug: court?.slug }).catch(log("player-court-cancel-email"));
    } else {
      // The player cancelled: a receipt for them, and the owner is told.
      sendBookingCancelledReceipt(details).catch(log("player-cancel-receipt-email"));
      if (court?.adminId) {
        const owner = await User.findById(court.adminId).select("email").lean<{ email: string }>();
        if (owner?.email) {
          sendOwnerBookingCancelled({
            to: owner.email,
            courtName,
            playerName: booking.playerName,
            date: details.date,
            time: details.time,
            bookingRef: booking.bookingRef,
          }).catch(log("owner-cancel-email"));
        }
      }
    }
    revalidatePath("/admin/payments");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin");
  }

  return NextResponse.json({ booking: serialize(booking) });
});
