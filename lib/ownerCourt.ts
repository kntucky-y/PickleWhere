import { revalidatePath } from "next/cache";
import Court from "@/models/Court";

/**
 * An owner who is disabled or archived can no longer verify payments, so their
 * court must stop accepting online bookings — otherwise players could keep
 * paying for a venue nobody is left to confirm. The court stays visible
 * (`isActive`) as a discovery-only listing; only `isBookable` is withdrawn.
 *
 * Deliberately one-way: re-enabling an owner does NOT auto-reopen booking. The
 * owner (or an admin) turns it back on once the venue is genuinely ready.
 */
export async function withdrawCourtBookability(courtId?: unknown) {
  if (!courtId) return null;
  const court = await Court.findByIdAndUpdate(
    String(courtId),
    { isBookable: false },
    { new: true }
  ).lean<{ slug?: string }>();
  if (!court) return null;

  // Purge every surface that renders the court's bookability.
  if (court.slug) revalidatePath(`/courts/${court.slug}`);
  revalidatePath("/courts");
  revalidatePath("/");
  revalidatePath("/admin/courts");
  return court;
}
