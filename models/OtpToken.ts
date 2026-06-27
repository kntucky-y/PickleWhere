import mongoose, { Schema, Document } from "mongoose";

/**
 * One-time password-reset code. Only the SHA-256 hash of the 6-digit code is
 * stored; the code itself is emailed. Single-use, short-lived, attempt-capped.
 */
export type OtpUserType = "player" | "admin";

export interface IOtpToken extends Document {
  email: string;
  userType: OtpUserType;
  otpHash: string;
  expiresAt: Date;
  attempts: number;
  usedAt?: Date;
  createdAt: Date;
}

const OtpTokenSchema = new Schema<IOtpToken>(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    userType: { type: String, enum: ["player", "admin"], required: true },
    otpHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    usedAt: { type: Date },
  },
  { timestamps: true }
);

// One active reset per (email, role); a new request replaces the old one.
OtpTokenSchema.index({ email: 1, userType: 1 });
// Auto-remove documents shortly after they expire.
OtpTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.OtpToken ||
  mongoose.model<IOtpToken>("OtpToken", OtpTokenSchema);
