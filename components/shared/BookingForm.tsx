"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import axios from "axios";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { CourtDTO, CourtUnitDTO, SlotDTO } from "@/types";
import { peso, formatTime, formatDate, toDateStr, todayStr } from "@/lib/utils";
import { slotHour, isOpen, buildRange, rangeFromStart, rangeTotal, rangeEndTime } from "@/lib/booking";
import { priceLabel } from "@/lib/pricing";
import { phoneSchema } from "@/lib/validation";
import { Icon } from "./Icon";
import { Skeleton } from "./ui/Skeleton";
import { Spinner } from "@/components/shared/ui/Spinner";

const DOW = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

// Boxed input with real padding — matches the rest of the app's forms (the old
// underline style sat the placeholder flush against the edge).
const detailInput =
  "w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60 focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors";

const formSchema = z.object({
  playerName: z.string().min(2, "Enter your full name"),
  playerPhone: phoneSchema,
  playerEmail: z.string().email("Enter a valid email"),
});
type FormValues = z.infer<typeof formSchema>;

/**
 * `units` and `initialSlots` (for `initialUnitId` on `initialDate`) are loaded by
 * the page on the server, so the hours are in the HTML. The form only fetches
 * slots again when the player picks another day or court.
 */
export function BookingForm({
  court,
  units,
  initialSlots,
  initialDate,
  initialUnitId,
  initialSlotId,
  initialDuration,
}: {
  court: CourtDTO;
  units: CourtUnitDTO[];
  initialSlots: SlotDTO[];
  initialDate: string;
  initialUnitId?: string;
  initialSlotId?: string;
  initialDuration?: number;
}) {
  const router = useRouter();
  const today = todayStr();
  const [date, setDate] = useState(initialDate >= today ? initialDate : today);
  const [unitId, setUnitId] = useState<string | undefined>(initialUnitId);
  const [slots, setSlots] = useState<SlotDTO[]>(initialSlots);
  // The selection passed from the court page (start slot + hours), rebuilt from
  // the server's slots so it's there on first paint.
  const [initialRange] = useState(() =>
    initialSlotId ? rangeFromStart(initialSlots, initialSlotId, initialDuration && initialDuration > 0 ? initialDuration : 1) : []
  );
  // Contiguous run of hours the player has tapped.
  const [anchorHour, setAnchorHour] = useState<number | null>(
    initialRange.length ? slotHour(initialRange[0].startTime) : null
  );
  const [selected, setSelected] = useState<SlotDTO[]>(initialRange);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Calendar view state
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date(date + "T00:00:00");
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Prefill player details when logged in (still editable; guests start blank).
  const { data: session } = useSession();
  const player = session?.user?.userType === "player" ? session.user : null;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(formSchema) });

  // Depend on the primitives, not the `player` object — that's a fresh
  // reference every render, so the effect never settled and the prefill was
  // unreliable. Existing input keeps precedence, so edits are never clobbered.
  const prefillName = player?.name ?? "";
  const prefillEmail = player?.email ?? "";
  const prefillPhone = player?.phone ?? "";

  useEffect(() => {
    if (!prefillName && !prefillEmail && !prefillPhone) return;
    reset((prev) => ({
      ...prev,
      playerName: prev.playerName || prefillName,
      playerEmail: prev.playerEmail || prefillEmail,
      playerPhone: prev.playerPhone || prefillPhone,
    }));
  }, [prefillName, prefillEmail, prefillPhone, reset]);

  // The server already sent the first day's slots; fetch only once the player
  // moves to another day or court (or retries). A ref, not state, so React's
  // dev double-run of effects doesn't count as a change.
  const onServerSlots = useRef(true);

  useEffect(() => {
    if (onServerSlots.current && unitId === initialUnitId && date === initialDate && reloadKey === 0) return;
    onServerSlots.current = false;
    if (!unitId) return;
    let active = true;
    setLoadingSlots(true);
    setSlotsError(false);
    axios
      .get(`/api/availability?unitId=${unitId}&date=${date}`)
      .then(({ data }) => {
        if (!active) return;
        setSlots(data.slots);
        setLoadingSlots(false);
      })
      .catch(() => {
        if (!active) return;
        setSlots([]);
        setLoadingSlots(false);
        setSlotsError(true);
        toast.error("Couldn't load availability. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [unitId, date, initialUnitId, initialDate, reloadKey]);

  function retrySlots() {
    setSlotsError(false);
    setLoadingSlots(true);
    setReloadKey((k) => k + 1);
  }

  const selectedUnit = units.find((u) => u._id === unitId);

  function changeUnit(id: string) {
    setUnitId(id);
    clearSelection();
  }

  /** Tap to set a start hour, then tap another hour to extend the block.
   *  Tapping the single selected hour again clears it (toggle off). */
  function pick(s: SlotDTO) {
    const h = slotHour(s.startTime);
    if (selected.length === 1 && slotHour(selected[0].startTime) === h) {
      clearSelection();
      return;
    }
    if (anchorHour === null) {
      setAnchorHour(h);
      setSelected([s]);
      return;
    }
    const range = buildRange(slots, anchorHour, h);
    if (range) setSelected(range);
    else {
      setAnchorHour(h);
      setSelected([s]);
    }
  }

  function clearSelection() {
    setAnchorHour(null);
    setSelected([]);
  }

  const startSlot = selected[0];
  const duration = selected.length;
  const total = startSlot ? rangeTotal(selected) : court.pricePerHour;
  const selectedHours = new Set(selected.map((s) => slotHour(s.startTime)));

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: ({ day: number; dateStr: string; selectable: boolean } | null)[] = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = toDateStr(new Date(year, month, d));
      cells.push({ day: d, dateStr: ds, selectable: ds >= today });
    }
    return cells;
  }, [viewMonth, today]);

  async function onSubmit(values: FormValues) {
    if (!startSlot) {
      toast.error("Please select a time slot.");
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await axios.post("/api/bookings", {
        courtId: court._id,
        unitId,
        date,
        startTime: startSlot.startTime,
        durationHours: duration,
        ...values,
      });
      router.push(`/checkout?bookingId=${data.booking._id}`);
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not create booking. Try again.");
      setSubmitting(false);
    }
  }

  return (
    <main className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-8 w-full">
      <div className="mb-8">
        <Link
          href={`/courts/${court.slug}`}
          className="inline-flex items-center gap-2 text-on-surface-variant hover:text-court-green transition-colors font-label-bold text-label-bold uppercase"
        >
          <Icon name="arrow_back" className="text-lg" /> Back to {court.name}
        </Link>
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink mt-4 uppercase">Complete Your Booking</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
        {/* Left: date + time */}
        <div className="lg:col-span-7 space-y-8">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6 md:p-8">
            <h2 className="font-headline-md text-headline-md text-deep-ink mb-6 uppercase flex items-center gap-3">
              <Icon name="calendar_month" className="text-court-green" /> Select Date
            </h2>
            <div className="flex items-center justify-between mb-4">
              <button
                aria-label="Previous month"
                onClick={() => setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                className="p-2 rounded-lg border border-outline-variant hover:bg-surface-container transition-colors"
              >
                <Icon name="chevron_left" />
              </button>
              <span className="font-button-text text-button-text text-deep-ink uppercase tracking-widest">
                {viewMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </span>
              <button
                aria-label="Next month"
                onClick={() => setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                className="p-2 rounded-lg border border-outline-variant hover:bg-surface-container transition-colors"
              >
                <Icon name="chevron_right" />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 md:gap-2">
              {DOW.map((d) => (
                <div key={d} className="font-label-bold text-label-bold text-center text-on-surface-variant py-2">
                  {d}
                </div>
              ))}
              {calendarDays.map((cell, i) =>
                cell === null ? (
                  <div key={i} className="aspect-square" />
                ) : cell.selectable ? (
                  <button
                    key={i}
                    onClick={() => {
                      setDate(cell.dateStr);
                      clearSelection();
                    }}
                    className={`aspect-square rounded-lg flex items-center justify-center font-button-text text-button-text transition-all ${
                      date === cell.dateStr
                        ? "border border-court-green bg-pickle-volt text-deep-ink-fixed shadow-hard-sm"
                        : "border border-outline-variant text-deep-ink hover:border-court-green"
                    }`}
                  >
                    {cell.day}
                  </button>
                ) : (
                  <div
                    key={i}
                    className="aspect-square border border-surface-variant bg-surface-container-high flex items-center justify-center font-button-text text-button-text text-on-surface-variant"
                  >
                    {cell.day}
                  </div>
                )
              )}
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6 md:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-2 gap-4">
              <h2 className="font-headline-md text-headline-md text-deep-ink uppercase flex items-center gap-3">
                <Icon name="schedule" className="text-court-green" /> Select Time
              </h2>
              {/* self-start keeps it a chip when the header stacks on phones. */}
              <span className="self-start md:self-auto font-label-bold text-label-bold text-on-surface-variant uppercase bg-surface-container px-3 py-1 rounded-full border border-outline-variant">
                {formatDate(date)}
              </span>
            </div>
            {/* Choose which individual court — types and pricing can differ. */}
            {units.length > 1 && (
              <div className="mb-5">
                <label className="block font-label-bold text-label-bold uppercase text-on-surface-variant mb-2">
                  Court
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {units.map((u) => {
                    const sel = u._id === unitId;
                    return (
                      <button
                        key={u._id}
                        onClick={() => changeUnit(u._id)}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-colors text-left ${
                          sel ? "border-court-green bg-lime-soft" : "border-outline-variant bg-surface hover:border-deep-ink"
                        }`}
                      >
                        <span className="font-button-text text-button-text uppercase text-deep-ink">
                          {u.label}
                          <span className="block font-body-md text-xs normal-case text-on-surface-variant">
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
            <div className="flex items-center justify-between gap-4 mb-6">
              <p className="font-body-md text-sm text-on-surface-variant">
                Tap a start time, then tap a later time to book multiple hours.
              </p>
              {selected.length > 0 && (
                // Padding for a 32px tap target; negative margins keep the row's
                // spacing as it was.
                <button
                  onClick={clearSelection}
                  className="shrink-0 -my-2 -mr-2 px-2 py-2 rounded-lg font-label-bold text-label-bold uppercase text-court-green hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
            {units.length === 0 ? (
              <p className="font-body-md text-body-md text-on-surface-variant py-6 text-center">
                This venue hasn&apos;t added its courts for online booking yet.
                {court.contactPhone ? ` Call ${court.contactPhone} to book.` : " Contact them directly to book."}
              </p>
            ) : loadingSlots ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2" role="status" aria-busy="true" aria-label="Finding slots">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-11 rounded-lg" />
                ))}
              </div>
            ) : slotsError ? (
              <div className="py-6 text-center">
                <Icon name="warning" className="text-2xl text-clay-orange" fill />
                <p className="font-body-md text-body-md text-on-surface-variant mt-2 mb-3">
                  Couldn&apos;t load availability.
                </p>
                <button
                  onClick={retrySlots}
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
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {slots.map((s) => {
                  const open = isOpen(s);
                  const sel = selectedHours.has(slotHour(s.startTime));
                  // Past hours are unbookable too, but styled apart from booked
                  // ones (dashed + faded, no strike-through) to avoid confusion.
                  if (s.isPast)
                    return (
                      <div
                        key={s._id}
                        title="This time has already passed"
                        className="rounded-lg border border-dashed border-outline-variant bg-transparent py-3 font-button-text text-button-text text-on-surface-variant/50 text-center cursor-not-allowed"
                      >
                        {formatTime(s.startTime)}
                      </div>
                    );
                  if (!open)
                    return (
                      <div
                        key={s._id}
                        title="Already booked"
                        className="rounded-lg border border-outline-variant bg-surface-container-high py-3 font-button-text text-button-text text-on-surface-variant text-center opacity-50 cursor-not-allowed line-through"
                      >
                        {formatTime(s.startTime)}
                      </div>
                    );
                  return (
                    <button
                      key={s._id}
                      onClick={() => pick(s)}
                      className={`py-3 rounded-lg font-button-text text-button-text transition-colors ${
                        sel
                          ? "border border-court-green bg-pickle-volt text-deep-ink-fixed shadow-hard-sm"
                          : "border border-court-green bg-surface text-court-green hover:bg-court-green-fixed hover:text-white"
                      }`}
                    >
                      {formatTime(s.startTime)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: summary + form */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 space-y-6">
            <div className="bg-court-green-fixed text-white rounded-2xl p-6 md:p-8 shadow-hard">
              <h3 className="font-headline-md text-headline-md uppercase text-pickle-volt border-b-2 border-pickle-volt/30 pb-4 mb-6">
                Booking Summary
              </h3>
              <div className="space-y-4 font-body-md text-body-md">
                <Row label="Venue" value={court.name} />
                <Row
                  label="Court"
                  value={
                    selectedUnit
                      ? `${selectedUnit.label} (${selectedUnit.isIndoor ? "Indoor" : "Outdoor"})`
                      : "—"
                  }
                />
                <Row label="Date" value={formatDate(date)} />
                <Row
                  label="Time"
                  value={
                    startSlot
                      ? `${formatTime(startSlot.startTime)} – ${formatTime(rangeEndTime(selected))}`
                      : "—"
                  }
                />
                <Row
                  label="Duration"
                  value={startSlot ? `${duration} Hour${duration > 1 ? "s" : ""}` : "—"}
                />
              </div>
              <div className="mt-8 pt-6 border-t-2 border-pickle-volt/30 flex justify-between items-end">
                <span className="font-label-bold text-label-bold uppercase text-on-primary-container tracking-widest">Total Due</span>
                <span className="font-headline-lg-mobile text-headline-lg-mobile text-pickle-volt">{peso(total)}</span>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6 md:p-8">
              <h3 className="font-headline-md text-headline-md text-deep-ink uppercase mb-6 flex items-center gap-2">
                <Icon name="person" className="text-court-green" /> Player Details
              </h3>
              <div className="space-y-5">
                <Field label="Full Name" error={errors.playerName?.message}>
                  <input
                    {...register("playerName")}
                    placeholder="Enter your full name"
                    className={detailInput}
                  />
                </Field>
                <Field label="Mobile Number" error={errors.playerPhone?.message}>
                  <input
                    {...register("playerPhone")}
                    inputMode="tel"
                    placeholder="e.g. 0917 123 4567"
                    className={detailInput}
                  />
                </Field>
                <Field label="Email Address" error={errors.playerEmail?.message}>
                  <input
                    {...register("playerEmail")}
                    placeholder="receipts@example.com"
                    className={detailInput}
                  />
                </Field>
              </div>
              <button
                type="submit"
                disabled={submitting || !startSlot}
                className="w-full mt-8 bg-pickle-volt text-deep-ink-fixed rounded-full font-button-text text-button-text uppercase py-4 hover:bg-court-green-fixed hover:text-white transition-colors flex items-center justify-center gap-2 shadow-hard-sm disabled:opacity-40"
              >
                {submitting ? (
                  <>
                    <Spinner /> Creating booking…
                  </>
                ) : (
                  <>
                    Continue to Payment <Icon name="arrow_forward" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center gap-4">
      <span className="text-on-primary-container">{label}</span>
      <span className="font-bold text-right">{value}</span>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">{label}</label>
      {children}
      {error && <p className="text-error font-label-bold text-label-bold mt-1">{error}</p>}
    </div>
  );
}
