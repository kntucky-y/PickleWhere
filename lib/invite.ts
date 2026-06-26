import crypto from "crypto";

/** One-time owner-setup invites: 7-day expiry, single use. */
export const INVITE_TTL_DAYS = 7;

/** SHA-256 hash of a raw token — only the hash is persisted. */
export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

/** Create a fresh invite: the raw token goes in the email, the hash to the DB. */
export function createInviteToken(): { raw: string; hash: string; expiresAt: Date } {
  const raw = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
  return { raw, hash: hashToken(raw), expiresAt };
}
