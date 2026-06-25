import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Slot from "@/models/Slot";
import { serialize } from "@/lib/serialize";
import { requireAdmin, canAccessCourt } from "@/lib/session";

export const dynamic = "force-dynamic";

// PATCH /api/slots/[id] — update availability or price (operator, own court).
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  const existing = await Slot.findById(params.id).select("courtId").lean<{ courtId: unknown }>();
  if (!existing) return NextResponse.json({ error: "Slot not found" }, { status: 404 });
  if (!canAccessCourt(admin, String(existing.courtId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  delete body.courtId; // never allow reassigning a slot to another court
  const slot = await Slot.findByIdAndUpdate(params.id, body, {
    new: true,
    runValidators: true,
  }).lean();
  if (!slot) return NextResponse.json({ error: "Slot not found" }, { status: 404 });
  return NextResponse.json({ slot: serialize(slot) });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  const existing = await Slot.findById(params.id).select("courtId").lean<{ courtId: unknown }>();
  if (!existing) return NextResponse.json({ error: "Slot not found" }, { status: 404 });
  if (!canAccessCourt(admin, String(existing.courtId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  await Slot.findByIdAndDelete(params.id);
  return NextResponse.json({ ok: true });
}
