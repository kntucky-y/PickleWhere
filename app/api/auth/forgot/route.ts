import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import OtpToken from "@/models/OtpToken";
import { createOtp } from "@/lib/otp";
import { sendPasswordOtp } from "@/lib/mailgun";
import { enforceRateLimit } from "@/lib/rateLimit";
import { apiHandler, parseJson } from "@/lib/apiError";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().email(),
  userType: z.enum(["player", "admin"]),
});

// POST /api/auth/forgot { email, userType } — email a reset code if the account
// exists. Always returns { ok:true } so we don't reveal which emails exist.
export const POST = apiHandler(async (req: NextRequest) => {
  // Throttle to stop email-bombing a victim and OTP brute-forcing.
  const limited = await enforceRateLimit(req, "forgot", { limit: 6, windowSec: 600 });
  if (limited) return limited;

  const parsed = schema.safeParse(await parseJson(req));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }
  const email = parsed.data.email.toLowerCase();
  const { userType } = parsed.data;

  await connectDB();
  const roleFilter = userType === "player" ? { role: "PLAYER" } : { role: { $in: ["ADMIN", "OWNER"] } };
  const exists = await User.exists({ email, isActive: true, ...roleFilter });

  if (exists) {
    const { code, hash, expiresAt } = createOtp();
    // Replace any prior pending code for this account.
    await OtpToken.findOneAndUpdate(
      { email, userType },
      { otpHash: hash, expiresAt, attempts: 0, usedAt: undefined },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await sendPasswordOtp({ to: email, code });
  }

  return NextResponse.json({ ok: true });
});
