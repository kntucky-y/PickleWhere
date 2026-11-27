import { Icon } from "@/components/shared/Icon";

/**
 * The one status vocabulary for the operator portal. Statuses used to be the
 * raw database values in caps (PENDING, VERIFIED, ONBOARDED), and PENDING meant
 * two different jobs for an owner: "the player hasn't paid" and "a payment is
 * waiting for you". Every status here is a read-only label in plain words, with
 * a one-line explanation (shown on hover) of what it means.
 *
 * Text is always the flipping ink on a pale tint, so it reads in both themes;
 * the tone lives in the tint and the icon (clay as text would miss AA).
 */
type Tone = "neutral" | "attention" | "success" | "done" | "danger";

export type Status = { key: string; label: string; tone: Tone; icon: string; hint: string };

const TONE: Record<Tone, { bg: string; icon: string }> = {
  neutral: { bg: "bg-surface-variant", icon: "text-on-surface-variant" },
  attention: { bg: "bg-clay-orange/15", icon: "text-clay-orange" },
  success: { bg: "bg-lime-soft", icon: "text-court-green" },
  done: { bg: "bg-surface-container-high", icon: "text-deep-ink" },
  danger: { bg: "bg-error/10", icon: "text-error" },
};

export function StatusBadge({ status, className = "" }: { status: Status; className?: string }) {
  const tone = TONE[status.tone];
  return (
    <span
      title={status.hint}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-label-bold text-[12px] leading-4 text-deep-ink whitespace-nowrap ${tone.bg} ${className}`}
    >
      <Icon name={status.icon} className={`text-sm ${tone.icon}`} />
      {status.label}
    </span>
  );
}

// ---------------------------------------------------------------- bookings

export type BookingStatusKey = "review" | "awaiting" | "confirmed" | "played" | "cancelled";

const BOOKING: Record<BookingStatusKey, Status> = {
  review: {
    key: "review",
    label: "Payment to review",
    tone: "attention",
    icon: "payments",
    hint: "The player sent a payment. Check it, then confirm the booking or reject the payment.",
  },
  awaiting: {
    key: "awaiting",
    label: "Awaiting payment",
    tone: "neutral",
    icon: "hourglass_top",
    hint: "The player hasn't sent payment yet. It doesn't hold the hour until it's paid and confirmed.",
  },
  confirmed: {
    key: "confirmed",
    label: "Confirmed",
    tone: "success",
    icon: "check_circle",
    hint: "Paid and confirmed — the hour is theirs.",
  },
  played: { key: "played", label: "Played", tone: "done", icon: "done_all", hint: "The game took place." },
  cancelled: {
    key: "cancelled",
    label: "Cancelled",
    tone: "danger",
    icon: "close",
    hint: "Cancelled — the hour is open for booking again.",
  },
};

/** A booking's status as the owner should read it: PENDING splits by whether a payment is in for review. */
export function bookingStatus(status: string, paymentStatus?: string): Status {
  if (status === "CANCELLED") return BOOKING.cancelled;
  if (status === "COMPLETED") return BOOKING.played;
  if (status === "CONFIRMED") return BOOKING.confirmed;
  return paymentStatus === "PENDING" ? BOOKING.review : BOOKING.awaiting;
}

export const BOOKING_FILTERS: { key: BookingStatusKey; label: string }[] = [
  { key: "review", label: BOOKING.review.label },
  { key: "awaiting", label: BOOKING.awaiting.label },
  { key: "confirmed", label: BOOKING.confirmed.label },
  { key: "played", label: BOOKING.played.label },
  { key: "cancelled", label: BOOKING.cancelled.label },
];

// ---------------------------------------------------------------- payments

const PAYMENT: Record<string, Status> = {
  PENDING: {
    key: "PENDING",
    label: "To review",
    tone: "attention",
    icon: "payments",
    hint: "Waiting for you. Review it from the booking on the Bookings page.",
  },
  VERIFIED: { key: "VERIFIED", label: "Approved", tone: "success", icon: "verified", hint: "You approved this payment and the booking was confirmed." },
  REJECTED: { key: "REJECTED", label: "Rejected", tone: "danger", icon: "cancel", hint: "Rejected — the booking was cancelled." },
};

export function paymentStatus(status?: string): Status {
  return PAYMENT[status ?? ""] ?? { key: status ?? "", label: "Unknown", tone: "neutral", icon: "info", hint: "" };
}

// ---------------------------------------------------------------- applications

const APPLICATION: Record<string, Status> = {
  PENDING: { key: "PENDING", label: "New", tone: "attention", icon: "inbox", hint: "Not reviewed yet." },
  CONTACTED: { key: "CONTACTED", label: "Contacted", tone: "neutral", icon: "call", hint: "You've reached out; no decision yet." },
  APPROVED: {
    key: "APPROVED",
    label: "Invite sent",
    tone: "neutral",
    icon: "mail",
    hint: "Approved. The owner has been emailed a setup link and hasn't finished signing up.",
  },
  ONBOARDED: { key: "ONBOARDED", label: "Owner joined", tone: "success", icon: "verified_user", hint: "The owner set up their account and manages the court." },
  REJECTED: { key: "REJECTED", label: "Rejected", tone: "danger", icon: "cancel", hint: "Declined — the applicant was emailed." },
};

export function applicationStatus(status: string): Status {
  return APPLICATION[status] ?? { key: status, label: status, tone: "neutral", icon: "info", hint: "" };
}

/** Filter label for an application status key ("All"/"Archived" pass through). */
export const applicationLabel = (s: string) => APPLICATION[s]?.label ?? s;

// ---------------------------------------------------------------- owners

export const ownerStatus = (active: boolean): Status =>
  active
    ? { key: "active", label: "Active", tone: "success", icon: "verified_user", hint: "Can sign in and manage their court." }
    : { key: "suspended", label: "Suspended", tone: "neutral", icon: "lock", hint: "Can't sign in to manage their court. Their player account still works." };
