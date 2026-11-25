import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Blackout from "@/models/Blackout";
import { requireAdmin, canAccessCourt } from "@/lib/session";

export const dynamic = "force-dynamic";

// DELETE /api/blackouts/[id] — reopen a blacked-out range (operator of that court).
// Soft delete: the blackout is archived rather than erased, so the record of
// when an hour was closed survives. Availability only counts active blackouts.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  const blackout = await Blackout.findById(id).select("courtId").lean<{ courtId: unknown }>();
  if (!blackout) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canAccessCourt(admin, String(blackout.courtId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  await Blackout.findByIdAndUpdate(id, { isActive: false });
  return NextResponse.json({ ok: true, archived: true });
}
