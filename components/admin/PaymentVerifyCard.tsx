"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { peso, formatDate, formatTime } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";

/** When the booking was placed, in Cebu time — the tiebreaker for first-come-first-serve. */
function fmtBooked(iso: string) {
  try {
    return new Date(iso).toLocaleString("en-PH", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

type PaymentItem = {
  _id: string;
  amount: number;
  gcashRef: string;
  screenshotUrl: string;
  bookingId: {
    bookingRef: string;
    playerName: string;
    playerEmail: string;
    date: string;
    startTime: string;
    endTime: string;
    createdAt?: string;
  } | null;
};

export function PaymentVerifyCard({
  payment,
  canProcess = true,
}: {
  payment: PaymentItem;
  // Platform admins can view payments but not verify/reject — that's the owner's job.
  canProcess?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [showShot, setShowShot] = useState(false);
  const b = payment.bookingId;

  async function act(status: "VERIFIED" | "REJECTED") {
    let rejectionReason: string | undefined;
    if (status === "REJECTED") {
      rejectionReason = prompt("Reason for rejecting this payment? (optional)") ?? undefined;
    }
    setBusy(true);
    try {
      await axios.patch(`/api/payments/${payment._id}`, { status, rejectionReason });
      toast.success(status === "VERIFIED" ? "Payment approved — booking confirmed." : "Payment rejected.");
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Action failed.");
      setBusy(false);
    }
  }

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-4 flex flex-col sm:flex-row gap-6 items-start">
      <button
        onClick={() => setShowShot((s) => !s)}
        className="w-20 h-28 rounded-xl border border-outline-variant bg-surface-container flex-none overflow-hidden flex items-center justify-center"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={payment.screenshotUrl} alt="GCash receipt" className="w-full h-full object-cover" />
      </button>

      <div className="flex-1 w-full">
        <div className="flex justify-between items-start mb-2">
          <div>
            <h3 className="font-headline-md text-headline-md uppercase leading-tight">{b?.playerName ?? "—"}</h3>
            <p className="font-body-md text-sm text-on-surface-variant">
              {b?.bookingRef} · {b ? formatDate(b.date) : ""} · {b ? `${formatTime(b.startTime)}–${formatTime(b.endTime)}` : ""}
            </p>
          </div>
          <span className="font-headline-md text-headline-md text-court-green">{peso(payment.amount)}</span>
        </div>
        <p className="font-label-bold text-label-bold uppercase text-on-surface-variant mb-2">
          GCash Ref: <span className="text-deep-ink">{payment.gcashRef}</span>
        </p>
        {b?.createdAt && (
          <p className="inline-flex items-center gap-1.5 font-label-bold text-label-bold uppercase text-court-green bg-lime-soft rounded-full px-3 py-1 mb-4">
            <Icon name="schedule" className="text-base" /> Booked {fmtBooked(b.createdAt)}
          </p>
        )}
        {canProcess ? (
          <div className="flex gap-2">
            <button
              onClick={() => act("VERIFIED")}
              disabled={busy}
              className="flex-1 bg-court-green-fixed text-white font-button-text text-button-text uppercase py-2.5 rounded-full shadow-hard-sm hover:bg-primary transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
            >
              {busy ? <Spinner /> : <Icon name="check" />} Approve
            </button>
            <button
              onClick={() => act("REJECTED")}
              disabled={busy}
              className="flex-1 bg-surface-container-lowest text-error font-button-text text-button-text uppercase py-2.5 rounded-full border border-error hover:bg-error-fixed hover:text-white transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
            >
              {busy ? <Spinner /> : <Icon name="close" />} Reject
            </button>
          </div>
        ) : (
          <p className="flex items-center gap-2 font-label-bold text-label-bold uppercase text-on-surface-variant bg-surface-container rounded-full px-4 py-2.5">
            <Icon name="info" className="text-base text-clay-orange" fill /> Verified by the court owner
          </p>
        )}
      </div>

      {showShot && (
        <div
          className="fixed inset-0 bg-deep-ink-fixed/80 z-50 flex items-center justify-center p-6"
          onClick={() => setShowShot(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={payment.screenshotUrl} alt="GCash receipt" className="max-h-[80vh] rounded-xl border-4 border-pickle-volt" />
        </div>
      )}
    </div>
  );
}
