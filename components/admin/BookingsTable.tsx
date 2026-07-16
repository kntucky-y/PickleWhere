"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { peso, formatDate, formatTime } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";

/** The payment is populated by getCourtBookings/getAllBookings, so the GCash
 *  proof is already on the row — surfaced here via "View proof". */
type Proof = {
  _id: string;
  gcashRef?: string;
  screenshotUrl?: string;
  status?: string;
  amount?: number;
};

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
  paymentId?: Proof | string | null;
};

const BADGE: Record<string, string> = {
  PENDING: "bg-surface-variant text-deep-ink",
  CONFIRMED: "bg-court-green-fixed text-white",
  CANCELLED: "bg-error-fixed text-white",
  COMPLETED: "bg-deep-ink-fixed text-pickle-volt",
};

const FILTERS = ["All", "PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"];

/** Only a populated payment carries the proof; a bare id/null means none yet. */
const proofOf = (p: Row["paymentId"]): Proof | null =>
  p && typeof p === "object" && "screenshotUrl" in p ? (p as Proof) : null;

export function BookingsTable({ initial }: { initial: Row[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [filter, setFilter] = useState("All");
  const [proof, setProof] = useState<{ row: Row; proof: Proof } | null>(null);

  // Keep `rows` in sync when the server re-renders fresh data (e.g. after a
  // payment is approved elsewhere and the page is revisited/refocused).
  useEffect(() => {
    setRows(initial);
  }, [initial]);

  // Pull fresh data whenever this view is shown or the tab regains focus, so a
  // payment approved on the Payments page reflects here without a hard reload.
  useEffect(() => {
    router.refresh();
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [router]);

  async function setStatus(id: string, status: string) {
    try {
      await axios.patch(`/api/bookings/${id}`, { status });
      setRows((r) => r.map((x) => (x._id === id ? { ...x, status } : x)));
      toast.success(`Booking ${status.toLowerCase()}.`);
      // Re-sync with the server so derived views (availability, dashboard) agree.
      router.refresh();
    } catch (e: any) {
      // Surface the real reason instead of a blanket "Update failed".
      toast.error(e?.response?.data?.error ?? "Update failed.");
    }
  }

  const visible = rows.filter((r) => (filter === "All" ? true : r.status === filter));

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`font-label-bold text-label-bold uppercase px-4 py-1.5 rounded-full border transition-colors ${
              filter === f ? "bg-deep-ink-fixed text-white border-deep-ink" : "bg-surface-container-lowest text-deep-ink border-outline-variant hover:bg-surface-container"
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
              {["Booking ID", "Player", "Court", "Date", "Time", "Amount", "Status", "Actions"].map((h) => (
                <th key={h} className="p-3 text-left font-label-bold text-label-bold uppercase border-r border-white/10">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={8} className="p-8 text-center font-body-md text-on-surface-variant">
                  No bookings.
                </td>
              </tr>
            )}
            {visible.map((b) => (
              <tr key={b._id} className="border-t border-outline-variant font-body-md text-body-md">
                <td className="p-3 font-bold">{b.bookingRef}</td>
                <td className="p-3">
                  {b.playerName}
                  <span className="block text-xs text-on-surface-variant">{b.playerEmail}</span>
                </td>
                <td className="p-3">{b.unitLabel ?? "—"}</td>
                <td className="p-3">{formatDate(b.date)}</td>
                <td className="p-3">{formatTime(b.startTime)}–{formatTime(b.endTime)}</td>
                <td className="p-3">{peso(b.amount)}</td>
                <td className="p-3">
                  <span className={`font-label-bold text-[10px] uppercase px-2.5 py-1 rounded-full ${BADGE[b.status]}`}>
                    {b.status}
                  </span>
                </td>
                <td className="p-3">
                  {/* Labelled actions — the old icon-only check / double-check
                      gave no clue that they meant Confirm vs Mark completed. */}
                  <div className="flex flex-wrap gap-1.5">
                    {proofOf(b.paymentId) && (
                      <button
                        onClick={() => setProof({ row: b, proof: proofOf(b.paymentId)! })}
                        className="inline-flex items-center gap-1 bg-surface-container-lowest text-deep-ink border border-outline-variant px-2.5 py-1.5 rounded-lg font-label-bold text-label-bold uppercase hover:border-deep-ink"
                      >
                        <Icon name="visibility" className="text-sm" /> Proof
                      </button>
                    )}
                    {b.status === "PENDING" && (
                      <button
                        onClick={() => setStatus(b._id, "CONFIRMED")}
                        className="inline-flex items-center gap-1 bg-court-green-fixed text-white px-2.5 py-1.5 rounded-lg font-label-bold text-label-bold uppercase hover:bg-primary"
                      >
                        <Icon name="check" className="text-sm" /> Confirm
                      </button>
                    )}
                    {b.status === "CONFIRMED" && (
                      <button
                        onClick={() => setStatus(b._id, "COMPLETED")}
                        className="inline-flex items-center gap-1 bg-deep-ink-fixed text-pickle-volt px-2.5 py-1.5 rounded-lg font-label-bold text-label-bold uppercase"
                      >
                        <Icon name="done_all" className="text-sm" /> Complete
                      </button>
                    )}
                    {b.status !== "CANCELLED" && b.status !== "COMPLETED" && (
                      <button
                        onClick={() => setStatus(b._id, "CANCELLED")}
                        className="inline-flex items-center gap-1 bg-surface-container-lowest text-error px-2.5 py-1.5 rounded-lg border border-error font-label-bold text-label-bold uppercase hover:bg-error-fixed hover:text-white"
                      >
                        <Icon name="close" className="text-sm" /> Cancel
                      </button>
                    )}
                    {b.status === "CANCELLED" || b.status === "COMPLETED" ? (
                      !proofOf(b.paymentId) && <span className="text-on-surface-variant text-xs">—</span>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {proof && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-deep-ink-fixed/60 p-4"
          onClick={() => setProof(null)}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 p-4 border-b border-outline-variant">
              <div>
                <h3 className="font-display text-title-md uppercase text-deep-ink">Payment proof</h3>
                <p className="font-body-md text-xs text-on-surface-variant">
                  {proof.row.bookingRef} · {proof.row.playerName}
                </p>
              </div>
              <button
                onClick={() => setProof(null)}
                aria-label="Close"
                className="text-on-surface-variant hover:text-deep-ink"
              >
                <Icon name="close" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <dl className="font-body-md text-body-md space-y-1">
                <div className="flex justify-between gap-4">
                  <dt className="text-on-surface-variant">GCash reference</dt>
                  <dd className="font-bold text-deep-ink">{proof.proof.gcashRef ?? "—"}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-on-surface-variant">Amount</dt>
                  <dd className="font-bold text-deep-ink">{peso(proof.proof.amount ?? proof.row.amount)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-on-surface-variant">Payment status</dt>
                  <dd className="font-bold text-deep-ink">{proof.proof.status ?? "—"}</dd>
                </div>
              </dl>
              {proof.proof.screenshotUrl ? (
                <a href={proof.proof.screenshotUrl} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={proof.proof.screenshotUrl}
                    alt={`GCash screenshot for ${proof.row.bookingRef}`}
                    className="w-full rounded-lg border border-outline-variant"
                  />
                  <span className="mt-2 inline-flex items-center gap-1 font-label-bold text-label-bold uppercase text-deep-ink">
                    Open full size <Icon name="north_east" className="text-sm" />
                  </span>
                </a>
              ) : (
                <p className="font-body-md text-on-surface-variant">No screenshot attached.</p>
              )}
              <p className="font-body-md text-xs text-on-surface-variant">
                Verify or reject this payment from the Payments tab.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
