import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import CourtUnit from "@/models/CourtUnit";
import Slot from "@/models/Slot";
import { serialize } from "@/lib/serialize";
import { requireAdmin, canAccessCourt } from "@/lib/session";
import { syncCourtCount } from "@/lib/units";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  label: z.string().min(1).optional(),
  surfaceType: z.enum(["hard", "wood", "synthetic", "concrete", "acrylic"]).optional(),
  isIndoor: z.boolean().optional(),
  pricing: z
    .object({
      day: z.number().min(0),
      night: z.number().min(0),
      nightStart: z.number().int().min(0).max(23),
    })
    .optional(),
  isActive: z.boolean().optional(),
});

async function loadOwned(id: string, admin: { role: string; courtId?: string }) {
  await connectDB();
  const unit = await CourtUnit.findById(id);
  if (!unit) return { error: NextResponse.json({ error: "Court unit not found" }, { status: 404 }) };
  if (!canAccessCourt(admin, String(unit.courtId))) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { unit };
}

// PATCH /api/units/[id] — edit type/pricing/label (owner of the venue / admin).
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  const { unit, error } = await loadOwned(params.id, admin);
  if (error) return error;

  Object.assign(unit!, parsed.data);
  await unit!.save();
  return NextResponse.json({ unit: serialize(unit!.toObject()) });
}

// DELETE /api/units/[id] — soft-remove a court and drop its future open slots.
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { unit, error } = await loadOwned(params.id, admin);
  if (error) return error;

  unit!.isActive = false;
  await unit!.save();
  // Remove un-booked slots so the court stops appearing in availability.
  await Slot.deleteMany({ unitId: unit!._id, currentBookings: 0 });
  await syncCourtCount(String(unit!.courtId));
  return NextResponse.json({ ok: true });
}
