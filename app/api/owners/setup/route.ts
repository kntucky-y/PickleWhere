import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import PartnerApplication from "@/models/PartnerApplication";
import Admin from "@/models/Admin";
import Court from "@/models/Court";
import { hashToken } from "@/lib/invite";

export const dynamic = "force-dynamic";

/** A token is usable only while APPROVED, unused, and unexpired. */
function validQuery(hash: string) {
  return {
    inviteTokenHash: hash,
    status: "APPROVED",
    onboardedAt: { $exists: false },
    inviteExpiresAt: { $gt: new Date() },
  };
}

// GET /api/owners/setup?token=  → validate + return safe display fields (public).
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) return NextResponse.json({ valid: false }, { status: 400 });

  await connectDB();
  const app = await PartnerApplication.findOne(validQuery(hashToken(token)))
    .populate("courtId", "name")
    .lean<any>();
  if (!app) return NextResponse.json({ valid: false });

  return NextResponse.json({
    valid: true,
    email: app.email,
    contactName: app.contactName,
    venueName: app.venueName,
    courtName: app.courtId?.name ?? app.venueName,
  });
}

const postSchema = z.object({
  token: z.string().min(1),
  name: z.string().min(2),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

// POST /api/owners/setup  → consume the invite, create the OWNER account (public).
export async function POST(req: NextRequest) {
  const parsed = postSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  const { token, name, password } = parsed.data;

  await connectDB();
  const hash = hashToken(token);

  // Peek to validate + get the email/court before consuming.
  const candidate = await PartnerApplication.findOne(validQuery(hash)).lean<any>();
  if (!candidate) {
    return NextResponse.json({ error: "This setup link is invalid, expired, or already used." }, { status: 410 });
  }
  if (await Admin.findOne({ email: candidate.email.toLowerCase() })) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  // Atomically claim the invite so it can only be consumed once.
  const claimed = await PartnerApplication.findOneAndUpdate(
    validQuery(hash),
    { $set: { onboardedAt: new Date(), status: "ONBOARDED" } },
    { new: true }
  );
  if (!claimed) {
    return NextResponse.json({ error: "This setup link was just used." }, { status: 410 });
  }

  // Create the owner account and link it to the assigned court.
  const owner = await Admin.create({
    courtId: claimed.courtId,
    name,
    email: claimed.email.toLowerCase(),
    role: "OWNER",
    passwordHash: await bcrypt.hash(password, 10),
  });
  claimed.ownerId = owner._id;
  await claimed.save();

  if (claimed.courtId) {
    await Court.findByIdAndUpdate(claimed.courtId, { adminId: owner._id });
  }

  return NextResponse.json({ ok: true, email: owner.email });
}
