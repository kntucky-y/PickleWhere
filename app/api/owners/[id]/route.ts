import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Court from "@/models/Court";
import { serialize } from "@/lib/serialize";
import { requirePlatformAdmin } from "@/lib/session";
import { withdrawAllOwnerCourts, detachAllOwnerCourts } from "@/lib/ownerCourt";
import { sendOwnerAccessChanged } from "@/lib/mailgun";
import { logError } from "@/lib/logger";

export const dynamic = "force-dynamic";

type OwnerSnapshot = { email?: string; name?: string; courtId?: unknown; isActive?: boolean; isArchived?: boolean };

/** Tell the owner their operator access changed. Best-effort: mail never undoes the change. */
async function notifyOwner(owner: OwnerSnapshot | null, change: "suspended" | "restored" | "removed") {
  if (!owner?.email) return;
  const court = owner.courtId
    ? await Court.findById(owner.courtId).select("name").lean<{ name?: string }>()
    : null;
  sendOwnerAccessChanged({ to: owner.email, name: owner.name ?? "there", courtName: court?.name, change }).catch((err) =>
    logError("owner-access-email", err, { change })
  );
}

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  // Restoring an archived owner (soft delete is reversible).
  isArchived: z.boolean().optional(),
  name: z.string().min(2).optional(),
});

// PATCH /api/owners/[id] — enable/disable, archive/restore, or rename (admin only).
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  await connectDB();

  const update: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.isArchived === true) update.archivedAt = new Date();
  if (parsed.data.isArchived === false) update.archivedAt = null;

  // The state before the change decides which email, if any, goes out.
  const before = await User.findOne({ _id: id, role: "OWNER" })
    .select("email name courtId isActive isArchived")
    .lean<OwnerSnapshot>();

  const owner = await User.findOneAndUpdate(
    { _id: id, role: "OWNER" },
    update,
    { new: true }
  )
    .select("-passwordHash")
    .lean<{ courtId?: unknown }>();
  if (!owner) return NextResponse.json({ error: "Owner not found" }, { status: 404 });

  // Losing access (disabled or archived) withdraws EVERY court they hold from
  // online booking — nobody is left to verify payments for any of them.
  if (parsed.data.isActive === false || parsed.data.isArchived === true) {
    await withdrawAllOwnerCourts(id);
  }

  // Only on a real change. Archiving (a legacy soft delete) sends nothing: it
  // also blocks the player sign-in, so "your player account still works" would be false.
  const suspended = parsed.data.isActive === false && before?.isActive !== false;
  const restored =
    (parsed.data.isActive === true && before?.isActive === false) ||
    (parsed.data.isArchived === false && before?.isArchived === true);
  if (suspended) await notifyOwner(before, "suspended");
  else if (restored) await notifyOwner(before, "restored");

  revalidatePath("/admin/owners");
  return NextResponse.json({ owner: serialize(owner) });
}

// DELETE /api/owners/[id] — REMOVE a court owner (admin only).
// This revokes ONLY their operator access: the account is DEMOTED to a player
// (role → PLAYER, court detached) rather than archived, so the same person keeps
// their player account and can still book courts. Archiving the whole account
// used to lock them out of the player side too. The account itself is kept, so
// existing bookings, payments and the audit trail still resolve. The court is
// left unclaimed + discovery-only, ready to be reassigned to a new owner.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await connectDB();

  const owner = await User.findOne({ _id: id, role: "OWNER" })
    .select("courtId email name")
    .lean<OwnerSnapshot>();
  if (!owner) return NextResponse.json({ error: "Owner not found" }, { status: 404 });

  // Demote to a plain player — keeps the account (and their player login) alive.
  await User.updateOne(
    { _id: id },
    { role: "PLAYER", courtId: null, isActive: true, isArchived: false, archivedAt: null }
  );

  // Detach EVERY court they held and withdraw online booking — nobody is left to
  // verify payments. They stay isActive (discovery-only), ready to be reassigned.
  await detachAllOwnerCourts(id);
  // The detach only clears the court's owner link, so its name still resolves for the email.
  await notifyOwner(owner, "removed");
  revalidatePath("/admin/owners");
  return NextResponse.json({ ok: true, demoted: true });
}
