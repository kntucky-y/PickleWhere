"use client";

import { useState } from "react";
import { peso } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { ProofModal, type Proof } from "@/components/admin/ProofModal";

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

const BADGE: Record<string, string> = {
  PENDING: "bg-surface-variant text-deep-ink",
  VERIFIED: "bg-court-green-fixed text-white",
  REJECTED: "bg-error-fixed text-white",
};

const FILTERS = ["All", "PENDING", "VERIFIED", "REJECTED"];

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
  const [filter, setFilter] = useState("All");
  const [proof, setProof] = useState<{ row: Row; proof: Proof } | null>(null);

  const visible = initial.filter((r) => (filter === "All" ? true : r.status === filter));

  const headers = ["Player", ...(showCourt ? ["Court"] : []), "Booking", "GCash Ref", "Amount", "Submitted", "Status", "Proof"];

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`font-label-bold text-label-bold uppercase px-4 py-1.5 rounded-full border transition-colors ${
              filter === f
                ? "bg-deep-ink-fixed text-white border-deep-ink"
                : "bg-surface-container-lowest text-deep-ink border-outline-variant hover:bg-surface-container"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="border border-outline-variant rounded-2xl overflow-hidden overflow-x-auto shadow-hard">
        <table className="w-full border-collapse min-w-[760px]">
          <thead className="bg-deep-ink-fixed text-white">
            <tr>
              {headers.map((h) => (
                <th key={h} className="p-3 text-left font-label-bold text-label-bold uppercase border-r border-white/10">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={headers.length} className="p-8 text-center font-body-md text-on-surface-variant">
                  No payments yet.
                </td>
              </tr>
            )}
            {visible.map((p) => (
              <tr key={p._id} className="border-t border-outline-variant font-body-md text-body-md">
                <td className="p-3 font-bold">{p.bookingId?.playerName ?? "—"}</td>
                {showCourt && <td className="p-3">{courtName(p.bookingId) ?? "—"}</td>}
                <td className="p-3">{p.bookingId?.bookingRef ?? "—"}</td>
                <td className="p-3">{p.gcashRef}</td>
                <td className="p-3 whitespace-nowrap">{peso(p.amount)}</td>
                <td className="p-3 whitespace-nowrap">{fmtDateTime(p.createdAt)}</td>
                <td className="p-3">
                  <span className={`font-label-bold text-[10px] uppercase px-2.5 py-1 rounded-full ${BADGE[p.status] ?? "bg-surface-variant text-deep-ink"}`}>
                    {p.status}
                  </span>
                </td>
                <td className="p-3">
                  {p.screenshotUrl ? (
                    <button
                      onClick={() =>
                        setProof({
                          row: p,
                          proof: {
                            _id: p._id,
                            gcashRef: p.gcashRef,
                            screenshotUrl: p.screenshotUrl,
                            status: p.status,
                            amount: p.amount,
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 bg-surface-container-lowest text-deep-ink border border-outline-variant px-2.5 py-1.5 rounded-lg font-label-bold text-label-bold uppercase hover:border-deep-ink"
                    >
                      <Icon name="visibility" className="text-sm" /> View
                    </button>
                  ) : (
                    <span className="text-on-surface-variant text-xs">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
