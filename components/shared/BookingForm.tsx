"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import axios from "axios";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { CourtDTO, SlotDTO } from "@/types";
import { peso, formatTime, formatDate } from "@/lib/utils";
import { Icon } from "./Icon";

const DOW = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

const formSchema = z.object({
  playerName: z.string().min(2, "Enter your full name"),
  playerPhone: z.string().min(7, "Enter a valid mobile number"),
  playerEmail: z.string().email("Enter a valid email"),
});
type FormValues = z.infer<typeof formSchema>;

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

/** Hours that can be booked back-to-back starting at `start`, given open slots. */
function maxConsecutiveHours(slots: SlotDTO[], start?: SlotDTO): number {
  if (!start) return 1;
  const open = new Map(
    slots
      .filter((s) => s.isAvailable && s.currentBookings < s.maxBookings)
      .map((s) => [parseInt(s.startTime.split(":")[0], 10), s])
  );
  const startHour = parseInt(start.startTime.split(":")[0], 10);
  let hours = 0;
  while (open.has(startHour + hours) && hours < 6) hours++;
  return Math.max(1, hours);
}

/** Add `hours` to an "HH:mm" start time → "HH:00" end time. */
function addHours(start: string, hours: number): string {
  const endHour = parseInt(start.split(":")[0], 10) + hours;
  return `${String(endHour).padStart(2, "0")}:00`;
}

export function BookingForm({
  court,
  initialDate,
  initialSlotId,
  initialDuration,
}: {
  court: CourtDTO;
  initialDate?: string;
  initialSlotId?: string;
  initialDuration?: number;
}) {
  const router = useRouter();
  const today = todayStr();
  const [date, setDate] = useState(initialDate && initialDate >= today ? initialDate : today);
  const [slots, setSlots] = useState<SlotDTO[]>([]);
  const [slotId, setSlotId] = useState<string | undefined>(initialSlotId);
  const [duration, setDuration] = useState(initialDuration && initialDuration > 0 ? initialDuration : 1);
  const [loadingSlots, setLoadingSlots] = useState(true);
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

  useEffect(() => {
    if (player) {
      reset((prev) => ({
        ...prev,
        playerName: prev.playerName || player.name || "",
        playerEmail: prev.playerEmail || player.email || "",
      }));
    }
  }, [player, reset]);

  useEffect(() => {
    let active = true;
    setLoadingSlots(true);
    axios.get(`/api/slots?courtId=${court._id}&date=${date}`).then(({ data }) => {
      if (active) {
        setSlots(data.slots);
        setLoadingSlots(false);
      }
    });
    return () => {
      active = false;
    };
  }, [court._id, date]);

  const selectedSlot = slots.find((s) => s._id === slotId);
  const maxHours = maxConsecutiveHours(slots, selectedSlot);

  // Keep the chosen duration within what's actually bookable from the slot.
  useEffect(() => {
    if (duration > maxHours) setDuration(maxHours);
  }, [maxHours, duration]);

  const total = (selectedSlot?.price ?? court.pricePerHour) * duration;

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: ({ day: number; dateStr: string; selectable: boolean } | null)[] = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = new Date(year, month, d).toISOString().slice(0, 10);
      cells.push({ day: d, dateStr: ds, selectable: ds >= today });
    }
    return cells;
  }, [viewMonth, today]);

  async function onSubmit(values: FormValues) {
    if (!slotId) {
      toast.error("Please select a time slot.");
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await axios.post("/api/bookings", {
        courtId: court._id,
        slotId,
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
        <h1 className="font-headline-lg text-headline-lg text-deep-ink mt-4 uppercase">Complete Your Booking</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
        {/* Left: date + time */}
        <div className="lg:col-span-7 space-y-8">
          <div className="bg-surface border-2 border-deep-ink p-6 md:p-8">
            <h2 className="font-headline-md text-headline-md text-deep-ink mb-6 uppercase flex items-center gap-3">
              <Icon name="calendar_month" className="text-court-green" /> Select Date
            </h2>
            <div className="flex items-center justify-between mb-4">
              <button
                aria-label="Previous month"
                onClick={() => setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                className="p-2 border-2 border-deep-ink hover:bg-surface-container transition-colors"
              >
                <Icon name="chevron_left" />
              </button>
              <span className="font-button-text text-button-text text-deep-ink uppercase tracking-widest">
                {viewMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </span>
              <button
                aria-label="Next month"
                onClick={() => setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                className="p-2 border-2 border-deep-ink hover:bg-surface-container transition-colors"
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
                      setSlotId(undefined);
                      setDuration(1);
                    }}
                    className={`aspect-square flex items-center justify-center font-button-text text-button-text transition-all ${
                      date === cell.dateStr
                        ? "border-2 border-deep-ink bg-pickle-volt text-deep-ink shadow-hard-sm"
                        : "border border-surface-variant text-deep-ink hover:border-court-green"
                    }`}
                  >
                    {cell.day}
                  </button>
                ) : (
                  <div
                    key={i}
                    className="aspect-square border border-surface-variant bg-surface-container-high flex items-center justify-center font-button-text text-button-text text-outline-variant"
                  >
                    {cell.day}
                  </div>
                )
              )}
            </div>
          </div>

          <div className="bg-surface border-2 border-deep-ink p-6 md:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
              <h2 className="font-headline-md text-headline-md text-deep-ink uppercase flex items-center gap-3">
                <Icon name="schedule" className="text-court-green" /> Select Time
              </h2>
              <span className="font-label-bold text-label-bold text-on-surface-variant uppercase bg-surface-container px-3 py-1 border border-deep-ink">
                {formatDate(date)}
              </span>
            </div>
            {loadingSlots ? (
              <p className="font-body-md text-body-md text-on-surface-variant py-6 text-center">Loading slots…</p>
            ) : slots.length === 0 ? (
              <p className="font-body-md text-body-md text-on-surface-variant py-6 text-center">
                No slots published for this date.
              </p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {slots.map((s) => {
                  const open = s.isAvailable && s.currentBookings < s.maxBookings;
                  const sel = slotId === s._id;
                  if (!open)
                    return (
                      <div
                        key={s._id}
                        className="border border-surface-variant bg-surface-container-high py-3 font-button-text text-button-text text-outline-variant text-center opacity-50 cursor-not-allowed line-through"
                      >
                        {formatTime(s.startTime)}
                      </div>
                    );
                  return (
                    <button
                      key={s._id}
                      onClick={() => {
                        setSlotId(s._id);
                        setDuration(1);
                      }}
                      className={`py-3 font-button-text text-button-text transition-colors ${
                        sel
                          ? "border-2 border-deep-ink bg-pickle-volt text-deep-ink shadow-hard-sm"
                          : "border border-court-green bg-surface text-court-green hover:bg-court-green hover:text-pickle-volt"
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
            <div className="bg-court-green text-white border-2 border-deep-ink p-6 md:p-8 shadow-hard">
              <h3 className="font-headline-md text-headline-md uppercase text-pickle-volt border-b-2 border-pickle-volt/30 pb-4 mb-6">
                Booking Summary
              </h3>
              <div className="space-y-4 font-body-md text-body-md">
                <Row label="Venue" value={`${court.name} (${court.isIndoor ? "Indoor" : "Outdoor"})`} />
                <Row label="Date" value={formatDate(date)} />
                <Row
                  label="Time"
                  value={
                    selectedSlot
                      ? `${formatTime(selectedSlot.startTime)} – ${formatTime(addHours(selectedSlot.startTime, duration))}`
                      : "—"
                  }
                />
                <div className="flex justify-between items-center">
                  <span className="text-on-primary-container">Duration</span>
                  <select
                    value={duration}
                    disabled={!selectedSlot}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="bg-court-green border-2 border-pickle-volt/40 text-white font-bold px-2 py-1 focus:ring-0 rounded-none disabled:opacity-50"
                  >
                    {Array.from({ length: maxHours }, (_, i) => i + 1).map((h) => (
                      <option key={h} value={h} className="text-deep-ink">
                        {h} Hour{h > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mt-8 pt-6 border-t-2 border-pickle-volt/30 flex justify-between items-end">
                <span className="font-label-bold text-label-bold uppercase text-on-primary-container tracking-widest">Total Due</span>
                <span className="font-headline-lg-mobile text-headline-lg-mobile text-pickle-volt">{peso(total)}</span>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="bg-surface border-2 border-deep-ink p-6 md:p-8">
              <h3 className="font-headline-md text-headline-md text-deep-ink uppercase mb-6 flex items-center gap-2">
                <Icon name="person" className="text-court-green" /> Player Details
              </h3>
              <div className="space-y-5">
                <Field label="Full Name" error={errors.playerName?.message}>
                  <input
                    {...register("playerName")}
                    placeholder="Enter your full name"
                    className="w-full border-b-2 border-outline bg-transparent px-0 py-2 font-body-md text-body-md text-deep-ink focus:border-pickle-volt focus:ring-0 rounded-none placeholder:text-outline-variant"
                  />
                </Field>
                <Field label="Mobile Number" error={errors.playerPhone?.message}>
                  <input
                    {...register("playerPhone")}
                    placeholder="e.g. 0917 123 4567"
                    className="w-full border-b-2 border-outline bg-transparent px-0 py-2 font-body-md text-body-md text-deep-ink focus:border-pickle-volt focus:ring-0 rounded-none placeholder:text-outline-variant"
                  />
                </Field>
                <Field label="Email Address" error={errors.playerEmail?.message}>
                  <input
                    {...register("playerEmail")}
                    placeholder="receipts@example.com"
                    className="w-full border-b-2 border-outline bg-transparent px-0 py-2 font-body-md text-body-md text-deep-ink focus:border-pickle-volt focus:ring-0 rounded-none placeholder:text-outline-variant"
                  />
                </Field>
              </div>
              <button
                type="submit"
                disabled={submitting || !slotId}
                className="w-full mt-8 bg-pickle-volt text-deep-ink border-2 border-deep-ink font-button-text text-button-text uppercase py-4 hover:bg-secondary-fixed transition-colors flex items-center justify-center gap-2 shadow-hard disabled:opacity-40"
              >
                {submitting ? "Creating booking…" : "Continue to Payment"}
                <Icon name="arrow_forward" />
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
