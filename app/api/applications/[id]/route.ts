import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import PartnerApplication from "@/models/PartnerApplication";
import { serialize } from "@/lib/serialize";
import { requirePlatformAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  status: z.enum(["PENDING", "CONTACTED", "APPROVED", "REJECTED"]),
});

// PATCH /api/applications/[id] — move an application through the pipeline (admin only).
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  await connectDB();
  const application = await PartnerApplication.findByIdAndUpdate(
    params.id,
    { status: parsed.data.status },
    { new: true }
  ).lean();
  if (!application) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  return NextResponse.json({ application: serialize(application) });
}

// DELETE /api/applications/[id] — remove an application (admin only).
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await connectDB();
  const deleted = await PartnerApplication.findByIdAndDelete(params.id);
  if (!deleted) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
