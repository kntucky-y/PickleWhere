import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Payment from "@/models/Payment";
import Booking from "@/models/Booking";
import Court from "@/models/Court";
import { uploadImage } from "@/lib/cloudinary";
import { serialize } from "@/lib/serialize";
import { requireAdmin } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rateLimit";
import { sendBookingReceived } from "@/lib/mailgun";
import { formatDate, formatTime, peso } from "@/lib/utils";
import { apiHandler, parseJson, ApiError } from "@/lib/apiError";
import { logError } from "@/lib/logger";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  bookingId: z.string(),
  gcashRef: z.string().min(4),
  // base64 data URI of the screenshot, or an already-hosted URL.
  screenshot: z.string().min(1),
});

// POST /api/payments — submit GCash proof for a booking (guest, no login).
export const POST = apiHandler(async (req: NextRequest) => {
  const limited = await enforceRateLimit(req, "payment", { limit: 15, windowSec: 600 });
  if (limited) return limited;

  await connectDB();
  const parsed = createSchema.safeParse(await parseJson(req));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payment", details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const { bookingId, gcashRef, screenshot } = parsed.data;

  const booking = await Booking.findById(bookingId);
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

  let screenshotUrl: string;
  try {
    screenshotUrl = await uploadImage(screenshot, "picklewhere/payments");
  } catch (err) {
    logError("payment-upload", err, { bookingId });
    throw new ApiError(502, "Couldn't upload your payment screenshot. Please try again.");
  }

  const payment = await Payment.create({
    bookingId: booking._id,
    courtId: booking.courtId,
    amount: booking.amount,
    gcashRef,
    screenshotUrl,
    status: "PENDING",
  });

  booking.paymentId = payment._id;
  await booking.save();

  // Now that they've paid, email the booker their details (pending verification).
  // Best-effort — don't fail the payment submission if the email errors.
  const court = await Court.findById(booking.courtId).select("name").lean<{ name: string }>();
  await sendBookingReceived({
    to: booking.playerEmail,
    playerName: booking.playerName,
    courtName: court?.name ?? "your court",
    unitLabel: booking.unitLabel,
    date: formatDate(booking.date),
    time: `${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`,
    amount: peso(booking.amount),
    bookingRef: booking.bookingRef,
  }).catch((err) => logError("payment-received-email", err, { bookingId }));

  return NextResponse.json({ payment: serialize(payment) }, { status: 201 });
});

// GET /api/payments?status=  → admin queue (scoped to the operator's court).
export const GET = apiHandler(async (req: NextRequest) => {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();
  const sp = req.nextUrl.searchParams;
  // Owners see only their court; platform admins see every court.
  const query: Record<string, any> = {};
  if (admin.role === "OWNER") query.courtId = admin.courtId;
  const status = sp.get("status");
  if (status) query.status = status;

  const payments = await Payment.find(query)
    .populate({ path: "bookingId", populate: { path: "courtId", select: "name slug" } })
    .sort({ createdAt: -1 })
    .lean();
  return NextResponse.json({ payments: serialize(payments) });
});
