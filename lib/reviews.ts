import mongoose from "mongoose";
import Court from "@/models/Court";
import Review from "@/models/Review";

/**
 * Recompute a court's cached `rating` (1-decimal average) and `reviewCount`
 * from its reviews. Call after any review create/update/delete so the
 * denormalised fields on Court stay in sync with the source of truth.
 */
export async function recomputeCourtRating(courtId: string | mongoose.Types.ObjectId) {
  const _id = typeof courtId === "string" ? new mongoose.Types.ObjectId(courtId) : courtId;
  const [agg] = await Review.aggregate<{ avg: number; count: number }>([
    { $match: { courtId: _id } },
    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  const rating = agg ? Math.round(agg.avg * 10) / 10 : 0;
  const reviewCount = agg ? agg.count : 0;
  await Court.findByIdAndUpdate(_id, { rating, reviewCount });
  return { rating, reviewCount };
}
