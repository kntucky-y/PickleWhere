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

  purgeCourtSurfaces(court.slug);
  return court;
}

/**
 * Same rule, applied to EVERY court the owner holds.
 *
 * An owner can hold several courts (ownership is `Court.adminId`), so losing
 * access has to withdraw all of them — otherwise their other venues would keep
 * taking bookings with nobody left to verify the payments, which is exactly what
 * this rule exists to prevent.
 */
export async function withdrawAllOwnerCourts(ownerId: unknown) {
  if (!ownerId) return 0;
  const courts = await Court.find({ adminId: String(ownerId) })
    .select("slug")
    .lean<{ slug?: string }[]>();
  if (courts.length === 0) return 0;

  await Court.updateMany({ adminId: String(ownerId) }, { isBookable: false });
  for (const c of courts) purgeCourtSurfaces(c.slug);
  return courts.length;
}

/** Detach every court from an owner (used when the account is demoted/removed). */
export async function detachAllOwnerCourts(ownerId: unknown) {
  if (!ownerId) return 0;
  const n = await withdrawAllOwnerCourts(ownerId);
  await Court.updateMany({ adminId: String(ownerId) }, { adminId: null });
  return n;
}

/** Purge every surface that renders a court's bookability. */
function purgeCourtSurfaces(slug?: string) {
  if (slug) revalidatePath(`/courts/${slug}`);
  revalidatePath("/courts");
  revalidatePath("/");
  revalidatePath("/admin/courts");
}
