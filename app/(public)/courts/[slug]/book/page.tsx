import { notFound, redirect } from "next/navigation";
import { getCourtBySlug } from "@/lib/data";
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

  return (
    <BookingForm
      court={court}
      initialDate={date}
      initialUnitId={unitId}
      initialSlotId={slotId}
      initialDuration={Number.isFinite(initialDuration) && initialDuration > 0 ? initialDuration : undefined}
    />
  );
}
