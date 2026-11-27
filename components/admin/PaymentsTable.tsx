"use client";

import { useState } from "react";
import { peso } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { Chip } from "@/components/shared/ui/Chip";
import { buttonClass } from "@/components/shared/ui/Button";
import { ProofModal, type Proof } from "@/components/admin/ProofModal";
import { StatusBadge, paymentStatus } from "@/components/admin/StatusBadge";

type Row = {
  _id: string;
  amount: number;
  gcashRef: string;
  screenshotUrl?: string;
  status: string;
  createdAt: string;
  bookingId?: {
    bookingRef?: string;
    playerName?: string;
    courtId?: { name?: string } | string | null;
  } | null;
};

/** Filters in the same words as the status labels. */
const FILTERS = ["All", "PENDING", "VERIFIED", "REJECTED"] as const;
type Filter = (typeof FILTERS)[number];
const filterLabel = (f: Filter) => (f === "All" ? "All" : paymentStatus(f).label);

const EMPTY: Record<Filter, string> = {
  All: "No payments yet. They show up here when players send proof of payment.",
  PENDING: "Nothing to review — you're all caught up.",
  VERIFIED: "No approved payments yet.",
  REJECTED: "No rejected payments.",
};

/** A payment timestamp rendered in Cebu time (Asia/Manila), so it can't drift a
 *  day from the UTC-stored value. */
function fmtDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString("en-PH", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

const courtName = (b: Row["bookingId"]): string | undefined => {
  const c = b?.courtId;
  return c && typeof c === "object" ? c.name : undefined;
};

export function PaymentsTable({
  initial,
  showCourt = false,
}: {
  initial: Row[];
  // Platform admins see payments across every court; owners only their own.
  showCourt?: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("All");
  const [proof, setProof] = useState<{ row: Row; proof: Proof } | null>(null);

  const visible = initial.filter((r) => (filter === "All" ? true : r.status === filter));
  const count = (f: Filter) => (f === "All" ? initial.length : initial.filter((r) => r.status === f).length);

  const headers = ["Player", ...(showCourt ? ["Court"] : []), "Booking", "GCash reference", "Amount", "Sent", "Status"];

  // Shared by the desktop table and the phone cards.
  function viewProof(p: Row) {
    if (!p.screenshotUrl) return <span className="text-on-surface-variant text-sm">No screenshot</span>;
    return (
      <button
        onClick={() =>
          setProof({
            row: p,
            proof: { _id: p._id, gcashRef: p.gcashRef, screenshotUrl: p.screenshotUrl, status: p.status, amount: p.amount },
          })
        }
        className={buttonClass("ghost", "sm")}
      >
        <Icon name="visibility" className="text-base" /> View proof
      </button>
    );
  }

  return (
    <>
      <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-1 px-1 pb-1">
        {FILTERS.map((f) => (
          <Chip key={f} active={filter === f} onClick={() => setFilter(f)} className="shrink-0">
            {filterLabel(f)} <span className="opacity-70">{count(f)}</span>
          </Chip>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-outline-variant p-10 text-center font-body-md text-on-surface-variant">
          {EMPTY[filter]}
        </div>
      ) : (
        <>
          {/* Phones: one card per payment (the table needs ~760px). */}
          <ul className="md:hidden flex flex-col gap-3">
            {visible.map((p) => (
              <li
                key={p._id}
                className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-sm p-4 flex flex-col gap-3 font-body-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-deep-ink truncate">{p.bookingId?.playerName ?? "—"}</div>
                    <div className="text-xs text-on-surface-variant truncate">
                      {p.bookingId?.bookingRef ?? "—"}
                      {showCourt && courtName(p.bookingId) ? ` · ${courtName(p.bookingId)}` : ""}
                    </div>
                  </div>
                  <StatusBadge status={paymentStatus(p.status)} className="shrink-0" />
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <dt className="text-xs text-on-surface-variant">Amount</dt>
                    <dd className="font-bold text-deep-ink">{peso(p.amount)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-on-surface-variant">GCash reference</dt>
                    <dd className="text-deep-ink break-all">{p.gcashRef}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-on-surface-variant">Sent</dt>
                    <dd className="text-deep-ink">{fmtDateTime(p.createdAt)}</dd>
                  </div>
                </dl>
                <div className="flex justify-end border-t border-outline-variant pt-3">{viewProof(p)}</div>
              </li>
            ))}
          </ul>

          <div className="hidden md:block border border-outline-variant rounded-2xl overflow-hidden overflow-x-auto shadow-hard bg-surface-container-lowest">
            <table className="w-full border-collapse min-w-[760px]">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  {headers.map((h) => (
                    <th key={h} className="p-3 text-left font-label-bold text-label-bold text-on-surface-variant">
                      {h}
                    </th>
                  ))}
                  <th className="p-3 text-right font-label-bold text-label-bold text-on-surface-variant">Proof</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr key={p._id} className="border-t border-outline-variant font-body-md text-body-md first:border-t-0">
                    <td className="p-3 font-bold">{p.bookingId?.playerName ?? "—"}</td>
                    {showCourt && <td className="p-3">{courtName(p.bookingId) ?? "—"}</td>}
                    <td className="p-3">{p.bookingId?.bookingRef ?? "—"}</td>
                    <td className="p-3">{p.gcashRef}</td>
                    <td className="p-3 whitespace-nowrap">{peso(p.amount)}</td>
                    <td className="p-3 whitespace-nowrap">{fmtDateTime(p.createdAt)}</td>
                    <td className="p-3">
                      <StatusBadge status={paymentStatus(p.status)} />
                    </td>
                    <td className="p-3 text-right">{viewProof(p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {proof && (
        <ProofModal
          proof={proof.proof}
          title={proof.row.bookingId?.bookingRef ?? "Payment"}
          subtitle={proof.row.bookingId?.playerName}
          onClose={() => setProof(null)}
        />
      )}
    </>
  );
}
