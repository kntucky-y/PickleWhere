import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import OtpToken from "@/models/OtpToken";
import { hashOtp, OTP_MAX_ATTEMPTS } from "@/lib/otp";
import { enforceRateLimit } from "@/lib/rateLimit";
import { apiHandler, parseJson } from "@/lib/apiError";
import { sendPasswordChanged } from "@/lib/mailgun";
import { logError } from "@/lib/logger";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().email(),
  userType: z.enum(["player", "admin"]),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
});

// POST /api/auth/reset — verify the OTP and set a new password.
export const POST = apiHandler(async (req: NextRequest) => {
  const limited = await enforceRateLimit(req, "reset", { limit: 12, windowSec: 600 });
  if (limited) return limited;

  const parsed = schema.safeParse(await parseJson(req));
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
  // Mirror the login providers exactly: the PLAYER portal accepts any account
  // (an owner/admin books courts too), the operator portal only ADMIN|OWNER.
  // Player login also doesn't require isActive — a suspended operator can still
  // play — so the player reset must not either, or they'd be unable to recover.
  const scope =
    userType === "player"
      ? { isArchived: { $ne: true } }
      : { role: { $in: ["ADMIN", "OWNER"] }, isActive: true, isArchived: { $ne: true } };
  const updated = await User.findOneAndUpdate({ email, ...scope }, { passwordHash });
  if (!updated) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  token.usedAt = new Date();
  await token.save();
  // A security notice, so the owner of the inbox hears about a reset they didn't ask for.
  sendPasswordChanged({ to: email, portal: userType }).catch((err) => logError("password-changed-email", err));
  return NextResponse.json({ ok: true });
});
