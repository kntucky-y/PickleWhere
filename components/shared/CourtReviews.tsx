"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { ReviewDTO, ReviewDigestDTO } from "@/types";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";

function Stars({ value, className = "" }: { value: number; className?: string }) {
  const rounded = Math.round(value);
  return (
    <span className={`inline-flex items-center ${className}`} aria-label={`${value} out of 5`}>
      {[0, 1, 2, 3, 4].map((i) => (
        // Empty stars carry the "out of 5" scale, so they must stay visible: the
        // dark `outline-variant` is a border tint (1.5:1 on dark surfaces) and
        // disappears — `outline` keeps them ~4.8:1 without touching light mode.
        <Icon key={i} name="star" fill={i < rounded} className={i < rounded ? "text-court-green" : "text-outline-variant dark:text-outline"} />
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

function ReviewItem({ r }: { r: ReviewDTO }) {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5">
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="font-headline-md text-[16px] uppercase text-deep-ink">{r.playerName}</span>
        <span className="font-body-md text-xs text-on-surface-variant">{fmtDate(r.createdAt)}</span>
      </div>
      <Stars value={r.rating} className="text-[16px] mb-2" />
      {r.comment && <p className="font-body-md text-body-md text-on-surface-variant">{r.comment}</p>}
    </div>
  );
}

function ThemeList({
  title,
  icon,
  items,
  tone,
  seen,
  offset = 0,
}: {
  title: string;
  icon: string;
  items: string[];
  tone: "good" | "note";
  seen: boolean;
  offset?: number;
}) {
  return (
    <div>
      <h4 className="mb-2 font-label-bold text-label-bold uppercase text-on-surface-variant">{title}</h4>
      <ul className="flex flex-wrap gap-2">
        {items.map((item, i) => (
          <li
            key={item}
            style={{ animationDelay: `${150 + (offset + i) * 80}ms` }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border bg-surface-container-lowest px-3 py-1 font-body-md text-[14px] font-semibold",
              tone === "good" ? "border-court-green/30 text-court-green" : "border-outline-variant text-on-surface-variant",
              seen ? "animate-card-in" : "motion-safe:opacity-0"
            )}
          >
            <Icon name={icon} className="text-[16px]" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * "What players say": the AI summary of this court's reviews (Court.reviewDigest).
 * It sits below the fold, so it rises in when it scrolls into view rather than
 * animating unseen on load; under reduced motion it is simply there.
 */
function ReviewDigest({ digest }: { digest: ReviewDigestDTO }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        // Only opacity + transform move: a plain `transition` would also fade
        // the colours on a theme switch while the rest of the page flips at once.
        "mb-6 rounded-2xl border border-court-green/20 bg-lime-soft/60 p-5 md:p-6 transition-[opacity,transform] duration-700 ease-soft",
        seen ? "opacity-100 translate-y-0" : "motion-safe:opacity-0 motion-safe:translate-y-4"
      )}
    >
      <div className="mb-3 flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pickle-volt text-deep-ink-fixed">
          <Icon name="auto_awesome" className="text-[20px]" />
        </span>
        <h3 className="font-headline-md text-[18px] uppercase text-deep-ink">What players say</h3>
      </div>
      <p className="font-body-lg text-body-lg text-deep-ink">{digest.summary}</p>

      {(digest.pros.length > 0 || digest.cons.length > 0) && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {digest.pros.length > 0 && (
            <ThemeList title="Players like" icon="check" items={digest.pros} tone="good" seen={seen} />
          )}
          {digest.cons.length > 0 && (
            <ThemeList
              title="Worth knowing"
              icon="info"
              items={digest.cons}
              tone="note"
              seen={seen}
              offset={digest.pros.length}
            />
          )}
        </div>
      )}

      <p className="mt-5 font-body-md text-xs text-on-surface-variant">
        Summarised by AI from {digest.basedOn} reviews on {fmtDate(digest.generatedAt)}. It can get things wrong,
        so read the reviews below too.
      </p>
    </div>
  );
}

const PREVIEW_COUNT = 3;

export function CourtReviews({
  courtId,
  initialReviews,
  initialRating,
  initialCount,
  digest,
}: {
  courtId: string;
  initialReviews: ReviewDTO[];
  initialRating: number;
  initialCount: number;
  digest?: ReviewDigestDTO;
}) {
  const { data: session } = useSession();
  const player = session?.user?.userType === "player" ? session.user : null;

  const [reviews, setReviews] = useState<ReviewDTO[]>(initialReviews);
  const [rating, setRating] = useState(initialRating);
  const [count, setCount] = useState(initialCount);
  const [showAll, setShowAll] = useState(false);

  // Prefill from the player's existing review (so re-submitting edits it).
  const mine = useMemo(
    () => (player ? reviews.find((r) => r.playerId === player.id) : undefined),
    [reviews, player]
  );
  const [score, setScore] = useState<number>(mine?.rating ?? 0);
  const [hover, setHover] = useState<number>(0);
  const [comment, setComment] = useState<string>(mine?.comment ?? "");
  const [submitting, setSubmitting] = useState(false);

  // Lock body scroll + close the "see all" modal on Escape.
  useEffect(() => {
    if (!showAll) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShowAll(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [showAll]);

  async function submit() {
    if (score < 1) {
      toast.error("Please pick a star rating.");
      return;
    }
    if (!player) return;

    // Show the review in the list the instant it's posted; the rating/count
    // badge catches up from the server response a moment later. Snapshot the
    // list so a failed request can roll the optimistic entry back.
    const prevReviews = reviews;
    const optimistic: ReviewDTO = {
      _id: mine?._id ?? `temp-${Date.now()}`,
      courtId,
      playerId: player.id,
      playerName: player.name,
      rating: score,
      comment: comment.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    setReviews((prev) => [optimistic, ...prev.filter((r) => r._id !== optimistic._id)]);
    setSubmitting(true);
    try {
      const { data } = await axios.post("/api/reviews", { courtId, rating: score, comment: comment.trim() || undefined });
      const saved: ReviewDTO = data.review;
      setReviews((prev) => [saved, ...prev.filter((r) => r._id !== saved._id && r._id !== optimistic._id)]);
      setRating(data.rating);
      setCount(data.reviewCount);
      toast.success(mine ? "Your review was updated." : "Thanks for your review!");
    } catch (e: any) {
      setReviews(prevReviews);
      toast.error(e?.response?.data?.error ?? "Couldn't submit your review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const preview = reviews.slice(0, PREVIEW_COUNT);
  const extra = reviews.length - preview.length;

  // ---- "See all" popup: filter by star rating, sort within the result --------
  const [starFilter, setStarFilter] = useState<number | null>(null); // null = all
  const [sort, setSort] = useState<"recent" | "highest" | "lowest">("recent");

  /** How many reviews sit at each star value — drives the filter chip counts. */
  const starCounts = useMemo(() => {
    const c: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of reviews) if (c[r.rating] !== undefined) c[r.rating]++;
    return c;
  }, [reviews]);

  const shownReviews = useMemo(() => {
    const list = starFilter ? reviews.filter((r) => r.rating === starFilter) : [...reviews];
    // `reviews` already arrives newest-first, so "recent" needs no re-sort; the
    // rating sorts fall back to recency so equal scores keep a stable order.
    if (sort === "highest") list.sort((a, b) => b.rating - a.rating);
    if (sort === "lowest") list.sort((a, b) => a.rating - b.rating);
    return list;
  }, [reviews, starFilter, sort]);

  return (
    <section id="reviews" className="scroll-mt-24">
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

      {digest && <ReviewDigest digest={digest} />}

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
                  className={`text-[28px] ${(hover || score) >= n ? "text-court-green" : "text-outline-variant dark:text-outline"} transition-colors`}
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

      {/* Reviews list — preview of the first few, with a "see all" popup */}
      {reviews.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant py-4">
          No reviews yet — be the first to review this court.
        </p>
      ) : (
        <>
          <div className="space-y-4">
            {preview.map((r) => (
              <ReviewItem key={r._id} r={r} />
            ))}
          </div>
          {extra > 0 && (
            <button
              onClick={() => setShowAll(true)}
              className="mt-4 inline-flex items-center gap-2 font-button-text text-button-text uppercase rounded-full border border-deep-ink text-deep-ink px-6 py-2.5 hover:bg-surface-container transition-colors"
            >
              See all {reviews.length} reviews <Icon name="expand_more" className="text-base" />
            </button>
          )}
        </>
      )}

      {/* "See all reviews" popup — only the card scrolls, not the page */}
      {showAll && (
        <div
          className="fixed inset-0 z-50 bg-deep-ink-fixed/80 flex items-center justify-center p-4 sm:p-6"
          onClick={() => setShowAll(false)}
          role="dialog"
          aria-modal="true"
          aria-label="All reviews"
        >
          <div
            className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-lg w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-outline-variant">
              <div className="flex items-center gap-3">
                <h3 className="font-headline-md text-headline-md text-deep-ink uppercase">All Reviews</h3>
                <span className="flex items-center gap-1.5 font-label-bold text-label-bold uppercase text-court-green bg-lime-soft rounded-full px-3 py-1">
                  <Icon name="star" className="text-[14px]" fill /> {rating.toFixed(1)} · {count}
                </span>
              </div>
              <button
                onClick={() => setShowAll(false)}
                aria-label="Close"
                className="p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container hover:text-deep-ink transition-colors"
              >
                <Icon name="close" className="text-2xl" />
              </button>
            </div>
            {/* Filter + sort. Kept out of the scrolling area so the controls
                stay put while the list moves under them. */}
            <div className="border-b border-outline-variant px-6 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
                <button
                  onClick={() => setStarFilter(null)}
                  className={`font-label-bold text-label-bold uppercase rounded-full border px-3 py-1 transition-colors ${
                    starFilter === null
                      ? "bg-deep-ink-fixed text-white border-deep-ink"
                      : "bg-surface-container-lowest text-deep-ink border-outline-variant hover:bg-surface-container"
                  }`}
                >
                  All {reviews.length}
                </button>
                {[5, 4, 3, 2, 1].map((s) => {
                  const n = starCounts[s] ?? 0;
                  return (
                    <button
                      key={s}
                      onClick={() => setStarFilter(starFilter === s ? null : s)}
                      disabled={n === 0}
                      aria-label={`${s} star reviews`}
                      className={`inline-flex items-center gap-1 font-label-bold text-label-bold rounded-full border px-2.5 py-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                        starFilter === s
                          ? "bg-deep-ink-fixed text-white border-deep-ink"
                          : "bg-surface-container-lowest text-deep-ink border-outline-variant hover:bg-surface-container"
                      }`}
                    >
                      {s}
                      <Icon
                        name="star"
                        className={`text-[13px] ${starFilter === s ? "text-pickle-volt" : "text-court-green"}`}
                        fill
                      />
                      <span className="text-on-surface-variant">{n}</span>
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center gap-2 sm:flex-shrink-0">
                <span className="font-label-bold text-label-bold uppercase text-on-surface-variant">Sort</span>
                {/* appearance-none + our own chevron — the native arrow overlaps
                    the label text on a pill this narrow (matches the filter
                    selects on Find Courts). */}
                <div className="relative">
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as typeof sort)}
                    aria-label="Sort reviews"
                    className="appearance-none rounded-full border border-outline-variant bg-surface-container-lowest pl-4 pr-9 py-1.5 font-label-bold text-label-bold uppercase text-deep-ink outline-none focus:border-court-green cursor-pointer"
                  >
                    <option value="recent">Most recent</option>
                    <option value="highest">Highest rated</option>
                    <option value="lowest">Lowest rated</option>
                  </select>
                  <Icon
                    name="expand_more"
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-base text-on-surface-variant"
                  />
                </div>
              </label>
            </div>

            <div className="overflow-y-auto px-6 py-5 space-y-4">
              {shownReviews.length === 0 ? (
                <p className="font-body-md text-body-md text-on-surface-variant py-6 text-center">
                  No {starFilter}-star reviews yet.
                </p>
              ) : (
                shownReviews.map((r) => <ReviewItem key={r._id} r={r} />)
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
