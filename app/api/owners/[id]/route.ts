import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Court from "@/models/Court";
import { serialize } from "@/lib/serialize";
import { requirePlatformAdmin } from "@/lib/session";
import { withdrawCourtBookability } from "@/lib/ownerCourt";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  // Restoring an archived owner (soft delete is reversible).
  isArchived: z.boolean().optional(),
  name: z.string().min(2).optional(),
});

// PATCH /api/owners/[id] — enable/disable, archive/restore, or rename (admin only).
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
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

  const owner = await User.findOneAndUpdate(
    { _id: params.id, role: "OWNER" },
    update,
    { new: true }
  )
    .select("-passwordHash")
    .lean<{ courtId?: unknown }>();
  if (!owner) return NextResponse.json({ error: "Owner not found" }, { status: 404 });

  // Losing access (disabled or archived) withdraws the court from online booking:
  // nobody is left to verify payments for it.
  if (parsed.data.isActive === false || parsed.data.isArchived === true) {
    await withdrawCourtBookability(owner.courtId);
  }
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
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await connectDB();

  const owner = await User.findOne({ _id: params.id, role: "OWNER" })
    .select("courtId")
    .lean<{ courtId?: unknown }>();
  if (!owner) return NextResponse.json({ error: "Owner not found" }, { status: 404 });

  // Demote to a plain player — keeps the account (and their player login) alive.
  await User.updateOne(
    { _id: params.id },
    { role: "PLAYER", courtId: null, isActive: true, isArchived: false, archivedAt: null }
  );

  // Detach the court from the (now former) owner and withdraw online booking —
  // nobody is left to verify its payments. It stays isActive (discovery-only).
  if (owner.courtId) {
    await Court.findByIdAndUpdate(String(owner.courtId), { adminId: null });
    await withdrawCourtBookability(owner.courtId);
  }
  revalidatePath("/admin/owners");
  return NextResponse.json({ ok: true, demoted: true });
}
