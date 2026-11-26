"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { peso, formatDate, formatTime } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { ProofModal, proofOf, type Proof } from "@/components/admin/ProofModal";

type Row = {
  _id: string;
  bookingRef: string;
  playerName: string;
  playerEmail: string;
  unitLabel?: string;
  date: string;
  startTime: string;
  endTime: string;
  amount: number;
  status: string;
  createdAt?: string; // when the booking was placed (for first-come, first-served)
  // Populated by getCourtBookings/getAllBookings, so the GCash proof rides along.
  paymentId?: Proof | string | null;
};

const BADGE: Record<string, string> = {
  PENDING: "bg-surface-variant text-deep-ink",
  CONFIRMED: "bg-court-green-fixed text-white",
  CANCELLED: "bg-error-fixed text-white",
  COMPLETED: "bg-deep-ink-fixed text-pickle-volt",
};

/** When the booking was placed, in Cebu time — the tiebreaker for first-come,
 *  first-served. Kept compact (e.g. "Jul 20, 2:30 PM"). */
function fmtPlaced(iso?: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-PH", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

const FILTERS = ["All", "PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"];

/** How urgently a row wants the operator's attention (lowest = first). A
 *  PENDING booking whose payment is in and waiting is the whole job, so it
 *  floats to the top. */
function priority(r: Row): number {
  const proof = proofOf(r.paymentId);
  if (r.status === "PENDING" && proof?.status === "PENDING") return 0;
  if (r.status === "PENDING") return 1;
  if (r.status === "CONFIRMED") return 2;
  return 3;
}

export function BookingsTable({
  initial,
  // Only the court OWNER may verify/reject payments; platform admins monitor.
  canProcess = true,
}: {
  initial: Row[];
  canProcess?: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [filter, setFilter] = useState("All");
  const [proof, setProof] = useState<{ row: Row; proof: Proof } | null>(null);
  // Reject opens an in-app modal for the reason — a native prompt() is blocked
  // in sandboxed iframes and is a poor experience anyway.
  const [rejecting, setRejecting] = useState<Row | null>(null);
  const [reason, setReason] = useState("");

  // Keep `rows` in sync when the server re-renders fresh data (e.g. after a
  // payment is approved and the page is revisited/refocused).
  useEffect(() => {
    setRows(initial);
  }, [initial]);

  // Pull fresh data whenever this view is shown or the tab regains focus.
  useEffect(() => {
    router.refresh();
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [router]);

  // Flip a row's status in the table immediately, returning the previous status
  // so the caller can put it back if the request fails.
  function setRowStatus(id: string, status: string) {
    setRows((r) => r.map((x) => (x._id === id ? { ...x, status } : x)));
  }

  // Approve the booking's payment — the real confirm path: this CONFIRMS the
  // booking, auto-cancels every overlapping PENDING booking (they lost the
  // race), and emails everyone — all driven server-side. The row shows
  // CONFIRMED at once; router.refresh() then pulls in the server-side cascade.
  async function approve(row: Row) {
    const p = proofOf(row.paymentId);
    if (!p?._id) return;
    const prevStatus = row.status;
    setRowStatus(row._id, "CONFIRMED");
    try {
      await axios.patch(`/api/payments/${p._id}`, { status: "VERIFIED" });
      toast.success("Payment approved — booking confirmed.");
      router.refresh();
    } catch (e: any) {
      setRowStatus(row._id, prevStatus);
      toast.error(e?.response?.data?.error ?? "Action failed.");
    }
  }

  // Reject the payment (with an optional reason emailed to the player); this
  // also cancels the pending booking, releasing the hours. Close the modal and
  // show it cancelled right away, then sync.
  async function confirmReject() {
    if (!rejecting) return;
    const row = rejecting;
    const p = proofOf(row.paymentId);
    if (!p?._id) return;
    const prevStatus = row.status;
    const rejectionReason = reason.trim() || undefined;
    setRejecting(null);
    setReason("");
    setRowStatus(row._id, "CANCELLED");
    try {
      await axios.patch(`/api/payments/${p._id}`, { status: "REJECTED", rejectionReason });
      toast.success("Payment rejected — booking cancelled.");
      router.refresh();
    } catch (e: any) {
      setRowStatus(row._id, prevStatus);
      toast.error(e?.response?.data?.error ?? "Action failed.");
    }
  }

  // Complete or cancel a booking directly (no payment side, so it goes through
  // the bookings endpoint). Cancelling also releases any pending payment.
  async function setStatus(row: Row, status: "COMPLETED" | "CANCELLED") {
    const prevStatus = row.status;
    setRowStatus(row._id, status);
    try {
      await axios.patch(`/api/bookings/${row._id}`, { status });
      toast.success(`Booking ${status.toLowerCase()}.`);
      router.refresh();
    } catch (e: any) {
      setRowStatus(row._id, prevStatus);
      toast.error(e?.response?.data?.error ?? "Update failed.");
    }
  }

  const visible = rows
    .filter((r) => (filter === "All" ? true : r.status === filter))
    .sort((a, b) => priority(a) - priority(b));

  // One consistent shape for every row action so the group reads as a set.
  const actBtn =
    "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-label-bold text-label-bold uppercase whitespace-nowrap transition-colors disabled:opacity-50";
  const neutralBtn = `${actBtn} bg-surface-container-lowest text-deep-ink border border-outline-variant hover:border-deep-ink`;
  const dangerBtn = `${actBtn} bg-surface-container-lowest text-error border border-error hover:bg-error-fixed hover:text-white`;

  // One set of row actions, shared by the desktop table and the phone cards so
  // the two can't drift apart on who may verify, complete or cancel.
  function actionsFor(b: Row, className: string) {
    const p = proofOf(b.paymentId);
    const canVerify = canProcess && b.status === "PENDING" && p?.status === "PENDING";
    return (
      <div className={className}>
        {p && (
          <button onClick={() => setProof({ row: b, proof: p })} className={neutralBtn}>
            <Icon name="visibility" className="text-sm" /> Proof
          </button>
        )}

        {/* PENDING + payment in → verify. Approving confirms the
            booking and releases the losers; rejecting cancels it. */}
        {canVerify && (
          <>
            <button onClick={() => approve(b)} className={`${actBtn} bg-court-green-fixed text-white hover:bg-primary`}>
              <Icon name="check" className="text-sm" /> Approve
            </button>
            <button
              onClick={() => {
                setReason("");
                setRejecting(b);
              }}
              className={dangerBtn}
            >
              <Icon name="close" className="text-sm" /> Reject
            </button>
          </>
        )}

        {/* PENDING with no payment yet — nothing to verify. */}
        {b.status === "PENDING" && !canVerify && (
          <span className="inline-flex items-center gap-1 font-label-bold text-label-bold uppercase text-on-surface-variant">
            <Icon name="schedule" className="text-sm" />
            {p?.status === "PENDING" ? "Owner verifies" : "Awaiting payment"}
          </span>
        )}

        {canProcess && b.status === "CONFIRMED" && (
          <button
            onClick={() => setStatus(b, "COMPLETED")}
            className={`${actBtn} bg-deep-ink-fixed text-pickle-volt hover:opacity-90`}
          >
            <Icon name="done_all" className="text-sm" /> Complete
          </button>
        )}

        {/* Cancel stays available while the booking is live, but
            Reject already cancels a pending-with-payment booking,
            so don't double up on that row. Owners only — a platform
            admin cannot change a booking's status (the API 403s). */}
        {canProcess && b.status !== "CANCELLED" && b.status !== "COMPLETED" && !canVerify && (
          <button onClick={() => setStatus(b, "CANCELLED")} className={dangerBtn}>
            <Icon name="close" className="text-sm" /> Cancel
          </button>
        )}

        {/* Platform admin: read-only on a live booking. */}
        {!canProcess && b.status === "CONFIRMED" && (
          <span className="inline-flex items-center gap-1 font-label-bold text-label-bold uppercase text-on-surface-variant">
            <Icon name="lock" className="text-sm" /> Owner manages
          </span>
        )}

        {(b.status === "CANCELLED" || b.status === "COMPLETED") && !p && (
          <span className="text-on-surface-variant text-xs">—</span>
        )}
      </div>
    );
  }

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

      {/* Phones: one card per booking. The table needs ~860px, so on a phone it
          scrolled sideways and even its "No bookings." sat off-screen. */}
      <ul className="md:hidden flex flex-col gap-3">
        {visible.length === 0 && (
          <li className="rounded-2xl border-2 border-dashed border-outline-variant p-8 text-center font-body-md text-on-surface-variant">
            No bookings.
          </li>
        )}
        {visible.map((b) => (
          <li
            key={b._id}
            className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-sm p-4 flex flex-col gap-3 font-body-md"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-bold text-deep-ink">{b.bookingRef}</div>
                <div className="text-body-md text-deep-ink truncate">{b.playerName}</div>
                <div className="text-xs text-on-surface-variant truncate">{b.playerEmail}</div>
              </div>
              <span className={`shrink-0 font-label-bold text-[10px] uppercase px-2.5 py-1 rounded-full ${BADGE[b.status]}`}>
                {b.status}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <div>
                <dt className="text-xs text-on-surface-variant">Court</dt>
                <dd className="text-deep-ink">{b.unitLabel ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-on-surface-variant">Amount</dt>
                <dd className="font-bold text-deep-ink">{peso(b.amount)}</dd>
              </div>
              <div>
                <dt className="text-xs text-on-surface-variant">Schedule</dt>
                <dd className="text-deep-ink">
                  {formatDate(b.date)} · {formatTime(b.startTime)}–{formatTime(b.endTime)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-on-surface-variant">Placed</dt>
                <dd className="text-deep-ink">{fmtPlaced(b.createdAt)}</dd>
              </div>
            </dl>
            {actionsFor(b, "flex flex-wrap items-center justify-end gap-2 [&>button]:min-h-10")}
          </li>
        ))}
      </ul>

      <div className="hidden md:block border border-outline-variant rounded-2xl overflow-hidden overflow-x-auto shadow-hard">
        <table className="w-full border-collapse min-w-[860px]">
          <thead className="bg-deep-ink-fixed text-white">
            <tr>
              {["Booking", "Court", "Schedule", "Placed", "Amount", "Status"].map((h) => (
                <th key={h} className="p-3 text-left font-label-bold text-label-bold uppercase border-r border-white/10">
                  {h}
                </th>
              ))}
              <th className="p-3 text-right font-label-bold text-label-bold uppercase">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center font-body-md text-on-surface-variant">
                  No bookings.
                </td>
              </tr>
            )}
            {visible.map((b) => {
              return (
                <tr key={b._id} className="border-t border-outline-variant font-body-md text-body-md align-middle">
                  <td className="p-3">
                    <div className="font-bold text-deep-ink whitespace-nowrap">{b.bookingRef}</div>
                    <div className="text-body-md">{b.playerName}</div>
                    <div className="text-xs text-on-surface-variant">{b.playerEmail}</div>
                  </td>
                  <td className="p-3 whitespace-nowrap">{b.unitLabel ?? "—"}</td>
                  <td className="p-3 whitespace-nowrap">
                    <div>{formatDate(b.date)}</div>
                    <div className="text-xs text-on-surface-variant">
                      {formatTime(b.startTime)}–{formatTime(b.endTime)}
                    </div>
                  </td>
                  <td className="p-3 whitespace-nowrap text-xs text-on-surface-variant" title="When this booking was placed">
                    {fmtPlaced(b.createdAt)}
                  </td>
                  <td className="p-3 whitespace-nowrap font-bold">{peso(b.amount)}</td>
                  <td className="p-3">
                    <span className={`font-label-bold text-[10px] uppercase px-2.5 py-1 rounded-full ${BADGE[b.status]}`}>
                      {b.status}
                    </span>
                  </td>
                  <td className="p-3">{actionsFor(b, "flex items-center justify-end gap-2 whitespace-nowrap")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {proof && (
        <ProofModal
          proof={proof.proof}
          title={proof.row.bookingRef}
          subtitle={proof.row.playerName}
          onClose={() => setProof(null)}
        />
      )}

      {rejecting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-deep-ink-fixed/60 p-4"
          onClick={() => setRejecting(null)}
        >
          <div
            className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-outline-variant">
              <h3 className="font-headline-md text-headline-md uppercase text-deep-ink leading-tight">
                Reject payment
              </h3>
              <p className="font-body-md text-xs text-on-surface-variant">
                {rejecting.bookingRef} · {rejecting.playerName}
              </p>
            </div>
            <div className="p-4 space-y-3">
              <p className="font-body-md text-body-md text-on-surface-variant">
                This cancels the booking and frees the slot. The reason is emailed to the player.
              </p>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="Reason (optional) — e.g. the reference doesn't match any payment received."
                className="w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60 focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors resize-none"
              />
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setRejecting(null)}
                  className="inline-flex items-center gap-1 bg-surface-container-lowest text-deep-ink border border-outline-variant px-4 py-2 rounded-full font-label-bold text-label-bold uppercase hover:border-deep-ink"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmReject}
                  className="inline-flex items-center gap-1 bg-error-fixed text-white px-4 py-2 rounded-full font-label-bold text-label-bold uppercase hover:opacity-90"
                >
                  <Icon name="close" className="text-sm" /> Reject payment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
