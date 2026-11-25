import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { connectDB } from "@/lib/db";
import Payment from "@/models/Payment";
import Booking from "@/models/Booking";
import Court from "@/models/Court";
import { serialize } from "@/lib/serialize";
import { sendBookingConfirmation, sendPaymentRejected, sendSlotTaken } from "@/lib/mailgun";
import { formatDate, formatTime, peso } from "@/lib/utils";
import { requireAdmin, canAccessCourt } from "@/lib/session";
import { apiHandler, parseJson } from "@/lib/apiError";
import { logError } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async (
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const { id } = await params;
  // A payment carries the booker's PII (name/email/phone via the populated
  // booking), so this must be operator-scoped — never an open lookup by id.
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();
  const payment = await Payment.findById(id)
    .populate({ path: "bookingId", populate: { path: "courtId" } })
    .lean<{ courtId: unknown }>();
  if (!payment) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  // Owners only for their own court; platform admins for any court.
  if (!canAccessCourt(admin, String(payment.courtId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({ payment: serialize(payment) });
});

// PATCH /api/payments/[id] { status: 'VERIFIED' | 'REJECTED', rejectionReason? }
// Drives the booking + slot side effects described in the data-flow doc (§12).
export const PATCH = apiHandler(async (
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const { id } = await params;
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
  const payment = await Payment.findById(id);
  if (!payment) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  // Owners may only act on payments for their own court; admins on any court.
  if (!canAccessCourt(admin, String(payment.courtId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  body.verifiedBy = admin.id;

  const booking = await Booking.findById(payment.bookingId);
  const court = booking ? await Court.findById(booking.courtId).lean<{ name: string }>() : null;

  if (body.status === "VERIFIED" && payment.status !== "VERIFIED") {
    if (booking) {
      // First-come, first-verified: confirm this booking so it OWNS the slot.
      // Guard against another booking already holding an overlapping slot; the
      // unique index also blocks an exact-start race at save() below.
      const clash = await Booking.findOne({
        _id: { $ne: booking._id },
        unitId: booking.unitId,
        date: booking.date,
        status: { $in: ["CONFIRMED", "COMPLETED"] },
        startTime: { $lt: booking.endTime },
        endTime: { $gt: booking.startTime },
      }).lean();
      if (clash) {
        return NextResponse.json(
          { error: "This slot has already been confirmed for another booking." },
          { status: 409 }
        );
      }

      booking.status = "CONFIRMED";
      try {
        await booking.save();
      } catch (err) {
        if ((err as { code?: number })?.code === 11000) {
          return NextResponse.json(
            { error: "This slot has already been confirmed for another booking." },
            { status: 409 }
          );
        }
        throw err;
      }
    }

    payment.status = "VERIFIED";
    payment.verifiedAt = new Date();
    if (body.verifiedBy) payment.verifiedBy = body.verifiedBy;
    await payment.save();

    if (booking) {
      // Release every OTHER pending booking that overlaps this now-confirmed slot
      // (they lost the race) and let those players know — best-effort emails.
      const losers = await Booking.find({
        _id: { $ne: booking._id },
        unitId: booking.unitId,
        date: booking.date,
        status: "PENDING",
        startTime: { $lt: booking.endTime },
        endTime: { $gt: booking.startTime },
      });
      for (const l of losers) {
        l.status = "CANCELLED";
        await l.save();
        await Payment.updateMany(
          { bookingId: l._id, status: "PENDING" },
          { $set: { status: "REJECTED", rejectionReason: "Slot taken by an earlier confirmed booking." } }
        );
        sendSlotTaken({
          to: l.playerEmail,
          playerName: l.playerName,
          courtName: court?.name ?? "your court",
          date: formatDate(l.date),
          time: `${formatTime(l.startTime)} – ${formatTime(l.endTime)}`,
          bookingRef: l.bookingRef,
        }).catch((err) => logError("slot-taken-email", err, { bookingRef: l.bookingRef }));
      }

      // Winner confirmation — best-effort so a Mailgun outage can't fail this.
      sendBookingConfirmation({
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
