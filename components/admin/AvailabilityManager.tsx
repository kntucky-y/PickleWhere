"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { CourtUnitDTO, SlotDTO } from "@/types";
import { peso, formatTime, formatDate, todayStr } from "@/lib/utils";
import { priceLabel } from "@/lib/pricing";
import { Icon } from "@/components/shared/Icon";
import { Skeleton } from "@/components/shared/ui/Skeleton";

type Blackout = { _id: string; startTime: string; endTime: string; reason?: string };
const hourOf = (t: string) => parseInt(t.split(":")[0], 10);

/**
 * Each hour's state must read at a glance, in either theme — a caption alone
 * ("Open" vs "Booked") on near-identical tiles was easy to misread. Open is
 * outlined in court-green, Closed dashed in clay with a warm tint, Booked a
 * muted filled tile with a lock. Clay is only used for the border, tint and
 * icon: as text it would fall short of AA on the light surfaces.
 */
type HourState = "Open" | "Closed" | "Booked" | "Past";
const STATE_STYLE: Record<HourState, { tile: string; legend: string; icon: string; iconColor: string; hint: string }> = {
  Open: {
    tile: "border-court-green/40 bg-surface-container-lowest",
    legend: "border-court-green/40 bg-surface-container-lowest",
    icon: "event_available",
    iconColor: "text-court-green",
    hint: "Tap to close this hour",
  },
  Closed: {
    tile: "border-dashed border-clay-orange bg-clay-orange/10",
    legend: "border-dashed border-clay-orange bg-clay-orange/10",
    icon: "event_busy",
    iconColor: "text-clay-orange",
    hint: "Closed by you — tap to reopen",
  },
  Booked: {
    tile: "border-transparent bg-surface-container-high cursor-not-allowed",
    legend: "border-transparent bg-surface-container-high",
    icon: "lock",
    iconColor: "text-on-surface-variant",
    hint: "Booked — can't be changed",
  },
  // The API marks hours that already started unavailable, which used to read
  // as "Booked" — a whole morning of phantom bookings on an empty day.
  Past: {
    tile: "border-dashed border-outline-variant bg-transparent cursor-not-allowed",
    legend: "border-dashed border-outline-variant bg-transparent",
    icon: "schedule",
    iconColor: "text-on-surface-variant",
    hint: "This hour has passed",
  },
};

/**
 * Availability is derived from bookings — every operating hour is open unless
 * booked. Owners close specific hours with "blackouts" (maintenance, events).
 */
export function AvailabilityManager({
  units,
  open,
  close,
}: {
  units: CourtUnitDTO[];
  open: string;
  close: string;
}) {
  const [unitId, setUnitId] = useState(units[0]?._id);
  const [date, setDate] = useState(todayStr());
  const [slots, setSlots] = useState<SlotDTO[]>([]);
  const [blackouts, setBlackouts] = useState<Blackout[]>([]);
  const [loading, setLoading] = useState(true);
  // Hours with an in-flight open/close request — keyed by hour so a tile is only
  // locked while its own change is syncing, not the whole grid.
  const [pending, setPending] = useState<number[]>([]);

  const unit = units.find((u) => u._id === unitId);

  const load = useCallback(async () => {
    if (!unitId) return;
    setLoading(true);
    try {
      const [avail, bl] = await Promise.all([
        axios.get(`/api/availability?unitId=${unitId}&date=${date}`),
        axios.get(`/api/blackouts?unitId=${unitId}&date=${date}`),
      ]);
      setSlots(avail.data.slots);
      setBlackouts(bl.data.blackouts);
    } catch {
      setSlots([]);
      setBlackouts([]);
      toast.error("Couldn't load availability for this date. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [unitId, date]);

  useEffect(() => {
    load();
  }, [load]);

  // hour → blackout id (1-hour blackouts; multi-hour ranges map each hour).
  const blockedHourId = new Map<number, string>();
  for (const b of blackouts) {
    for (let h = hourOf(b.startTime); h < hourOf(b.endTime); h++) blockedHourId.set(h, b._id);
  }
  // The API's "taken" covers bookings AND the owner's own closures, so a closure
  // is told apart via the blackouts. A past hour keeps "Booked" only when a
  // player really booked it; otherwise it's just past, and nothing can change it.
  const stateOf = (s: SlotDTO): HourState => {
    const closed = blockedHourId.has(hourOf(s.startTime));
    if (s.isPast) return s.currentBookings > 0 && !closed ? "Booked" : "Past";
    if (closed) return "Closed";
    return s.isAvailable ? "Open" : "Booked";
  };

  // Open/close an hour optimistically: the tile flips the moment it's tapped and
  // the request syncs in the background, reverting the flip only if it fails.
  async function onHour(slot: SlotDTO) {
    const h = hourOf(slot.startTime);
    if (pending.includes(h)) return;
    const existingId = blockedHourId.get(h);

    if (existingId) {
      // Reopen: drop the closure now, confirm with the server.
      const removed = blackouts.find((b) => b._id === existingId);
      setPending((p) => [...p, h]);
      setBlackouts((bs) => bs.filter((b) => b._id !== existingId));
      try {
        await axios.delete(`/api/blackouts/${existingId}`);
        toast.success(`Reopened ${formatTime(slot.startTime)}.`);
      } catch (e: any) {
        if (removed) setBlackouts((bs) => [...bs, removed]);
        toast.error(e?.response?.data?.error ?? "Update failed.");
      } finally {
        setPending((p) => p.filter((x) => x !== h));
      }
      return;
    }

    if (!slot.isAvailable) {
      toast.error("That hour is already booked.");
      return;
    }

    // Close: show it closed now with a temp id, then swap in the real one. Only
    // one close per hour can be in flight (the `pending` guard) and real ids are
    // Mongo ObjectIds, so `temp-<hour>` can't collide.
    const endTime = `${String(h + 1).padStart(2, "0")}:00`;
    const tempId = `temp-${h}`;
    setPending((p) => [...p, h]);
    setBlackouts((bs) => [...bs, { _id: tempId, startTime: slot.startTime, endTime }]);
    try {
      const { data } = await axios.post("/api/blackouts", { unitId, date, startTime: slot.startTime, endTime });
      setBlackouts((bs) => bs.map((b) => (b._id === tempId ? data.blackout : b)));
      toast.success(`Closed ${formatTime(slot.startTime)}.`);
    } catch (e: any) {
      setBlackouts((bs) => bs.filter((b) => b._id !== tempId));
      toast.error(e?.response?.data?.error ?? "Update failed.");
    } finally {
      setPending((p) => p.filter((x) => x !== h));
    }
  }

  if (units.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-outline-variant p-10 text-center">
        <Icon name="info" className="text-5xl text-on-surface-variant mb-2" />
        <p className="font-body-md text-on-surface-variant">
          Add an individual court under Court Profile first, then manage its availability here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Pick which individual court to manage. */}
      <div className="flex flex-wrap gap-2">
        {units.map((u) => (
          <button
            key={u._id}
            onClick={() => setUnitId(u._id)}
            className={`font-label-bold text-label-bold uppercase px-4 py-2 rounded-full border transition-colors ${
              u._id === unitId ? "bg-deep-ink-fixed text-white border-deep-ink" : "bg-surface-container-lowest text-deep-ink border-outline-variant hover:bg-surface-container"
            }`}
          >
            {u.label}
            <span className="ml-2 normal-case text-[10px] opacity-80">{u.isIndoor ? "Indoor" : "Outdoor"}</span>
          </button>
        ))}
      </div>

      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6 flex flex-col sm:flex-row sm:items-end gap-4">
        <div>
          <label className="block font-label-bold text-label-bold uppercase text-deep-ink mb-2">Date</label>
          <input
            type="date"
            value={date}
            min={todayStr()}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-outline bg-surface-container-lowest px-4 py-2.5 font-body-md text-deep-ink focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors"
          />
        </div>
        {unit && (
          <p className="font-body-md text-sm text-on-surface-variant sm:ml-auto">
            Open {formatTime(open)}–{formatTime(close)} · {priceLabel(unit.pricing)}
          </p>
        )}
      </div>

      <p className="font-body-md text-sm text-on-surface-variant">
        Every open hour is bookable. Tap an <strong className="text-deep-ink">Open</strong> hour to close it
        (maintenance, private event); tap a <strong className="text-deep-ink">Closed</strong> hour to reopen it.
        Booked hours can&apos;t be changed.
      </p>

      {/* Legend doubles as the day's summary. */}
      {!loading && slots.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Hours by state">
          {(["Open", "Closed", "Booked", "Past"] as const).map((st) => {
            const n = slots.filter((s) => stateOf(s) === st).length;
            if (st === "Past" && n === 0) return null;
            return (
              <li
                key={st}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-label-bold text-label-bold uppercase text-deep-ink ${STATE_STYLE[st].legend}`}
              >
                <Icon name={STATE_STYLE[st].icon} className={`text-base ${STATE_STYLE[st].iconColor}`} />
                {st}
                <span className="text-on-surface-variant">{n}</span>
              </li>
            );
          })}
        </ul>
      )}

      {loading ? (
        <div
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3"
          role="status"
          aria-busy="true"
          aria-label="Loading availability"
        >
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-[68px] rounded-xl" />
          ))}
        </div>
      ) : slots.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-outline-variant p-10 text-center">
          <Icon name="event_busy" className="text-5xl text-on-surface-variant mb-2" />
          <p className="font-body-md text-on-surface-variant">
            {unit?.label} isn&apos;t open on {formatDate(date)} (outside operating days/hours).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {slots.map((s) => {
            const h = hourOf(s.startTime);
            const state = stateOf(s);
            const style = STATE_STYLE[state];
            const busy = pending.includes(h);
            const locked = state === "Booked" || state === "Past";
            return (
              <button
                key={s._id}
                onClick={() => onHour(s)}
                disabled={locked || busy}
                title={style.hint}
                // On hover the tile turns fixed lime, so everything in it must switch
                // to the non-flipping ink or it stays near-white (unreadable) in dark
                // mode. The hover must sit on the *tile* (`[&:hover_*]`) — a
                // `hover:[&>…]:` variant compiles to `> …:hover`, which misses the
                // padding. Arbitrary variants aren't covered by
                // `hoverOnlyWhenSupported`, so it carries the same media query as
                // `hover:` by hand — otherwise a tap on a phone darkens the text
                // without the lime behind it.
                className={`rounded-xl border p-3 flex flex-col gap-1 text-left transition-colors ${style.tile} ${
                  locked
                    ? ""
                    : "hover:bg-pickle-volt hover:border-pickle-volt [@media(hover:hover)_and_(pointer:fine)]:[&:hover_*]:text-deep-ink-fixed"
                } ${busy ? "motion-safe:animate-pulse" : ""}`}
              >
                <span className={`font-headline-md text-[18px] ${locked ? "text-on-surface-variant" : "text-deep-ink"}`}>
                  {formatTime(s.startTime)}
                </span>
                <span className="inline-flex items-center gap-1 font-label-bold text-[10px] uppercase text-on-surface-variant">
                  <Icon name={style.icon} className={`text-sm ${style.iconColor}`} />
                  {state} · {peso(s.price)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
