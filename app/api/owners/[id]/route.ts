import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Admin from "@/models/Admin";
import { serialize } from "@/lib/serialize";
import { requirePlatformAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  name: z.string().min(2).optional(),
});

// PATCH /api/owners/[id] — activate/deactivate or rename an owner (admin only).
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  await connectDB();
  const owner = await Admin.findOneAndUpdate(
    { _id: params.id, role: "OWNER" },
    parsed.data,
    { new: true }
  )
    .select("-passwordHash")
    .lean();
  if (!owner) return NextResponse.json({ error: "Owner not found" }, { status: 404 });
  return NextResponse.json({ owner: serialize(owner) });
}

// DELETE /api/owners/[id] — remove an owner account (admin only).
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await connectDB();
  const deleted = await Admin.findOneAndDelete({ _id: params.id, role: "OWNER" });
  if (!deleted) return NextResponse.json({ error: "Owner not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
