import { createHash } from "crypto";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { connectDB } from "./db";
import { isGroqConfigured } from "./env";
import { AiUnavailableError, groqJson } from "./groq";
import { logError } from "./logger";
import { rateLimit } from "./rateLimit";
import { clean } from "./reviewDigest";
import { formatTime, todayStr } from "./utils";
import AiBriefing from "@/models/AiBriefing";
import Booking from "@/models/Booking";
import Court from "@/models/Court";
import PartnerApplication from "@/models/PartnerApplication";
import Payment from "@/models/Payment";
import Review from "@/models/Review";

/**
 * "Today at a glance" on the operator dashboards: what needs the reader and
 * what's new, each row linking to the page where it's handled.
 *
 * The facts are counted and worded here, from the database, scoped to the
 * signed-in operator. The AI writes only the headline and the order of the rows:
 * it gets counts, waiting times, court labels and game times — never a name,
 * contact detail, booking or GCash reference — and answers with the keys it was
 * given. The rows themselves (wording, counts, links) never come from the model.
 * When it was allowed to reword rows, it merged two facts into a wrong
 * instruction about which slot to approve, which is not a risk worth taking on
 * a payments screen.
 *
 * The page never waits on the AI. It shows the plain headline at once and asks
 * for a new one after the response (`refresh`, run in `after()`); the
 * dashboard's AutoRefresh picks it up on its next poll.
 */

export type BriefingGroup = "action" | "update";

export type BriefingItem = {
  key: string;
  group: BriefingGroup;
  /** Shown as a pill; null for a single warning that isn't a count. */
  count: number | null;
  text: string;
  href: string;
  cta: string;
};

export type Briefing = {
  headline: string;
  items: BriefingItem[];
  /** When the AI wrote the headline and order (ISO), or null for the plain version. */
  aiAt: string | null;
};

export type BriefingUser = { id: string; role: string; courtId?: string };

/** A fact as counted. `note` is the plain wording and also what the AI is given. */
type Fact = Omit<BriefingItem, "text"> & { note: string };

type CachedBriefing = {
  sourceHash: string;
  headline: string;
  order?: string[];
  generatedAt: Date;
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

// Rewrites per scope: one every two minutes at most (the dashboard polls every
// 15s), and a daily cap, so a busy court can't spend the free tier on wording.
const BURST = { limit: 1, windowSec: 120 };
const DAILY = { limit: 40, windowSec: 86_400 };

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/**
 * A waiting time in coarse words. The cache is keyed on the wording, so it
 * changes when the bucket does, not every minute.
 */
function waited(since: Date, now: number): string {
  const h = (now - since.getTime()) / HOUR;
  if (h < 1) return "under an hour";
  if (h < 6) return "a few hours";
  if (h < 24) return "most of a day";
  const d = Math.floor(h / 24);
  if (d >= 30) return "over a month";
  return d === 1 ? "over a day" : `${d} days`;
}

/** Date maths on YYYY-MM-DD in UTC, so the server's own zone can't shift a day. */
function utcDay(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function dayLabel(date: string, today: string): string {
  const ahead = Math.round((utcDay(date) - utcDay(today)) / DAY);
  if (ahead === 0) return "today";
  if (ahead === 1) return "tomorrow";
  return new Date(utcDay(date)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** "HH:mm" → minutes after midnight. A "00:00" end means midnight, the end of the day. */
function minutes(hhmm: string, isEnd = false): number {
  const [h, m] = hhmm.split(":").map(Number);
  const total = h * 60 + m;
  return isEnd && total === 0 ? 24 * 60 : total;
}

/** Minutes after midnight right now in Cebu. */
function nowMinutes(): number {
  const hhmm = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Manila",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
  return minutes(hhmm);
}

type Slot = { unitId: unknown; unitLabel?: string; date: string; startTime: string; endTime: string };

const overlaps = (a: Slot, b: Slot) =>
  String(a.unitId) === String(b.unitId) &&
  a.date === b.date &&
  minutes(a.startTime) < minutes(b.endTime, true) &&
  minutes(b.startTime) < minutes(a.endTime, true);

type OwnedCourt = {
  _id: unknown;
  slug: string;
  isBookable: boolean;
  paymentMethods?: unknown[];
  gcashNumber?: string;
};

async function courtFacts(court: OwnedCourt): Promise<Fact[]> {
  const courtId = court._id;
  const now = Date.now();
  const today = todayStr();
  const nowMin = nowMinutes();
  const since = new Date(now - DAY);

  const [pending, confirmed, recent, cancelled, reviews] = await Promise.all([
    Payment.find({ courtId, status: "PENDING" })
      .select("createdAt bookingId")
      .populate("bookingId", "unitId unitLabel date startTime endTime status")
      .lean<{ createdAt: Date; bookingId: (Slot & { status: string }) | null }[]>(),
    Booking.find({ courtId, status: "CONFIRMED", date: { $lte: today } })
      .select("date startTime endTime")
      .lean<{ date: string; startTime: string; endTime: string }[]>(),
    Booking.find({ courtId, createdAt: { $gte: since }, status: { $ne: "CANCELLED" } })
      .select("status paymentId")
      .lean<{ status: string; paymentId?: unknown }[]>(),
    Booking.countDocuments({ courtId, status: "CANCELLED", updatedAt: { $gte: since } }),
    Review.find({ courtId, createdAt: { $gte: new Date(now - 7 * DAY) } })
      .select("rating")
      .lean<{ rating: number }[]>(),
  ]);

  const facts: Fact[] = [];

  // A payment only matters while its booking is still waiting on it.
  const toReview = pending.filter((p) => p.bookingId?.status === "PENDING");
  if (toReview.length) {
    const slots = toReview.map((p) => p.bookingId as Slot);
    const oldest = toReview.reduce((min, p) => (p.createdAt < min ? p.createdAt : min), toReview[0].createdAt);
    const played = (s: Slot) => s.date < today || (s.date === today && minutes(s.endTime, true) <= nowMin);
    const ahead = slots
      .filter((s) => !played(s))
      .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
    // Name the earliest clash outright: told only "some clash", the AI once
    // pinned the clash on a different game's time.
    const clash = ahead.find((a) => ahead.some((b) => b !== a && overlaps(a, b)));
    const clashing = clash ? ahead.filter((s) => s === clash || overlaps(clash, s)).length : 0;
    const past = slots.length - ahead.length;
    const at = (s: Slot) => `${dayLabel(s.date, today)} at ${formatTime(s.startTime)}`;

    let note = `${plural(toReview.length, "payment")} to review; the oldest has waited ${waited(oldest, now)}.`;
    if (ahead[0]) note += ` The next game among them is ${at(ahead[0])}.`;
    if (clash) {
      note += ` ${clashing} players want ${clash.unitLabel ?? "the same court"} ${at(clash)}; approving one cancels the others.`;
    }
    if (past) note += ` ${past} ${past === 1 ? "is" : "are"} for a game that has already passed.`;
    facts.push({
      key: "paymentsToReview",
      group: "action",
      count: toReview.length,
      note,
      href: "/admin/bookings",
      cta: "Review payments",
    });
  }

  const hasPaymentMethod = (court.paymentMethods?.length ?? 0) > 0 || Boolean(court.gcashNumber);
  if (court.isBookable && !hasPaymentMethod) {
    facts.push({
      key: "noPaymentMethod",
      group: "action",
      count: null,
      note: "Online booking is on, but players have no way to pay you yet. Add a payment method.",
      href: "/admin/courts",
      cta: "Add a payment method",
    });
  }

  const ended = confirmed.filter(
    (b) => b.date < today || (b.date === today && minutes(b.endTime, true) <= nowMin)
  );
  if (ended.length) {
    facts.push({
      key: "gamesToMarkPlayed",
      group: "action",
      count: ended.length,
      note: `${plural(ended.length, "confirmed game")} ${ended.length === 1 ? "has" : "have"} ended. Mark ${
        ended.length === 1 ? "it" : "them"
      } as played to keep your records tidy.`,
      href: "/admin/bookings",
      cta: "Mark as played",
    });
  }

  const later = confirmed
    .filter((b) => b.date === today && minutes(b.startTime) >= nowMin)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  if (later.length) {
    facts.push({
      key: "gamesToday",
      group: "update",
      count: later.length,
      note: `${plural(later.length, "game")} still to play today; the next starts at ${formatTime(later[0].startTime)}.`,
      href: "/admin/bookings",
      cta: "See today's bookings",
    });
  }

  if (recent.length) {
    const unpaid = recent.filter((b) => b.status === "PENDING" && !b.paymentId).length;
    facts.push({
      key: "newBookings",
      group: "update",
      count: recent.length,
      note:
        `${plural(recent.length, "new booking")} in the last day` +
        (unpaid ? `; ${unpaid} ${unpaid === 1 ? "is" : "are"} still waiting for the player to pay.` : "."),
      href: "/admin/bookings",
      cta: "See bookings",
    });
  }

  if (cancelled) {
    facts.push({
      key: "cancellations",
      group: "update",
      count: cancelled,
      note: `${plural(cancelled, "booking")} cancelled in the last day.`,
      href: "/admin/bookings",
      cta: "See bookings",
    });
  }

  if (reviews.length) {
    const avg = reviews.reduce((n, r) => n + r.rating, 0) / reviews.length;
    facts.push({
      key: "newReviews",
      group: "update",
      count: reviews.length,
      note: `${plural(reviews.length, "new review")} this week, averaging ${avg.toFixed(1)} stars.`,
      href: `/courts/${court.slug}#reviews`,
      cta: "Read reviews",
    });
  }

  return facts;
}

async function platformFacts(): Promise<Fact[]> {
  const now = Date.now();
  const today = todayStr();
  const since = new Date(now - DAY);
  const live = { isArchived: { $ne: true } };

  const [newApps, contacted, expiredInvites, joined, stale, recent, gamesToday] = await Promise.all([
    PartnerApplication.find({ ...live, status: "PENDING" }).select("createdAt").lean<{ createdAt: Date }[]>(),
    PartnerApplication.countDocuments({ ...live, status: "CONTACTED" }),
    PartnerApplication.countDocuments({ ...live, status: "APPROVED", inviteExpiresAt: { $lt: new Date(now) } }),
    PartnerApplication.countDocuments({ ...live, status: "ONBOARDED", onboardedAt: { $gte: new Date(now - 7 * DAY) } }),
    Payment.find({ status: "PENDING", createdAt: { $lt: since } }).select("courtId").lean<{ courtId: unknown }[]>(),
    Booking.countDocuments({ createdAt: { $gte: since }, status: { $ne: "CANCELLED" } }),
    Booking.countDocuments({ status: "CONFIRMED", date: today }),
  ]);

  const facts: Fact[] = [];

  if (newApps.length) {
    const oldest = newApps.reduce((min, a) => (a.createdAt < min ? a.createdAt : min), newApps[0].createdAt);
    facts.push({
      key: "newApplications",
      group: "action",
      count: newApps.length,
      note: `${plural(newApps.length, "new court application")}; the oldest has waited ${waited(oldest, now)}.`,
      href: "/admin/applications",
      cta: "Review applications",
    });
  }
  if (contacted) {
    facts.push({
      key: "contactedApplications",
      group: "action",
      count: contacted,
      note: `${plural(contacted, "application")} you've contacted still ${contacted === 1 ? "needs" : "need"} a decision.`,
      href: "/admin/applications",
      cta: "Open applications",
    });
  }
  if (expiredInvites) {
    facts.push({
      key: "expiredInvites",
      group: "action",
      count: expiredInvites,
      note: `${plural(expiredInvites, "owner invite")} expired before the owner set up their account. Send a new one.`,
      href: "/admin/applications",
      cta: "Open applications",
    });
  }
  if (stale.length) {
    const courts = new Set(stale.map((p) => String(p.courtId))).size;
    facts.push({
      key: "slowPayments",
      group: "action",
      count: stale.length,
      note: `${plural(stale.length, "payment")} at ${plural(courts, "court")} ${
        stale.length === 1 ? "has" : "have"
      } waited over a day for the owner to review; they may need a nudge.`,
      href: "/admin/payments",
      cta: "See payments",
    });
  }
  if (gamesToday) {
    facts.push({
      key: "gamesToday",
      group: "update",
      count: gamesToday,
      note: `${plural(gamesToday, "confirmed game")} across the platform today.`,
      href: "/admin/bookings",
      cta: "See bookings",
    });
  }
  if (recent) {
    facts.push({
      key: "newBookings",
      group: "update",
      count: recent,
      note: `${plural(recent, "new booking")} across the platform in the last day.`,
      href: "/admin/bookings",
      cta: "See bookings",
    });
  }
  if (joined) {
    facts.push({
      key: "newOwners",
      group: "update",
      count: joined,
      note: `${plural(joined, "new court owner")} joined this week.`,
      href: "/admin/owners",
      cta: "See owners",
    });
  }

  return facts;
}

/**
 * Which briefing the signed-in operator gets. Owners are checked against
 * `Court.adminId` — real ownership — rather than trusting the session's court
 * alone. Nothing here takes a scope from the client.
 */
async function factsFor(
  user: BriefingUser
): Promise<{ scope: string; audience: string; facts: Fact[] } | null> {
  if (user.role === "ADMIN") {
    return {
      scope: "platform",
      audience: "platform admin who vets new courts and looks after the court owners",
      facts: await platformFacts(),
    };
  }
  if (user.role !== "OWNER" || !isValidObjectId(user.courtId) || !isValidObjectId(user.id)) return null;
  const court = await Court.findOne({ _id: user.courtId, adminId: user.id })
    .select("slug isBookable paymentMethods gcashNumber")
    .lean<OwnedCourt>();
  if (!court) return null;
  return {
    scope: `court:${String(court._id)}`,
    audience: "court owner who verifies players' payments and runs the venue",
    facts: await courtFacts(court),
  };
}

const groupOrder = (f: { group: BriefingGroup }) => (f.group === "action" ? 0 : 1);

function toItem({ note, ...fact }: Fact): BriefingItem {
  return { ...fact, text: note };
}

function plainBriefing(facts: Fact[]): Briefing {
  const actions = facts.filter((f) => f.group === "action").length;
  const headline = actions
    ? `${plural(actions, "thing")} ${actions === 1 ? "needs" : "need"} you right now.`
    : facts.length
      ? "Nothing needs you right now. Here's what's new."
      : "You're all caught up. Nothing new since yesterday.";
  return {
    headline,
    items: [...facts].sort((a, b) => groupOrder(a) - groupOrder(b)).map((f) => toItem(f)),
    aiAt: null,
  };
}

/** The AI's headline and row order over the live facts; rows it left out keep their place at the end. */
function withAiHeadline(facts: Fact[], cached: CachedBriefing): Briefing {
  const rank = new Map((cached.order ?? []).map((key, i) => [key, i]));
  const at = (f: Fact) => rank.get(f.key) ?? Number.MAX_SAFE_INTEGER;
  return {
    headline: cached.headline,
    items: [...facts].sort((a, b) => groupOrder(a) - groupOrder(b) || at(a) - at(b)).map(toItem),
    aiAt: new Date(cached.generatedAt).toISOString(),
  };
}

/**
 * Every number and clock time in the headline must appear in the facts it was
 * given. Catches an invented count or time; the notes name their own times so a
 * correct headline can always quote them.
 */
function quotesOnlyFacts(headline: string, input: AiInput): boolean {
  const source = input.map((f) => `${f.count ?? ""} ${f.note}`).join(" ");
  const tokens = headline.match(/\d{1,2}:\d{2}\s?[AP]M|\d+(\.\d+)?/gi) ?? [];
  return tokens.every((t) => source.includes(t));
}

const SYSTEM = (audience: string) => `You write the headline of the "Today at a glance" card on a pickleball court booking dashboard in Metro Cebu, read by a ${audience}, and decide the order of the rows under it.
The facts JSON lists what is going on. Each fact has a key, a group ("action" needs the reader; "update" is news or today's plan), a count and a note. The rows already show each note word for word.
- headline: one plain sentence, at most 18 words, telling the reader what to do first and why it can't wait (the game starting soonest, players wanting the same slot, a long wait). If nothing needs them, sum up the news instead. Don't just repeat a note. Quote any number or time exactly as its note gives it, and never combine details from different facts or sentences. No names, links or advice the notes don't give. Calm and friendly, no exclamation marks.
- order: every key exactly once, most time-sensitive first (a game starting soon, players wanting the same slot, a long wait).`;

const replySchema = (keys: string[]) => ({
  type: "object",
  additionalProperties: false,
  required: ["headline", "order"],
  properties: {
    headline: { type: "string" },
    order: { type: "array", items: { type: "string", enum: keys } },
  },
});

const replyParser = z.object({
  headline: z.string(),
  order: z.array(z.string()).max(20),
});

type AiInput = { key: string; group: BriefingGroup; count: number | null; note: string }[];

async function writeBriefing(scope: string, audience: string, input: AiInput, sourceHash: string) {
  try {
    // Checked in turn so the daily counter only counts attempts that got past the burst limit.
    if (!(await rateLimit(`ai-briefing:${scope}`, BURST)).ok) return;
    if (!(await rateLimit(`ai-briefing-day:${scope}`, DAILY)).ok) return;

    const keys = input.map((f) => f.key);
    const reply = await groqJson({
      task: "operator_briefing",
      system: SYSTEM(audience),
      user: JSON.stringify({ facts: input }),
      schema: replySchema(keys),
      parse: replyParser,
      maxTokens: 500,
      // Runs after the response has gone out, so it can afford to wait.
      timeoutMs: 12_000,
    });

    const headline = clean(reply.headline, 160);
    if (headline.length < 8 || !quotesOnlyFacts(headline, input)) throw new AiUnavailableError("invalid_output");
    const allowed = new Set(keys);
    const order = [...new Set(reply.order)].filter((k) => allowed.has(k));

    await AiBriefing.updateOne(
      { scope },
      { $set: { sourceHash, headline, order, generatedAt: new Date() } },
      { upsert: true }
    );
  } catch (err) {
    // groqJson already logged why the AI was unavailable; the plain wording stays.
    if (!(err instanceof AiUnavailableError)) logError("ai-briefing", err, { scope });
  }
}

/**
 * The briefing for this operator, plus `refresh` when the AI wording is out of
 * date — run it in `after()` so the page doesn't wait. Null for a session with
 * no court to brief on.
 */
export async function getBriefing(
  user: BriefingUser
): Promise<{ briefing: Briefing; refresh: (() => Promise<void>) | null } | null> {
  await connectDB();
  const found = await factsFor(user);
  if (!found) return null;
  const { scope, audience, facts } = found;
  if (facts.length === 0) return { briefing: plainBriefing(facts), refresh: null };

  const input: AiInput = facts.map(({ key, group, count, note }) => ({ key, group, count, note }));
  const sourceHash = createHash("sha256").update(JSON.stringify({ audience, input })).digest("hex");
  const cached = await AiBriefing.findOne({ scope }).lean<CachedBriefing>();
  if (cached && cached.sourceHash === sourceHash) {
    return { briefing: withAiHeadline(facts, cached), refresh: null };
  }
  return {
    briefing: plainBriefing(facts),
    refresh: isGroqConfigured ? () => writeBriefing(scope, audience, input, sourceHash) : null,
  };
}
