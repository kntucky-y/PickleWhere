import mongoose, { Schema, Document } from "mongoose";

/**
 * Fixed-window rate-limit counter, one document per (identifier, time bucket).
 * A TTL index drops each bucket shortly after its window ends, so the
 * collection self-cleans. Backed by the existing Atlas DB — no extra service —
 * and works across serverless instances (in-memory counters would not).
 */
export interface IRateLimit extends Document {
  key: string; // `${name}:${ip}[:extra]:${bucket}`
  count: number;
  expiresAt: Date;
}

const RateLimitSchema = new Schema<IRateLimit>({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});

// Auto-remove each bucket once its window has elapsed.
RateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.RateLimit ||
  mongoose.model<IRateLimit>("RateLimit", RateLimitSchema);
