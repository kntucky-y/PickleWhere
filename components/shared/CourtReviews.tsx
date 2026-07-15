"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { ReviewDTO } from "@/types";
import { Icon } from "./Icon";

function Stars({ value, className = "" }: { value: number; className?: string }) {
  const rounded = Math.round(value);
  return (
    <span className={`inline-flex items-center ${className}`} aria-label={`${value} out of 5`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Icon key={i} name="star" fill={i < rounded} className={i < rounded ? "text-court-green" : "text-outline-variant"} />
      ))}
    </span>
  );
}

function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return "";
  }
}

export function CourtReviews({
  courtId,
  initialReviews,
  initialRating,
  initialCount,
}: {
  courtId: string;
  initialReviews: ReviewDTO[];
  initialRating: number;
  initialCount: number;
}) {
  const { data: session } = useSession();
  const player = session?.user?.userType === "player" ? session.user : null;

  const [reviews, setReviews] = useState<ReviewDTO[]>(initialReviews);
  const [rating, setRating] = useState(initialRating);
  const [count, setCount] = useState(initialCount);

  // Prefill from the player's existing review (so re-submitting edits it).
  const mine = useMemo(
    () => (player ? reviews.find((r) => r.playerId === player.id) : undefined),
    [reviews, player]
  );
  const [score, setScore] = useState<number>(mine?.rating ?? 0);
  const [hover, setHover] = useState<number>(0);
  const [comment, setComment] = useState<string>(mine?.comment ?? "");
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (score < 1) {
      toast.error("Please pick a star rating.");
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await axios.post("/api/reviews", { courtId, rating: score, comment: comment.trim() || undefined });
      const saved: ReviewDTO = data.review;
      setReviews((prev) => [saved, ...prev.filter((r) => r._id !== saved._id)]);
      setRating(data.rating);
      setCount(data.reviewCount);
      toast.success(mine ? "Your review was updated." : "Thanks for your review!");
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Couldn't submit your review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <div className="flex items-end justify-between border-b-2 border-court-green pb-2 mb-6 gap-4 flex-wrap">
        <h2 className="font-headline-md text-headline-md text-deep-ink uppercase">Reviews</h2>
        {count > 0 && (
          <div className="flex items-center gap-3">
            <span className="font-display-lg text-headline-md text-deep-ink leading-none">{rating.toFixed(1)}</span>
            <div className="flex flex-col">
              <Stars value={rating} className="text-[18px]" />
              <span className="font-body-md text-xs text-on-surface-variant">
                {count} review{count === 1 ? "" : "s"}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Write-a-review card */}
      {player ? (
        <div className="bg-surface-container-low border border-outline-variant rounded-2xl p-5 mb-6">
          <h3 className="font-label-bold text-label-bold uppercase text-deep-ink mb-3">
            {mine ? "Update your review" : "Rate this court"}
          </h3>
          <div className="flex items-center gap-1 mb-3" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n} star${n === 1 ? "" : "s"}`}
                onMouseEnter={() => setHover(n)}
                onClick={() => setScore(n)}
                className="p-0.5"
              >
                <Icon
                  name="star"
                  fill={(hover || score) >= n}
                  className={`text-[28px] ${(hover || score) >= n ? "text-court-green" : "text-outline-variant"} transition-colors`}
                />
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={600}
            rows={3}
            placeholder="Share how your game went — surface, staff, booking experience…"
            className="w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 font-body-md text-body-md text-deep-ink focus:border-court-green focus:ring-0 placeholder:text-on-surface-variant/60 resize-none"
          />
          <div className="flex justify-end mt-3">
            <button
              onClick={submit}
              disabled={submitting}
              className="inline-flex items-center gap-2 bg-pickle-volt text-deep-ink-fixed font-button-text text-button-text uppercase rounded-full px-6 py-2.5 shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors disabled:opacity-50"
            >
              {submitting ? "Submitting…" : mine ? "Update review" : "Post review"}
              <Icon name="arrow_forward" className="text-base" />
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-surface-container-low border border-outline-variant rounded-2xl p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Played here? Log in to share your experience.
          </p>
          <Link
            href="/account/login"
            className="inline-flex items-center gap-2 font-button-text text-button-text uppercase rounded-full border border-deep-ink text-deep-ink px-5 py-2 hover:bg-surface-container transition-colors self-start sm:self-auto"
          >
            <Icon name="person" className="text-base" /> Log in to review
          </Link>
        </div>
      )}

      {/* Reviews list */}
      {reviews.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant py-4">
          No reviews yet — be the first to review this court.
        </p>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <div key={r._id} className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5">
              <div className="flex items-center justify-between gap-3 mb-2">
                <span className="font-headline-md text-[16px] uppercase text-deep-ink">{r.playerName}</span>
                <span className="font-body-md text-xs text-on-surface-variant">{fmtDate(r.createdAt)}</span>
              </div>
              <Stars value={r.rating} className="text-[16px] mb-2" />
              {r.comment && <p className="font-body-md text-body-md text-on-surface-variant">{r.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
