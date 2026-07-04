import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Payment from "@/models/Payment";
import Booking from "@/models/Booking";
import { uploadImage } from "@/lib/cloudinary";
import { serialize } from "@/lib/serialize";
import { requireAdmin } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  bookingId: z.string(),
  gcashRef: z.string().min(4),
  // base64 data URI of the screenshot, or an already-hosted URL.
  screenshot: z.string().min(1),
});

// POST /api/payments — submit GCash proof for a booking (guest, no login).
export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "payment", { limit: 15, windowSec: 600 });
  if (limited) return limited;

  await connectDB();
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payment", details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const { bookingId, gcashRef, screenshot } = parsed.data;

  const booking = await Booking.findById(bookingId);
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

  const screenshotUrl = await uploadImage(screenshot, "picklewhere/payments");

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

  return NextResponse.json({ payment: serialize(payment) }, { status: 201 });
}

// GET /api/payments?status=  → admin queue (scoped to the operator's court).
export async function GET(req: NextRequest) {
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
}
