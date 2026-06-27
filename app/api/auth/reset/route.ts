import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Player from "@/models/Player";
import Admin from "@/models/Admin";
import OtpToken from "@/models/OtpToken";
import { hashOtp, OTP_MAX_ATTEMPTS } from "@/lib/otp";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().email(),
  userType: z.enum(["player", "admin"]),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});

// POST /api/auth/reset — verify the OTP and set a new password.
export async function POST(req: NextRequest) {
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 }
    );
  }
  const email = parsed.data.email.toLowerCase();
  const { userType, code, newPassword } = parsed.data;

  await connectDB();
  const token = await OtpToken.findOne({ email, userType });
  if (!token || token.usedAt || token.expiresAt < new Date()) {
    return NextResponse.json({ error: "This code is invalid or has expired. Request a new one." }, { status: 410 });
  }
  if (token.attempts >= OTP_MAX_ATTEMPTS) {
    return NextResponse.json({ error: "Too many attempts. Request a new code." }, { status: 429 });
  }
  if (token.otpHash !== hashOtp(code)) {
    token.attempts += 1;
    await token.save();
    return NextResponse.json({ error: "Incorrect code. Please try again." }, { status: 401 });
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const updated =
    userType === "player"
      ? await Player.findOneAndUpdate({ email }, { passwordHash })
      : await Admin.findOneAndUpdate({ email, isActive: true }, { passwordHash });
  if (!updated) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  token.usedAt = new Date();
  await token.save();
  return NextResponse.json({ ok: true });
}
