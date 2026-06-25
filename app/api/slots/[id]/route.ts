import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Slot from "@/models/Slot";
import { serialize } from "@/lib/serialize";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

// PATCH /api/slots/[id] — update availability or price (operator).
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  const body = await req.json();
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
  await Slot.findByIdAndDelete(params.id);
  return NextResponse.json({ ok: true });
}
