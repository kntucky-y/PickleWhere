"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { CourtDTO, CourtUnitDTO, SlotDTO } from "@/types";
import { peso, formatTime, toDateStr, todayStr } from "@/lib/utils";
import { slotHour, isOpen, buildRange, rangeTotal, rangeEndTime } from "@/lib/booking";
import { priceLabel } from "@/lib/pricing";
import { Icon } from "./Icon";
import { Skeleton } from "./ui/Skeleton";

function nextDays(n: number) {
  const out: { date: string; dow: string; day: string; isToday: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    out.push({
      date: toDateStr(d),
      dow: i === 0 ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" }),
      day: String(d.getDate()),
      isToday: i === 0,
    });
  }
  return out;
}

/**
 * `units` come from the court page's own render, so the slots can be fetched
 * the moment this hydrates instead of after a second request for the units.
 */
export function BookingBox({ court, units }: { court: CourtDTO; units: CourtUnitDTO[] }) {
  const router = useRouter();
  const days = nextDays(7);
  const [date, setDate] = useState(days[0].date);

  // The ?date= deep-link from the search page is read here on mount rather than
  // passed down as a prop: a server component that touches searchParams renders
  // on every request, which kept the court page out of its ISR cache. Reading it
  // via useSearchParams would instead un-prerender this card, so it's plain URL
  // parsing in an effect. The slots wait for `dateReady`, so a deep link fetches
  // once, for the right day, with no hydration mismatch.
  const [dateReady, setDateReady] = useState(false);
  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("date");
    if (d && d >= todayStr()) setDate(d);
    setDateReady(true);
  }, []);
  const [unitId, setUnitId] = useState<string | undefined>(units[0]?._id);
  const [slots, setSlots] = useState<SlotDTO[]>([]);
  // The player builds a contiguous run of hours by tapping slots.
  const [anchorHour, setAnchorHour] = useState<number | null>(null);
  const [selected, setSelected] = useState<SlotDTO[]>([]);
  // A venue with no courts added has nothing to load (it used to spin forever).
  const [loading, setLoading] = useState(units.length > 0);
  // Recovery: surface a retryable error instead of spinning forever on a failed
  // fetch. `reloadKey` bumps to force the slots to load again on Retry.
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // Slots are per individual court + date.
  useEffect(() => {
    if (!unitId || !dateReady) return;
    let active = true;
    setLoading(true);
    setError(false);
    setAnchorHour(null);
    setSelected([]);
    axios
      .get(`/api/availability?unitId=${unitId}&date=${date}`)
      .then(({ data }) => {
        if (!active) return;
        setSlots(data.slots);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setSlots([]);
        setLoading(false);
        setError(true);
        toast.error("Couldn't load availability. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [unitId, date, dateReady, reloadKey]);

  function retry() {
    setError(false);
    setLoading(true);
    setReloadKey((k) => k + 1);
  }

  const selectedUnit = units.find((u) => u._id === unitId);

  /** Tap to set a start hour, then tap another hour to extend the block.
   *  Tapping the single selected hour again clears it (toggle off). */
  function pick(s: SlotDTO) {
    const h = slotHour(s.startTime);
    if (selected.length === 1 && slotHour(selected[0].startTime) === h) {
      setAnchorHour(null);
      setSelected([]);
      return;
    }
    if (anchorHour === null) {
      setAnchorHour(h);
      setSelected([s]);
      return;
    }
    const range = buildRange(slots, anchorHour, h);
    if (range) {
      setSelected(range);
    } else {
      // Gap or taken slot in between — restart the block here.
      setAnchorHour(h);
      setSelected([s]);
    }
  }

  const duration = selected.length;
  const startSlot = selected[0];
  const total = rangeTotal(selected);
  const selectedHours = new Set(selected.map((s) => slotHour(s.startTime)));

  if (!court.isBookable) {
    return (
      <div className="sticky top-24 bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-lg p-6">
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
        <div className="mt-4 pt-4 border-t border-outline-variant">
          <p className="font-body-md text-sm text-on-surface-variant mb-2">Manage this court?</p>
          <a
            href="/partner"
            className="inline-flex items-center gap-2 font-button-text text-button-text uppercase rounded-full border border-deep-ink px-5 py-2.5 hover:bg-pickle-volt transition-colors"
          >
            List it on PickleWhere <Icon name="arrow_forward" className="text-base" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="sticky top-24 bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-lg p-6">
      <div className="flex justify-between items-end mb-6 border-b border-outline-variant pb-4">
        <div>
          <span className="font-display-lg text-headline-md text-deep-ink">
            {peso(selectedUnit?.pricing.day ?? court.pricePerHour)}
          </span>
          <span className="font-body-md text-body-md text-on-surface-variant">/ hour</span>
        </div>
        <div className="text-right">
          <span className="block font-label-bold text-label-bold text-court-green uppercase">Today&apos;s Hours</span>
          <span className="block font-body-md text-body-md">
            {formatTime(court.operatingHours.open)} – {formatTime(court.operatingHours.close)}
          </span>
        </div>
      </div>

      {/* Choose which individual court — types and pricing can differ. */}
      {units.length > 1 && (
        <div className="mb-6">
          <h3 className="font-label-bold text-label-bold uppercase text-deep-ink mb-2">Choose a Court</h3>
          <div className="flex flex-col gap-2">
            {units.map((u) => {
              const sel = u._id === unitId;
              return (
                <button
                  key={u._id}
                  onClick={() => setUnitId(u._id)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-colors text-left ${
                    sel
                      ? "border-court-green bg-lime-soft"
                      : "border-outline-variant bg-surface hover:border-deep-ink"
                  }`}
                >
                  <span className="font-button-text text-button-text uppercase text-deep-ink">
                    {u.label}
                    <span className="ml-2 font-body-md text-xs normal-case text-on-surface-variant">
                      {u.isIndoor ? "Indoor" : "Outdoor"} · {u.surfaceType}
                    </span>
                  </span>
                  <span className="font-body-md text-xs text-deep-ink text-right">{priceLabel(u.pricing)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Date strip */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {days.map((d) => (
          <button
            key={d.date}
            onClick={() => setDate(d.date)}
            className={`flex-shrink-0 w-16 h-20 rounded-xl flex flex-col items-center justify-center transition-colors ${
              date === d.date
                ? "border border-court-green bg-lime-soft"
                : "border border-outline-variant bg-surface hover:border-deep-ink"
            }`}
          >
            <span className="font-label-bold text-label-bold uppercase text-deep-ink">{d.dow}</span>
            <span className="font-headline-md text-headline-md text-deep-ink">{d.day}</span>
          </button>
        ))}
      </div>

      <div className="flex items-baseline justify-between mb-2">
        <h3 className="font-label-bold text-label-bold uppercase text-deep-ink">Available Slots</h3>
        <span className="font-body-md text-xs text-on-surface-variant">Tap start, then end</span>
      </div>
      {/* Reserve height so loading→loaded doesn't grow the box and shift the footer. */}
      <div className="min-h-[230px]">
      {units.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant py-6 text-center">
          This venue hasn&apos;t added its courts for online booking yet.
          {court.contactPhone ? ` Call ${court.contactPhone} to book.` : " Contact them directly to book."}
        </p>
      ) : loading ? (
        <div className="grid grid-cols-3 gap-2 mb-8" role="status" aria-busy="true" aria-label="Finding slots">
          {Array.from({ length: 9 }).map((_, i) => (
            <Skeleton key={i} className="h-10 rounded-lg" />
          ))}
        </div>
      ) : error ? (
        <div className="py-6 text-center">
          <Icon name="warning" className="text-2xl text-clay-orange" fill />
          <p className="font-body-md text-body-md text-on-surface-variant mt-2 mb-3">
            Couldn&apos;t load availability.
          </p>
          <button
            onClick={retry}
            className="inline-flex items-center gap-1 font-button-text text-button-text uppercase text-court-green hover:text-royal-blue"
          >
            <Icon name="refresh" className="text-base" /> Retry
          </button>
        </div>
      ) : slots.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant py-6 text-center">
          No slots published for this date.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2 mb-8">
          {slots.map((s) => {
            const open = isOpen(s);
            const isSel = selectedHours.has(slotHour(s.startTime));
            return (
              <button
                key={s._id}
                disabled={!open}
                onClick={() => pick(s)}
                className={`py-2 rounded-lg transition-all font-button-text text-button-text ${
                  !open
                    ? "border border-outline-variant bg-surface-container-low text-on-surface-variant opacity-50 cursor-not-allowed line-through"
                    : isSel
                    ? "border border-court-green bg-pickle-volt text-deep-ink-fixed shadow-hard-sm"
                    : "border border-court-green bg-surface text-court-green hover:bg-pickle-volt hover:text-deep-ink-fixed"
                }`}
              >
                {formatTime(s.startTime)}
              </button>
            );
          })}
        </div>
      )}
      </div>

      {/* Selection summary — total auto-sums across the chosen hours. */}
      {startSlot && (
        <div className="flex justify-between items-center mb-2 font-body-md text-body-md text-on-surface-variant">
          <span>
            {formatTime(startSlot.startTime)} – {formatTime(rangeEndTime(selected))}
          </span>
          <span>
            {duration} hr{duration > 1 ? "s" : ""}
          </span>
        </div>
      )}
      <div className="flex justify-between items-center mb-4">
        <span className="font-label-bold text-label-bold text-deep-ink uppercase">
          Total{startSlot ? ` (${duration} hr${duration > 1 ? "s" : ""})` : ""}
        </span>
        <span className="font-headline-md text-headline-md text-deep-ink">
          {peso(startSlot ? total : court.pricePerHour)}
        </span>
      </div>
      <button
        disabled={!startSlot}
        onClick={() =>
          startSlot &&
          router.push(
            `/courts/${court.slug}/book?date=${date}&unitId=${unitId}&slotId=${startSlot._id}&duration=${duration}`
          )
        }
        className="w-full bg-pickle-volt text-deep-ink-fixed font-button-text text-button-text uppercase py-4 rounded-full shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors flex items-center justify-center gap-2 disabled:opacity-40 disabled:hover:bg-pickle-volt disabled:hover:text-deep-ink-fixed"
      >
        {startSlot ? "Book this court" : "Select a slot"}
        <Icon name="arrow_forward" />
      </button>
      <p className="text-center text-on-surface-variant mt-2 text-sm">No account required · pay via GCash</p>
    </div>
  );
}
