import { notFound, redirect } from "next/navigation";
import { getCourtBySlug } from "@/lib/data";
import { BookingForm } from "@/components/shared/BookingForm";

export const dynamic = "force-dynamic";

export default async function BookPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { date?: string; slotId?: string };
}) {
  const court = await getCourtBySlug(params.slug);
  if (!court) notFound();
  if (!court.isBookable) redirect(`/courts/${court.slug}`);

  return (
    <BookingForm
      court={court}
      initialDate={searchParams.date}
      initialSlotId={searchParams.slotId}
    />
  );
}
