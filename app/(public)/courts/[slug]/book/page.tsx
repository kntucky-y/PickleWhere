import { notFound, redirect } from "next/navigation";
import { getCourtBySlug, getCourtUnits } from "@/lib/data";
import { getUnitAvailability } from "@/lib/availability";
import { todayStr } from "@/lib/utils";
import { BookingForm } from "@/components/shared/BookingForm";

export const dynamic = "force-dynamic";

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ date?: string; unitId?: string; slotId?: string; duration?: string }>;
}) {
  const { slug } = await params;
  const { date, unitId, slotId, duration } = await searchParams;
  const court = await getCourtBySlug(slug);
  if (!court) notFound();
  if (!court.isBookable) redirect(`/courts/${court.slug}`);

  const initialDuration = Number(duration);

  // Load the first day's hours here, so they're in the page instead of behind
  // two client requests (units, then slots). Only a unit of this court counts.
  const today = todayStr();
  const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today ? date : today;
  const units = await getCourtUnits(court._id);
  const unit = units.find((u) => u._id === unitId) ?? units[0];
  const slots = unit ? await getUnitAvailability(unit._id, day) : [];

  return (
    <BookingForm
      court={court}
      units={units}
      initialSlots={slots}
      initialDate={day}
      initialUnitId={unit?._id}
      initialSlotId={slotId}
      initialDuration={Number.isFinite(initialDuration) && initialDuration > 0 ? initialDuration : undefined}
    />
  );
}
