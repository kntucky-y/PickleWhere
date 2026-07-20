import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { optionalPhoneSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rateLimit";
import { requirePlayer } from "@/lib/session";
import { serialize } from "@/lib/serialize";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  name: z.string().min(2, "Enter your full name"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters"),
  phone: optionalPhoneSchema,
});

// Self-service profile edit. Only name/phone — never email, role or password
// (email is the account key; password has its own reset flow).
const profileSchema = z.object({
  name: z.string().min(2, "Enter your full name"),
  phone: optionalPhoneSchema,
});

// POST /api/players — register an optional player account.
export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "register", { limit: 6, windowSec: 600 });
  if (limited) return limited;

  await connectDB();
  const parsed = registerSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  const { name, email, password, phone } = parsed.data;

  // One account per email, whatever the role. An owner/admin who already has an
  // account doesn't need a second one — the player login accepts theirs.
  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) {
    return NextResponse.json(
      { error: "That email already has an account — sign in instead." },
      { status: 409 }
    );
  }

  await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash: await bcrypt.hash(password, 10),
    phone,
    role: "PLAYER",
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}

// PATCH /api/players — the signed-in player updates their own profile.
// Scoped to the session user, so one player can never edit another's.
export async function PATCH(req: NextRequest) {
  const player = await requirePlayer();
  if (!player) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limited = await enforceRateLimit(req, "profile", { limit: 20, windowSec: 600 }, player.id);
  if (limited) return limited;

  await connectDB();
  const parsed = profileSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }

  // Scope by id only. An OWNER/ADMIN can also sign in at the player portal, so
  // requiring role:"PLAYER" here made "save profile" fail with "Account not
  // found" for exactly those people. The id comes from the session, so this is
  // still strictly self-service — nobody can edit another account.
  const updated = await User.findOneAndUpdate(
    { _id: player.id, isArchived: { $ne: true } },
    { name: parsed.data.name, phone: parsed.data.phone ?? "" },
    { new: true }
  ).select("name email phone");
  if (!updated) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  return NextResponse.json({ player: serialize(updated) });
}
