import mongoose, { Schema, Document } from "mongoose";

/**
 * A player's rating + comment for a court. `Court.rating` and `Court.reviewCount`
 * are DERIVED from these (recomputed in `lib/reviews.ts` on every write) — the
 * fields on Court are a denormalised cache for fast search/cards.
 *
 * A logged-in player may leave ONE review per court (enforced by the partial
 * unique index below). Seeded/historical reviews carry only `playerName` (no
 * `playerId`); the partial filter lets many of those coexist per court.
 */
export interface IReview extends Document {
  courtId: mongoose.Types.ObjectId;
  playerId?: mongoose.Types.ObjectId; // present for account reviews; absent for seeded
  playerName: string; // snapshot for display
  rating: number; // 1–5
  comment?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ReviewSchema = new Schema<IReview>(
  {
    courtId: { type: Schema.Types.ObjectId, ref: "Court", required: true },
    playerId: { type: Schema.Types.ObjectId, ref: "User" },
    playerName: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 600 },
  },
  { timestamps: true }
);

// Court review lists: newest first for a venue.
ReviewSchema.index({ courtId: 1, createdAt: -1 });
// One review per logged-in player per court. Partial so many playerId-less
// (seeded) reviews can coexist without violating uniqueness.
ReviewSchema.index(
  { courtId: 1, playerId: 1 },
  { unique: true, partialFilterExpression: { playerId: { $exists: true } } }
);

export default mongoose.models.Review ||
  mongoose.model<IReview>("Review", ReviewSchema);
