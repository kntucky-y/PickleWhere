"use client";

import { useEffect, useId, useRef, useState } from "react";
import { formatDate, formatTime, peso } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { buttonClass } from "@/components/shared/ui/Button";
import type { Proof } from "./ProofModal";

export type ReviewBooking = {
  bookingRef: string;
  playerName: string;
  unitLabel?: string;
  date: string;
  startTime: string;
  endTime: string;
  amount: number;
};

const FOCUSABLE = "button:not([disabled]), textarea, [href]";

const sentAt = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : null;

/**
 * One place to decide a payment. Owners used to get "Proof · Approve · Reject"
 * side by side with no word on what each did. This shows the proof next to the
 * booking it pays for and spells out both outcomes before either is chosen:
 * confirming emails the player and releases every other pending booking for the
 * same hour; rejecting cancels this booking and emails the player the reason.
 */
export function PaymentReviewDialog({
  booking,
  proof,
  onConfirm,
  onReject,
  onClose,
}: {
  booking: ReviewBooking;
  proof: Proof;
  onConfirm: () => void;
  onReject: (reason: string) => void;
  onClose: () => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const amountMatches = proof.amount === undefined || proof.amount === booking.amount;

  // Escape closes (or steps back out of the reject step); Tab stays inside;
  // focus returns to the row's button afterwards.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (rejecting) setRejecting(false);
        else onClose();
      } else if (e.key === "Tab" && panel) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [onClose, rejecting]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-deep-ink-fixed/60 p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:slide-in-from-bottom-2 motion-safe:duration-200 ease-soft"
      >
        <div className="flex items-start justify-between gap-3 p-5 border-b border-outline-variant">
          <div className="min-w-0">
            <h2 id={titleId} className="font-headline-md text-headline-md text-deep-ink leading-tight">
              {rejecting ? "Reject this payment?" : "Review payment"}
            </h2>
            <p className="font-body-md text-sm text-on-surface-variant">
              {booking.bookingRef} · {booking.playerName}
            </p>
          </div>
          {/* Opening focus lands here, never on Confirm — a stray Enter mustn't decide a payment. */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            data-autofocus={rejecting ? undefined : ""}
            className="inline-flex items-center justify-center w-10 h-10 -m-2 rounded-full text-on-surface-variant hover:bg-surface-container hover:text-deep-ink transition-colors"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {/* What the payment is for, and what was sent. */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 font-body-md text-sm">
            <div>
              <dt className="text-on-surface-variant">Booking</dt>
              <dd className="text-deep-ink">
                {formatDate(booking.date)}, {formatTime(booking.startTime)}–{formatTime(booking.endTime)}
                {booking.unitLabel ? ` · ${booking.unitLabel}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-on-surface-variant">Amount due</dt>
              <dd className="text-deep-ink font-bold">{peso(booking.amount)}</dd>
            </div>
            <div>
              <dt className="text-on-surface-variant">GCash reference</dt>
              <dd className="text-deep-ink font-bold break-all">{proof.gcashRef ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-on-surface-variant">Amount sent</dt>
              <dd className="text-deep-ink font-bold">
                {proof.amount !== undefined ? peso(proof.amount) : "—"}
                {!amountMatches && (
                  <span className="ml-1 inline-flex items-center gap-1 font-normal text-error">
                    <Icon name="warning" className="text-sm" /> Doesn&apos;t match
                  </span>
                )}
              </dd>
            </div>
            {sentAt(proof.createdAt) && (
              <div className="col-span-2">
                <dt className="text-on-surface-variant">Sent</dt>
                <dd className="text-deep-ink">{sentAt(proof.createdAt)}</dd>
              </div>
            )}
          </dl>

          {proof.screenshotUrl ? (
            <a href={proof.screenshotUrl} target="_blank" rel="noreferrer" className="block group">
              <img
                src={proof.screenshotUrl}
                alt={`GCash screenshot for ${booking.bookingRef}`}
                className="w-full max-h-72 object-contain rounded-xl border border-outline-variant bg-surface-container-low"
              />
              <span className="mt-2 inline-flex items-center gap-1 font-label-bold text-label-bold text-court-green group-hover:underline">
                Open the screenshot full size <Icon name="north_east" className="text-sm" />
              </span>
            </a>
          ) : (
            <p className="font-body-md text-sm text-on-surface-variant">No screenshot was attached.</p>
          )}

          {rejecting ? (
            <>
              <p className="font-body-md text-sm text-on-surface-variant">
                The booking is cancelled, the hour opens up again, and {booking.playerName} is emailed. Add a
                reason so they know what to fix.
              </p>
              <label className="flex flex-col gap-2">
                <span className="font-label-bold text-label-bold text-deep-ink">Reason (optional)</span>
                <textarea
                  data-autofocus
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  placeholder="The reference doesn't match any payment we received."
                  className="w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60 focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors resize-none"
                />
              </label>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button type="button" onClick={() => setRejecting(false)} className={buttonClass("outline", "sm")}>
                  Back
                </button>
                <button type="button" onClick={() => onReject(reason.trim())} className={buttonClass("danger", "sm")}>
                  Reject payment
                </button>
              </div>
            </>
          ) : (
            <>
              <ul className="flex flex-col gap-2 font-body-md text-sm text-on-surface-variant">
                <li className="flex gap-2">
                  <Icon name="check_circle" className="text-base text-court-green shrink-0" />
                  <span>
                    <strong className="text-deep-ink">Confirm booking</strong> gives {booking.playerName} the hour and
                    emails them. Any other pending booking for the same hour is cancelled and its player told.
                  </span>
                </li>
                <li className="flex gap-2">
                  <Icon name="cancel" className="text-base text-error shrink-0" />
                  <span>
                    <strong className="text-deep-ink">Reject payment</strong> cancels this booking and emails{" "}
                    {booking.playerName} your reason.
                  </span>
                </li>
              </ul>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button type="button" onClick={() => setRejecting(true)} className={buttonClass("dangerOutline", "sm")}>
                  Reject payment
                </button>
                <button type="button" onClick={onConfirm} className={buttonClass("primary", "sm")}>
                  <Icon name="check" className="text-base" /> Confirm booking
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
