"use client";

import { peso } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";

/** A payment as it rides along on a booking row or a payments row. Only a
 *  populated payment carries the proof; a bare id/null means none was submitted. */
export type Proof = {
  _id?: string;
  gcashRef?: string;
  screenshotUrl?: string;
  status?: string;
  amount?: number;
};

/** Narrow a populated-or-not paymentId to a viewable proof. */
export const proofOf = (p: Proof | string | null | undefined): Proof | null =>
  p && typeof p === "object" && "screenshotUrl" in p ? p : null;

const PAY_BADGE: Record<string, string> = {
  PENDING: "bg-surface-variant text-deep-ink",
  VERIFIED: "bg-court-green-fixed text-white",
  REJECTED: "bg-error-fixed text-white",
};

/** Read-only view of a GCash proof — the reference, amount, status, and the
 *  uploaded screenshot. Verifying/rejecting lives on the Bookings tab. */
export function ProofModal({
  proof,
  title,
  subtitle,
  onClose,
}: {
  proof: Proof;
  title: string;
  subtitle?: string;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-deep-ink-fixed/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 p-4 border-b border-outline-variant">
          <div>
            <h3 className="font-headline-md text-headline-md uppercase text-deep-ink leading-tight">
              Payment proof
            </h3>
            <p className="font-body-md text-xs text-on-surface-variant">
              {title}
              {subtitle ? ` · ${subtitle}` : ""}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-on-surface-variant hover:text-deep-ink"
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="p-4 space-y-3">
          <dl className="font-body-md text-body-md space-y-1.5">
            <div className="flex justify-between gap-4">
              <dt className="text-on-surface-variant">GCash reference</dt>
              <dd className="font-bold text-deep-ink">{proof.gcashRef ?? "—"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-on-surface-variant">Amount</dt>
              <dd className="font-bold text-deep-ink">{peso(proof.amount ?? 0)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-on-surface-variant">Payment status</dt>
              <dd>
                <span
                  className={`font-label-bold text-[10px] uppercase px-2.5 py-1 rounded-full ${
                    PAY_BADGE[proof.status ?? ""] ?? "bg-surface-variant text-deep-ink"
                  }`}
                >
                  {proof.status ?? "—"}
                </span>
              </dd>
            </div>
          </dl>
          {proof.screenshotUrl ? (
            <a href={proof.screenshotUrl} target="_blank" rel="noreferrer" className="block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={proof.screenshotUrl}
                alt={`GCash screenshot for ${title}`}
                className="w-full rounded-lg border border-outline-variant"
              />
              <span className="mt-2 inline-flex items-center gap-1 font-label-bold text-label-bold uppercase text-deep-ink">
                Open full size <Icon name="north_east" className="text-sm" />
              </span>
            </a>
          ) : (
            <p className="font-body-md text-on-surface-variant">No screenshot attached.</p>
          )}
        </div>
      </div>
    </div>
  );
}
