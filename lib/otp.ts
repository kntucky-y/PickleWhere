import crypto from "crypto";

/** Password-reset OTP: 6 digits, 10-minute TTL, max 5 attempts. */
export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;

export function hashOtp(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

/** Create a fresh 6-digit code: the code is emailed, the hash is persisted. */
export function createOtp(): { code: string; hash: string; expiresAt: Date } {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);
  return { code, hash: hashOtp(code), expiresAt };
}
