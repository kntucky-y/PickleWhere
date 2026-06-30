import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import PartnerApplication from "@/models/PartnerApplication";
import User from "@/models/User";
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

  // A court owner may already be a registered player — upgrade that existing
  // account to OWNER in place rather than rejecting the invite. Platform admins
  // are the one role we never silently convert.
  const existing = await User.findOne({ email: candidate.email.toLowerCase() });
  if (existing && existing.role === "ADMIN") {
    return NextResponse.json(
      { error: "This email belongs to a platform admin account and can't be converted." },
      { status: 409 }
    );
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

  const passwordHash = await bcrypt.hash(password, 10);

  // Upgrade the player's existing account, or create a fresh owner account.
  let owner;
  if (existing) {
    existing.name = name;
    existing.passwordHash = passwordHash;
    existing.role = "OWNER";
    existing.courtId = claimed.courtId;
    existing.isActive = true;
    owner = await existing.save();
  } else {
    owner = await User.create({
      courtId: claimed.courtId,
      name,
      email: claimed.email.toLowerCase(),
      role: "OWNER",
      passwordHash,
    });
  }
  claimed.ownerId = owner._id;
  await claimed.save();

  if (claimed.courtId) {
    await Court.findByIdAndUpdate(claimed.courtId, { adminId: owner._id });
  }

  return NextResponse.json({ ok: true, email: owner.email });
}
