"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useSession } from "next-auth/react";
import axios from "axios";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { ChatProposal } from "@/lib/chatTypes";
import { peso } from "@/lib/utils";
import { phoneSchema } from "@/lib/validation";
import { buttonClass } from "@/components/shared/ui/Button";
import { inputClass } from "@/components/shared/ui/Field";
import { Spinner } from "@/components/shared/ui/Spinner";
import { Icon } from "@/components/shared/Icon";

// Same rules as the booking page's form, so both paths ask for the same details.
const formSchema = z.object({
  playerName: z.string().min(2, "Enter your full name"),
  playerPhone: phoneSchema,
  playerEmail: z.string().email("Enter a valid email"),
});
type FormValues = z.infer<typeof formSchema>;

/**
 * The booking the assistant checked, as a ticket the player confirms. The AI
 * never books: this card's button posts to the normal bookings API (which
 * re-checks the time and the price) and then opens checkout, where they pay
 * the court directly. Once it has made a booking (`bookingId`), it only links
 * back to that booking's payment, so returning to the chat can't book twice.
 */
export function ChatBookingCard({
  proposal,
  bookingId,
  onBooked,
}: {
  proposal: ChatProposal;
  bookingId: string | null;
  onBooked: (bookingId: string) => void;
}) {
  const router = useRouter();
  const ids = useId();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: session } = useSession();
  const player = session?.user?.userType === "player" ? session.user : null;
  const prefillName = player?.name ?? "";
  const prefillEmail = player?.email ?? "";
  const prefillPhone = player?.phone ?? "";

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(formSchema) });

  // Fill what the account knows without overwriting anything already typed.
  useEffect(() => {
    if (!prefillName && !prefillEmail && !prefillPhone) return;
    reset((prev) => ({
      ...prev,
      playerName: prev.playerName || prefillName,
      playerEmail: prev.playerEmail || prefillEmail,
      playerPhone: prev.playerPhone || prefillPhone,
    }));
  }, [prefillName, prefillEmail, prefillPhone, reset]);

  async function onSubmit(values: FormValues) {
    setSubmitting(true);
    setError(null);
    try {
      const { data } = await axios.post<{ booking: { _id: string } }>("/api/bookings", {
        courtId: proposal.courtId,
        unitId: proposal.unitId,
        date: proposal.date,
        startTime: proposal.startTime,
        durationHours: proposal.hours,
        ...values,
      });
      onBooked(data.booking._id);
      router.push(`/checkout?bookingId=${data.booking._id}`);
    } catch (e) {
      const said = axios.isAxiosError<{ error?: string }>(e) ? e.response?.data?.error : undefined;
      setError(said ?? "Couldn't start the booking. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  const field = (name: keyof FormValues, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => {
    const id = `${ids}-${name}`;
    const message = errors[name]?.message;
    return (
      <div>
        <label htmlFor={id} className="mb-1.5 block font-label-bold text-label-bold uppercase text-deep-ink">
          {label}
        </label>
        <input
          id={id}
          {...props}
          {...register(name)}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? `${id}-error` : undefined}
          className={inputClass}
        />
        {message && (
          <p id={`${id}-error`} className="mt-1 font-label-bold text-label-bold text-error">
            {message}
          </p>
        )}
      </div>
    );
  };

  if (bookingId) {
    return (
      <div className={cardClass}>
        <Ticket proposal={proposal} />
        <Perforation />
        <div className="space-y-3 p-4">
          <p className="flex gap-2 font-body-md text-body-md text-deep-ink">
            <Icon name="check_circle" className="text-[20px] text-court-green" />
            Booking started. It&apos;s waiting for your payment.
          </p>
          <Link href={`/checkout?bookingId=${bookingId}`} className={buttonClass("accent", "md", "w-full")}>
            <Icon name="payments" className="text-[20px]" />
            Continue to payment
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-label={`Book ${proposal.courtName}`}
      className={cardClass}
    >
      <Ticket proposal={proposal} />
      <Perforation />
      <div className="space-y-3 p-4">
        {field("playerName", "Full name", { autoComplete: "name", placeholder: "Juan dela Cruz" })}
        {field("playerPhone", "Mobile", { type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "0917 123 4567" })}
        {field("playerEmail", "Email", { type: "email", autoComplete: "email", placeholder: "you@example.com" })}

        {error && (
          <p role="alert" className="flex gap-2 rounded-lg bg-error/10 px-3 py-2 font-body-md text-sm text-error">
            <Icon name="warning" className="text-[18px]" />
            <span>{error}</span>
          </p>
        )}

        <button type="submit" disabled={submitting} className={buttonClass("accent", "md", "w-full")}>
          {submitting ? <Spinner /> : <Icon name="payments" className="text-[20px]" />}
          {submitting ? "Booking…" : "Book and pay"}
        </button>
        <p className="text-center font-body-md text-xs text-on-surface-variant">
          You&apos;ll pay the court on the next page. It&apos;s not confirmed until they verify your payment.
        </p>
      </div>
    </form>
  );
}

const cardClass = "relative overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest";

/** "Sun, Dec 6 · tomorrow": the calendar date always, the relative word when there is one. */
function fullDate(p: ChatProposal): string {
  const [y, m, d] = p.date.split("-").map(Number);
  const date = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(
    Date.UTC(y, m - 1, d)
  );
  return /^(today|tomorrow)$/.test(p.dateLabel) ? `${date} · ${p.dateLabel}` : date;
}

function Ticket({ proposal }: { proposal: ChatProposal }) {
  return (
    <div className="px-4 pb-4 pt-4">
      <p className="font-headline-md text-[18px] uppercase leading-tight text-deep-ink">{proposal.courtName}</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 font-body-md text-body-md">
        <dt className="text-on-surface-variant">Court</dt>
        <dd className="text-deep-ink">{proposal.unitLabel}</dd>
        <dt className="text-on-surface-variant">Date</dt>
        <dd className="text-deep-ink">{fullDate(proposal)}</dd>
        <dt className="text-on-surface-variant">Time</dt>
        <dd className="text-deep-ink">
          {proposal.timeLabel} · {proposal.hours} {proposal.hours === 1 ? "hour" : "hours"}
        </dd>
      </dl>
      <div className="mt-3 flex items-baseline justify-between gap-4">
        <span className="font-body-md text-body-md text-on-surface-variant">Total</span>
        <span className="font-headline-md text-[22px] text-court-green">{peso(proposal.total)}</span>
      </div>
    </div>
  );
}

/** Ticket perforation: a dashed rule with a notch cut into each edge. */
function Perforation() {
  return (
    <div aria-hidden className="relative">
      <div className="mx-4 border-t-2 border-dashed border-outline/50" />
      <span className="absolute -left-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border border-outline-variant bg-background" />
      <span className="absolute -right-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border border-outline-variant bg-background" />
    </div>
  );
}
