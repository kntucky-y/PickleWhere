import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Payment from "@/models/Payment";
import Booking from "@/models/Booking";
import Court from "@/models/Court";
import User from "@/models/User";
import { uploadImage } from "@/lib/cloudinary";
import { serialize } from "@/lib/serialize";
import { requireAdmin } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rateLimit";
import { sendBookingReceived, sendOwnerNewBooking } from "@/lib/mailgun";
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

  // Emails are best-effort — don't fail the payment submission if they error.
  const court = await Court.findById(booking.courtId)
    .select("name adminId")
    .lean<{ name: string; adminId?: unknown }>();
  const dateStr = formatDate(booking.date);
  const timeStr = `${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`;

  // 1) The booker gets their booking details (pending verification).
  sendBookingReceived({
    to: booking.playerEmail,
    playerName: booking.playerName,
    courtName: court?.name ?? "your court",
    unitLabel: booking.unitLabel,
    date: dateStr,
    time: timeStr,
    amount: peso(booking.amount),
    bookingRef: booking.bookingRef,
  }).catch((err) => logError("payment-received-email", err, { bookingId }));

  // 2) The court OWNER is notified there's a new booking to verify.
  if (court?.adminId) {
    const owner = await User.findById(court.adminId).select("email").lean<{ email: string }>();
    if (owner?.email) {
      sendOwnerNewBooking({
        to: owner.email,
        courtName: court.name ?? "your court",
        playerName: booking.playerName,
        date: dateStr,
        time: timeStr,
        amount: peso(booking.amount),
        bookingRef: booking.bookingRef,
      }).catch((err) => logError("owner-new-booking-email", err, { bookingId }));
    }
  }

  // Surface the new proof in the operator's verification queue right away.
  revalidatePath("/admin/payments");
  revalidatePath("/admin");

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
