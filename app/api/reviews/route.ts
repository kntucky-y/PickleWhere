import { NextRequest, NextResponse, after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Review from "@/models/Review";
import Court from "@/models/Court";
import { serialize } from "@/lib/serialize";
import { requirePlayer } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rateLimit";
import { recomputeCourtRating } from "@/lib/reviews";
import { apiHandler, parseJson } from "@/lib/apiError";
import { isGroqConfigured } from "@/lib/env";
import { refreshReviewDigest } from "@/lib/reviewDigest";
import { logError } from "@/lib/logger";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  courtId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(600).optional(),
});

// GET /api/reviews?courtId=  → public list of a court's reviews (newest first).
export const GET = apiHandler(async (req: NextRequest) => {
  const courtId = req.nextUrl.searchParams.get("courtId");
  if (!courtId) return NextResponse.json({ error: "courtId is required" }, { status: 400 });

  await connectDB();
  const reviews = await Review.find({ courtId }).sort({ createdAt: -1 }).limit(100).lean();
  return NextResponse.json({ reviews: serialize(reviews) });
});

// POST /api/reviews — a logged-in player leaves (or updates) ONE review per court.
export const POST = apiHandler(async (req: NextRequest) => {
  const limited = await enforceRateLimit(req, "review", { limit: 10, windowSec: 600 });
  if (limited) return limited;

  const player = await requirePlayer();
  if (!player) return NextResponse.json({ error: "Please log in to leave a review." }, { status: 401 });

  await connectDB();
  const parsed = createSchema.safeParse(await parseJson(req));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid review", details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const { courtId, rating, comment } = parsed.data;

  const court = await Court.findById(courtId).select("slug isActive").lean<{ slug: string; isActive: boolean }>();
  if (!court || !court.isActive) return NextResponse.json({ error: "Court not found" }, { status: 404 });

  // Upsert: one review per (court, player). Re-submitting edits the existing one.
  const review = await Review.findOneAndUpdate(
    { courtId, playerId: player.id },
    {
      $set: { rating, comment: comment ?? "", playerName: player.name || "Player" },
      $setOnInsert: { courtId, playerId: player.id },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  // Keep Court.rating / reviewCount in sync, then refresh the cached detail page.
  const { rating: avg, reviewCount } = await recomputeCourtRating(courtId);
  revalidatePath(`/courts/${court.slug}`);

  // Rewrite "What players say" once the response has gone out, so posting a
  // review never waits on the AI. Best-effort: a failure keeps the old summary.
  if (isGroqConfigured) {
    after(async () => {
      try {
        if ((await refreshReviewDigest(courtId)) !== "unchanged") revalidatePath(`/courts/${court.slug}`);
      } catch (err) {
        logError("review-digest", err, { courtId });
      }
    });
  }

  return NextResponse.json({ review: serialize(review), rating: avg, reviewCount }, { status: 201 });
});
