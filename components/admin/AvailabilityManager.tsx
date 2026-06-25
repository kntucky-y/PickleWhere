"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { SlotDTO } from "@/types";
import { peso, formatTime, formatDate } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";

export function AvailabilityManager({
  courtId,
  pricePerHour,
  open,
  close,
}: {
  courtId: string;
  pricePerHour: number;
  open: string;
  close: string;
}) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [slots, setSlots] = useState<SlotDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await axios.get(`/api/slots?courtId=${courtId}&date=${date}`);
    setSlots(data.slots);
    setLoading(false);
  }, [courtId, date]);

  useEffect(() => {
    load();
  }, [load]);

  async function generate() {
    setBusy(true);
    const openH = parseInt(open.split(":")[0], 10);
    const closeH = parseInt(close.split(":")[0], 10);
    const docs = [];
    for (let h = openH; h < closeH; h++) {
      docs.push({
        date,
        startTime: `${String(h).padStart(2, "0")}:00`,
        endTime: `${String(h + 1).padStart(2, "0")}:00`,
        durationHours: 1,
        maxBookings: 1,
        price: pricePerHour,
        isAvailable: true,
      });
    }
    try {
      await axios.post("/api/slots", docs);
      toast.success(`Generated ${docs.length} slots for ${formatDate(date)}.`);
      load();
    } catch {
      toast.error("Could not generate slots.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(slot: SlotDTO) {
    try {
      await axios.patch(`/api/slots/${slot._id}`, { isAvailable: !slot.isAvailable });
      setSlots((s) => s.map((x) => (x._id === slot._id ? { ...x, isAvailable: !x.isAvailable } : x)));
    } catch {
      toast.error("Update failed.");
    }
  }

  async function remove(slot: SlotDTO) {
    try {
      await axios.delete(`/api/slots/${slot._id}`);
      setSlots((s) => s.filter((x) => x._id !== slot._id));
    } catch {
      toast.error("Delete failed.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="bg-surface border-2 border-deep-ink p-6 flex flex-col sm:flex-row sm:items-end gap-4">
        <div>
          <label className="block font-label-bold text-label-bold uppercase text-on-surface-variant mb-2">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="border-2 border-deep-ink bg-white px-4 py-2 font-body-md focus:border-pickle-volt focus:ring-0 rounded-none"
          />
        </div>
        <button
          onClick={generate}
          disabled={busy}
          className="bg-pickle-volt text-deep-ink font-button-text text-button-text uppercase px-6 py-2 border-2 border-deep-ink hover:bg-court-green hover:text-white transition-colors disabled:opacity-50 flex items-center gap-2"
        >
          <Icon name="auto_awesome" /> Generate Hourly Slots
        </button>
        <p className="font-body-md text-sm text-on-surface-variant sm:ml-auto">
          Hours: {formatTime(open)}–{formatTime(close)} · {peso(pricePerHour)}/hr
        </p>
      </div>

      {loading ? (
        <p className="font-body-md text-center py-8">Loading…</p>
      ) : slots.length === 0 ? (
        <div className="border-2 border-dashed border-outline p-10 text-center">
          <Icon name="event_busy" className="text-5xl text-outline mb-2" />
          <p className="font-body-md text-on-surface-variant">
            No slots for {formatDate(date)}. Generate hourly slots above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {slots.map((s) => {
            const booked = s.currentBookings >= s.maxBookings;
            return (
              <div
                key={s._id}
                className={`border-2 border-deep-ink p-3 flex flex-col gap-2 ${
                  booked ? "bg-surface-container-high" : s.isAvailable ? "bg-surface" : "bg-surface-variant"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-headline-md text-[18px]">{formatTime(s.startTime)}</span>
                  <button onClick={() => remove(s)} className="text-outline hover:text-error" title="Delete slot">
                    <Icon name="delete" className="text-sm" />
                  </button>
                </div>
                <span className="font-label-bold text-[10px] uppercase text-on-surface-variant">
                  {booked ? "Booked" : s.isAvailable ? "Open" : "Closed"} · {peso(s.price)}
                </span>
                {!booked && (
                  <button
                    onClick={() => toggle(s)}
                    className={`font-label-bold text-label-bold uppercase py-1 border-2 border-deep-ink transition-colors ${
                      s.isAvailable ? "bg-white hover:bg-surface-container" : "bg-pickle-volt"
                    }`}
                  >
                    {s.isAvailable ? "Close" : "Open"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
