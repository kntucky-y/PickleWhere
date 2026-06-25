"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { CourtDTO, SlotDTO } from "@/types";
import { peso, formatTime } from "@/lib/utils";
import { Icon } from "./Icon";

function nextDays(n: number) {
  const out: { date: string; dow: string; day: string; isToday: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    out.push({
      date: d.toISOString().slice(0, 10),
      dow: i === 0 ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" }),
      day: String(d.getDate()),
      isToday: i === 0,
    });
  }
  return out;
}

export function BookingBox({ court }: { court: CourtDTO }) {
  const router = useRouter();
  const days = nextDays(7);
  const [date, setDate] = useState(days[0].date);
  const [slots, setSlots] = useState<SlotDTO[]>([]);
  const [selected, setSelected] = useState<SlotDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSelected(null);
    axios.get(`/api/slots?courtId=${court._id}&date=${date}`).then(({ data }) => {
      if (active) {
        setSlots(data.slots);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [court._id, date]);

  if (!court.isBookable) {
    return (
      <div className="sticky top-24 bg-surface border-2 border-deep-ink shadow-hard-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Icon name="info" className="text-clay-orange" fill />
          <span className="font-headline-md text-headline-md uppercase">Discovery Only</span>
        </div>
        <p className="font-body-md text-body-md text-on-surface-variant mb-4">
          This court is listed for discovery — the operator hasn&apos;t joined PickleWhere for online
          booking yet. You can still visit or contact them directly.
        </p>
        {court.contactPhone && (
          <p className="font-label-bold text-label-bold uppercase flex items-center gap-2">
            <Icon name="call" className="text-court-green" /> {court.contactPhone}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="sticky top-24 bg-surface border-2 border-deep-ink shadow-hard-lg p-6">
      <div className="flex justify-between items-end mb-6 border-b-2 border-surface-variant pb-4">
        <div>
          <span className="font-display-lg text-headline-md text-deep-ink">{peso(court.pricePerHour)}</span>
          <span className="font-body-md text-body-md text-on-surface-variant">/ hour</span>
        </div>
        <div className="text-right">
          <span className="block font-label-bold text-label-bold text-court-green uppercase">Today&apos;s Hours</span>
          <span className="block font-body-md text-body-md">
            {formatTime(court.operatingHours.open)} – {formatTime(court.operatingHours.close)}
          </span>
        </div>
      </div>

      {/* Date strip */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {days.map((d) => (
          <button
            key={d.date}
            onClick={() => setDate(d.date)}
            className={`flex-shrink-0 w-16 h-20 flex flex-col items-center justify-center transition-colors ${
              date === d.date
                ? "border-2 border-deep-ink bg-pickle-volt"
                : "border border-outline bg-surface hover:border-deep-ink"
            }`}
          >
            <span className="font-label-bold text-label-bold uppercase text-deep-ink">{d.dow}</span>
            <span className="font-headline-md text-headline-md text-deep-ink">{d.day}</span>
          </button>
        ))}
      </div>

      <h3 className="font-label-bold text-label-bold uppercase text-deep-ink mb-2">Available Slots</h3>
      {loading ? (
        <p className="font-body-md text-body-md text-on-surface-variant py-6 text-center">Loading slots…</p>
      ) : slots.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant py-6 text-center">
          No slots published for this date.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2 mb-8">
          {slots.map((s) => {
            const open = s.isAvailable && s.currentBookings < s.maxBookings;
            const isSel = selected?._id === s._id;
            return (
              <button
                key={s._id}
                disabled={!open}
                onClick={() => setSelected(s)}
                className={`py-2 transition-all font-button-text text-button-text ${
                  !open
                    ? "border border-outline-variant bg-surface-container-low text-on-surface-variant opacity-50 cursor-not-allowed line-through"
                    : isSel
                    ? "border-2 border-deep-ink bg-pickle-volt text-deep-ink shadow-hard-sm"
                    : "border border-court-green bg-surface text-court-green hover:bg-pickle-volt hover:text-deep-ink hover:border-deep-ink"
                }`}
              >
                {formatTime(s.startTime)}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex justify-between items-center mb-4">
        <span className="font-label-bold text-label-bold text-deep-ink uppercase">Total (1 hr)</span>
        <span className="font-headline-md text-headline-md text-deep-ink">
          {peso(selected?.price ?? court.pricePerHour)}
        </span>
      </div>
      <button
        disabled={!selected}
        onClick={() =>
          selected &&
          router.push(`/courts/${court.slug}/book?date=${date}&slotId=${selected._id}`)
        }
        className="w-full bg-pickle-volt text-deep-ink font-button-text text-button-text uppercase py-4 border-2 border-deep-ink hover:bg-court-green hover:text-white transition-colors flex items-center justify-center gap-2 disabled:opacity-40 disabled:hover:bg-pickle-volt disabled:hover:text-deep-ink"
      >
        {selected ? "Book this court" : "Select a slot"}
        <Icon name="arrow_forward" />
      </button>
      <p className="text-center text-on-surface-variant mt-2 text-sm">No account required · pay via GCash</p>
    </div>
  );
}
