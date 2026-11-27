"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { peso, formatDate, formatTime } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { Chip } from "@/components/shared/ui/Chip";
import { buttonClass } from "@/components/shared/ui/Button";
import { useConfirm } from "@/components/shared/ui/ConfirmDialog";
import { ProofModal, proofOf, type Proof } from "@/components/admin/ProofModal";
import { PaymentReviewDialog } from "@/components/admin/PaymentReviewDialog";
import { StatusBadge, bookingStatus, BOOKING_FILTERS, type BookingStatusKey } from "@/components/admin/StatusBadge";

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

type Filter = BookingStatusKey | "all";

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

const statusOf = (r: Row) => bookingStatus(r.status, proofOf(r.paymentId)?.status);

/** What wants the owner's attention first: payments to review lead the list. */
const PRIORITY: Record<BookingStatusKey, number> = { review: 0, awaiting: 1, confirmed: 2, played: 3, cancelled: 4 };

const EMPTY: Record<Filter, string> = {
  all: "No bookings yet. They'll show up here as players book.",
  review: "Nothing to review — you're all caught up.",
  awaiting: "No bookings are waiting on a payment.",
  confirmed: "No confirmed bookings.",
  played: "No played bookings yet.",
  cancelled: "No cancelled bookings.",
};

export function BookingsTable({
  initial,
  // Only the court OWNER may verify/reject payments; platform admins monitor.
  canProcess = true,
}: {
  initial: Row[];
  canProcess?: boolean;
}) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [rows, setRows] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [viewing, setViewing] = useState<{ row: Row; proof: Proof } | null>(null);
  const [reviewing, setReviewing] = useState<{ row: Row; proof: Proof } | null>(null);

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

  // Changes show at once and sync behind; a failed request puts the row back.
  function setRowStatus(id: string, status: string) {
    setRows((r) => r.map((x) => (x._id === id ? { ...x, status } : x)));
  }

  // Confirming is the real confirm path: the server also cancels every other
  // pending booking for the same hour and emails everyone — router.refresh()
  // pulls that cascade in.
  async function confirmBooking(row: Row, proof: Proof) {
    if (!proof._id) return;
    setReviewing(null);
    const prev = row.status;
    setRowStatus(row._id, "CONFIRMED");
    try {
      await axios.patch(`/api/payments/${proof._id}`, { status: "VERIFIED" });
      toast.success(`Booking confirmed — ${row.playerName} has been emailed.`);
      router.refresh();
    } catch (e: any) {
      setRowStatus(row._id, prev);
      toast.error(e?.response?.data?.error ?? "Couldn't confirm the booking. Try again.");
    }
  }

  async function rejectPayment(row: Row, proof: Proof, reason: string) {
    if (!proof._id) return;
    setReviewing(null);
    const prev = row.status;
    setRowStatus(row._id, "CANCELLED");
    try {
      await axios.patch(`/api/payments/${proof._id}`, { status: "REJECTED", rejectionReason: reason || undefined });
      toast.success(`Payment rejected — ${row.playerName} has been emailed.`);
      router.refresh();
    } catch (e: any) {
      setRowStatus(row._id, prev);
      toast.error(e?.response?.data?.error ?? "Couldn't reject the payment. Try again.");
    }
  }

  async function markPlayed(row: Row) {
    const prev = row.status;
    setRowStatus(row._id, "COMPLETED");
    try {
      await axios.patch(`/api/bookings/${row._id}`, { status: "COMPLETED" });
      toast.success(`${row.bookingRef} marked as played.`);
      router.refresh();
    } catch (e: any) {
      setRowStatus(row._id, prev);
      toast.error(e?.response?.data?.error ?? "Couldn't update the booking. Try again.");
    }
  }

  // The API emails the player that the court cancelled, with the court's contact
  // details for any refund — the dialog says so, so the owner knows they've been told.
  async function cancelBooking(row: Row) {
    const ok = await confirm({
      title: `Cancel ${row.bookingRef}?`,
      description:
        `${row.playerName}'s booking on ${formatDate(row.date)}, ${formatTime(row.startTime)}–${formatTime(row.endTime)} ` +
        `is cancelled and the hour opens up again. We email them that the court cancelled it, with your contact ` +
        `details in case they paid and need a refund.`,
      confirmLabel: "Cancel booking",
      tone: "danger",
    });
    if (ok === null) return;
    const prev = row.status;
    setRowStatus(row._id, "CANCELLED");
    try {
      await axios.patch(`/api/bookings/${row._id}`, { status: "CANCELLED" });
      toast.success(`${row.bookingRef} cancelled — ${row.playerName} has been emailed.`);
      router.refresh();
    } catch (e: any) {
      setRowStatus(row._id, prev);
      toast.error(e?.response?.data?.error ?? "Couldn't cancel the booking. Try again.");
    }
  }

  const counts = Object.fromEntries(
    BOOKING_FILTERS.map((f) => [f.key, rows.filter((r) => statusOf(r).key === f.key).length])
  ) as Record<BookingStatusKey, number>;

  const visible = rows
    .filter((r) => filter === "all" || statusOf(r).key === filter)
    .sort((a, b) => PRIORITY[statusOf(a).key as BookingStatusKey] - PRIORITY[statusOf(b).key as BookingStatusKey]);

  const note = (icon: string, text: string) => (
    <span className="inline-flex items-center gap-1.5 font-body-md text-sm text-on-surface-variant">
      <Icon name={icon} className="text-base" />
      {text}
    </span>
  );

  /** The one thing to do next on a booking — or why there's nothing to do. */
  function nextStep(b: Row) {
    const s = statusOf(b);
    const p = proofOf(b.paymentId);
    const viewPayment = p && (
      <button onClick={() => setViewing({ row: b, proof: p })} className={buttonClass("ghost", "sm")}>
        <Icon name="visibility" className="text-base" /> View payment
      </button>
    );
    const cancel = (
      <button onClick={() => cancelBooking(b)} className={buttonClass("ghost", "sm", "text-error hover:bg-error/10")}>
        Cancel booking
      </button>
    );
    switch (s.key) {
      case "review":
        return canProcess && p ? (
          <button onClick={() => setReviewing({ row: b, proof: p })} className={buttonClass("primary", "sm")}>
            <Icon name="payments" className="text-base" /> Review payment
          </button>
        ) : (
          <>
            {viewPayment}
            {note("schedule", "Owner reviews it")}
          </>
        );
      case "awaiting":
        return (
          <>
            {note("hourglass_top", "Player hasn't paid yet")}
            {canProcess && cancel}
          </>
        );
      case "confirmed":
        return canProcess ? (
          <>
            <button onClick={() => markPlayed(b)} className={buttonClass("outline", "sm")}>
              <Icon name="done_all" className="text-base" /> Mark as played
            </button>
            {cancel}
          </>
        ) : (
          note("lock", "Owner manages it")
        );
      default:
        return viewPayment || note("check", "Nothing to do");
    }
  }

  return (
    <>
      {/* Filters in the same words as the statuses, with how many of each. */}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-1 px-1 pb-1">
        <Chip active={filter === "all"} onClick={() => setFilter("all")} className="shrink-0">
          All <span className="opacity-70">{rows.length}</span>
        </Chip>
        {BOOKING_FILTERS.map((f) => (
          <Chip key={f.key} active={filter === f.key} onClick={() => setFilter(f.key)} className="shrink-0">
            {f.label} <span className="opacity-70">{counts[f.key]}</span>
          </Chip>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-outline-variant p-10 text-center font-body-md text-on-surface-variant">
          {EMPTY[filter]}
        </div>
      ) : (
        <>
          {/* Phones: one card per booking (the table needs ~900px). */}
          <ul className="md:hidden flex flex-col gap-3">
            {visible.map((b) => (
              <li
                key={b._id}
                className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-sm p-4 flex flex-col gap-3 font-body-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-deep-ink truncate">{b.playerName}</div>
                    <div className="text-xs text-on-surface-variant truncate">
                      {b.bookingRef} · {b.playerEmail}
                    </div>
                  </div>
                  <StatusBadge status={statusOf(b)} className="shrink-0" />
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <dt className="text-xs text-on-surface-variant">When</dt>
                    <dd className="text-deep-ink">
                      {formatDate(b.date)} · {formatTime(b.startTime)}–{formatTime(b.endTime)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-on-surface-variant">Court</dt>
                    <dd className="text-deep-ink">{b.unitLabel ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-on-surface-variant">Amount</dt>
                    <dd className="font-bold text-deep-ink">{peso(b.amount)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-on-surface-variant">Booked on</dt>
                    <dd className="text-deep-ink">{fmtPlaced(b.createdAt)}</dd>
                  </div>
                </dl>
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-outline-variant pt-3">
                  {nextStep(b)}
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden md:block border border-outline-variant rounded-2xl overflow-hidden overflow-x-auto shadow-hard bg-surface-container-lowest">
            <table className="w-full border-collapse min-w-[900px]">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  {["Booking", "When", "Court", "Booked on", "Amount", "Status"].map((h) => (
                    <th key={h} className="p-3 text-left font-label-bold text-label-bold text-on-surface-variant">
                      {h}
                    </th>
                  ))}
                  <th className="p-3 text-right font-label-bold text-label-bold text-on-surface-variant">Next step</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((b) => (
                  <tr key={b._id} className="border-t border-outline-variant font-body-md text-body-md align-middle first:border-t-0">
                    <td className="p-3">
                      <div className="font-bold text-deep-ink">{b.playerName}</div>
                      <div className="text-xs text-on-surface-variant">
                        {b.bookingRef} · {b.playerEmail}
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <div>{formatDate(b.date)}</div>
                      <div className="text-xs text-on-surface-variant">
                        {formatTime(b.startTime)}–{formatTime(b.endTime)}
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap">{b.unitLabel ?? "—"}</td>
                    <td className="p-3 whitespace-nowrap text-sm text-on-surface-variant" title="First come, first served: earlier bookings get reviewed first">
                      {fmtPlaced(b.createdAt)}
                    </td>
                    <td className="p-3 whitespace-nowrap font-bold">{peso(b.amount)}</td>
                    <td className="p-3">
                      <StatusBadge status={statusOf(b)} />
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-2 whitespace-nowrap">{nextStep(b)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {reviewing && (
        <PaymentReviewDialog
          booking={reviewing.row}
          proof={reviewing.proof}
          onConfirm={() => confirmBooking(reviewing.row, reviewing.proof)}
          onReject={(reason) => rejectPayment(reviewing.row, reviewing.proof, reason)}
          onClose={() => setReviewing(null)}
        />
      )}

      {viewing && (
        <ProofModal
          proof={viewing.proof}
          title={viewing.row.bookingRef}
          subtitle={viewing.row.playerName}
          onClose={() => setViewing(null)}
        />
      )}

      {confirmDialog}
    </>
  );
}
