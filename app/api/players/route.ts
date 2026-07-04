import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { optionalPhoneSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  name: z.string().min(2, "Enter your full name"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters"),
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

  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) return NextResponse.json({ error: "Email already registered" }, { status: 409 });

  await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash: await bcrypt.hash(password, 10),
    phone,
    role: "PLAYER",
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
