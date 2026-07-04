"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { peso, formatDate, formatTime } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";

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
};

const BADGE: Record<string, string> = {
  PENDING: "bg-surface-variant text-deep-ink",
  CONFIRMED: "bg-court-green-fixed text-white",
  CANCELLED: "bg-error text-white",
  COMPLETED: "bg-deep-ink-fixed text-pickle-volt",
};

const FILTERS = ["All", "PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"];

export function BookingsTable({ initial }: { initial: Row[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [filter, setFilter] = useState("All");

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
    } catch {
      toast.error("Update failed.");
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
                  <div className="flex gap-1">
                    {b.status === "PENDING" && (
                      <button
                        onClick={() => setStatus(b._id, "CONFIRMED")}
                        title="Confirm"
                        className="bg-court-green-fixed text-white px-2.5 py-1.5 rounded-lg hover:bg-primary"
                      >
                        <Icon name="check" className="text-sm" />
                      </button>
                    )}
                    {b.status === "CONFIRMED" && (
                      <button
                        onClick={() => setStatus(b._id, "COMPLETED")}
                        title="Mark completed"
                        className="bg-deep-ink-fixed text-pickle-volt px-2.5 py-1.5 rounded-lg"
                      >
                        <Icon name="done_all" className="text-sm" />
                      </button>
                    )}
                    {b.status !== "CANCELLED" && b.status !== "COMPLETED" && (
                      <button
                        onClick={() => setStatus(b._id, "CANCELLED")}
                        title="Cancel"
                        className="bg-surface-container-lowest text-error px-2.5 py-1.5 rounded-lg border border-error hover:bg-error hover:text-white"
                      >
                        <Icon name="close" className="text-sm" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
