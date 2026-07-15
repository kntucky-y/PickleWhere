import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { connectDB } from "@/lib/db";
import Payment from "@/models/Payment";
import Booking from "@/models/Booking";
import Court from "@/models/Court";
import { serialize } from "@/lib/serialize";
import { sendBookingConfirmation, sendPaymentRejected } from "@/lib/mailgun";
import { formatDate, formatTime, peso } from "@/lib/utils";
import { requireAdmin, canAccessCourt } from "@/lib/session";
import { apiHandler, parseJson } from "@/lib/apiError";
import { logError } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async (
  _req: NextRequest,
  { params }: { params: { id: string } }
) => {
  await connectDB();
  const payment = await Payment.findById(params.id)
    .populate({ path: "bookingId", populate: { path: "courtId" } })
    .lean();
  if (!payment) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  return NextResponse.json({ payment: serialize(payment) });
});

// PATCH /api/payments/[id] { status: 'VERIFIED' | 'REJECTED', rejectionReason? }
// Drives the booking + slot side effects described in the data-flow doc (§12).
export const PATCH = apiHandler(async (
  req: NextRequest,
  { params }: { params: { id: string } }
) => {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // Payments are processed by the court OWNER, not the platform admin — admins
  // can monitor payments but must not verify/reject them.
  if (admin.role === "ADMIN") {
    return NextResponse.json(
      { error: "Payments are processed by the court owner, not the platform admin." },
      { status: 403 }
    );
  }

  await connectDB();
  const body = (await parseJson(req)) as {
    status?: string;
    rejectionReason?: string;
    verifiedBy?: string;
  };
  const payment = await Payment.findById(params.id);
  if (!payment) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  // Owners may only act on payments for their own court; admins on any court.
  if (!canAccessCourt(admin, String(payment.courtId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  body.verifiedBy = admin.id;

  const booking = await Booking.findById(payment.bookingId);
  const court = booking ? await Court.findById(booking.courtId).lean<{ name: string }>() : null;

  if (body.status === "VERIFIED" && payment.status !== "VERIFIED") {
    payment.status = "VERIFIED";
    payment.verifiedAt = new Date();
    if (body.verifiedBy) payment.verifiedBy = body.verifiedBy;
    await payment.save();

    if (booking) {
      // Confirming just sets the status — availability is derived from it.
      booking.status = "CONFIRMED";
      await booking.save();

      // Best-effort: the status is already saved, so a Mailgun outage must not
      // roll it back or fail the request.
      await sendBookingConfirmation({
        to: booking.playerEmail,
        playerName: booking.playerName,
        courtName: court?.name ?? "your court",
        date: formatDate(booking.date),
        time: `${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`,
        bookingRef: booking.bookingRef,
        amount: peso(booking.amount),
      }).catch((err) => logError("booking-confirmation-email", err, { bookingRef: booking.bookingRef }));
    }
  } else if (body.status === "REJECTED" && payment.status !== "REJECTED") {
    payment.status = "REJECTED";
    payment.rejectionReason = body.rejectionReason;
    await payment.save();

    if (booking) {
      // Release the held hours: a rejected payment cancels the pending booking.
      booking.status = "CANCELLED";
      await booking.save();

      await sendPaymentRejected({
        to: booking.playerEmail,
        playerName: booking.playerName,
        courtName: court?.name ?? "your court",
        bookingRef: booking.bookingRef,
        reason: body.rejectionReason,
      }).catch((err) => logError("payment-rejected-email", err, { bookingRef: booking.bookingRef }));
    }
  }

  // Invalidate the cached operator views that depend on booking/payment state.
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/payments");
  revalidatePath("/admin");

  return NextResponse.json({ payment: serialize(payment) });
});
