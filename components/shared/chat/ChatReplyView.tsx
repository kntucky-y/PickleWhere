"use client";

import Link from "next/link";
import type { ChatCourt, ChatReply, ChatSummary } from "@/lib/chatTypes";
import { peso } from "@/lib/utils";
import { distanceLabel } from "@/lib/geo";
import { Icon } from "@/components/shared/Icon";
import { ChatBookingCard } from "./ChatBookingCard";

/** One assistant turn: its sentence, then whatever the server attached. */
export function ChatReplyView({
  reply,
  bookingId,
  onBooked,
}: {
  reply: ChatReply;
  /** The booking this reply's card already made, if any. */
  bookingId: string | null;
  onBooked: (bookingId: string) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="max-w-[85%] rounded-2xl rounded-bl-md border border-outline-variant bg-surface-container-lowest px-4 py-2.5 font-body-md text-body-md text-deep-ink">
        {reply.text}
      </p>
      {reply.courts.length > 0 && <CourtList courts={reply.courts} />}
      {reply.summary && <SummaryCard summary={reply.summary} />}
      {reply.proposal && <ChatBookingCard proposal={reply.proposal} bookingId={bookingId} onBooked={onBooked} />}
      {reply.link && (
        <Link
          href={reply.link.href}
          className="inline-flex min-h-11 items-center gap-2 rounded-full px-1 font-label-bold text-label-bold uppercase text-court-green underline-offset-4 hover:underline"
        >
          <Icon name="map" className="text-[18px]" />
          {reply.link.label}
        </Link>
      )}
    </div>
  );
}

function CourtList({ courts }: { courts: ChatCourt[] }) {
  return (
    <ul className="divide-y divide-outline-variant overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest">
      {courts.map((c) => (
        <li key={c.slug}>
          <Link
            href={c.href}
            className="flex items-center gap-3 px-4 py-3 transition-colors duration-200 hover:bg-surface-container"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-label-bold text-[15px] text-deep-ink">{c.name}</span>
              <span className="mt-0.5 flex flex-wrap items-center gap-x-2 font-body-md text-sm text-on-surface-variant">
                {c.distanceKm !== null && (
                  <>
                    <span className="text-deep-ink">{distanceLabel(c.distanceKm)} away</span>
                    <span aria-hidden>·</span>
                  </>
                )}
                <span>{c.city}</span>
                <span aria-hidden>·</span>
                <span>{c.isIndoor ? "Indoor" : "Outdoor"}</span>
                {c.reviewCount > 0 && (
                  <>
                    <span aria-hidden>·</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Icon name="star" fill className="text-[14px] text-court-green" />
                      {c.rating.toFixed(1)}
                      <span className="sr-only"> stars from {c.reviewCount} reviews</span>
                    </span>
                  </>
                )}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-label-bold text-[15px] text-deep-ink">
                {peso(c.pricePerHour)}
                <span className="font-body-md text-xs text-on-surface-variant">/hr</span>
              </span>
              {!c.isBookable && <span className="font-body-md text-xs text-on-surface-variant">Not bookable online</span>}
            </span>
            <Icon name="chevron_right" className="shrink-0 text-on-surface-variant" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function SummaryCard({ summary }: { summary: ChatSummary }) {
  return (
    <div className="rounded-xl border border-court-green/20 bg-lime-soft/60 px-4 py-3">
      <p className="font-label-bold text-label-bold uppercase text-court-green">What players say</p>
      <p className="mt-1.5 font-body-md text-body-md text-deep-ink">{summary.text}</p>
      {(summary.pros.length > 0 || summary.cons.length > 0) && (
        <ul className="mt-2 space-y-1 font-body-md text-sm text-deep-ink">
          {summary.pros.map((p) => (
            <li key={`p-${p}`} className="flex gap-2">
              <Icon name="check" className="mt-px text-[18px] text-court-green" />
              {p}
            </li>
          ))}
          {summary.cons.map((c) => (
            <li key={`c-${c}`} className="flex gap-2">
              <Icon name="info" className="mt-px text-[18px] text-on-surface-variant" />
              {c}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 font-body-md text-xs text-on-surface-variant">
        Summarised by AI from {summary.basedOn} reviews. It can get things wrong.
      </p>
    </div>
  );
}
