import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Admin from "@/models/Admin";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

// PATCH /api/staff/[id] — toggle active / change role (OWNER only).
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (admin.role !== "OWNER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await connectDB();
  const target = await Admin.findById(params.id);
  if (!target || String(target.courtId) !== admin.courtId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const body = await req.json();
  if (typeof body.isActive === "boolean") target.isActive = body.isActive;
  if (body.role === "OWNER" || body.role === "STAFF") target.role = body.role;
  await target.save();
  const obj = target.toObject();
  delete (obj as any).passwordHash;
  return NextResponse.json({ staff: obj });
}

// DELETE /api/staff/[id] — remove an account (OWNER only, not yourself).
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (admin.role !== "OWNER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (admin.id === params.id) {
    return NextResponse.json({ error: "You cannot remove your own account." }, { status: 400 });
  }

  await connectDB();
  const target = await Admin.findById(params.id);
  if (!target || String(target.courtId) !== admin.courtId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await target.deleteOne();
  return NextResponse.json({ ok: true });
}
