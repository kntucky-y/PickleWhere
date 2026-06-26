import { notFound, redirect } from "next/navigation";
import { getCourtBySlug } from "@/lib/data";
import { BookingForm } from "@/components/shared/BookingForm";

export const dynamic = "force-dynamic";

export default async function BookPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { date?: string; unitId?: string; slotId?: string; duration?: string };
}) {
  const court = await getCourtBySlug(params.slug);
  if (!court) notFound();
  if (!court.isBookable) redirect(`/courts/${court.slug}`);

  const initialDuration = Number(searchParams.duration);

  return (
    <BookingForm
      court={court}
      initialDate={searchParams.date}
      initialUnitId={searchParams.unitId}
      initialSlotId={searchParams.slotId}
      initialDuration={Number.isFinite(initialDuration) && initialDuration > 0 ? initialDuration : undefined}
    />
  );
}
