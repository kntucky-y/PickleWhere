import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Court from "@/models/Court";
import { serialize } from "@/lib/serialize";
import { requireAdmin, requirePlatformAdmin, canAccessCourt } from "@/lib/session";

// Run per request (no build-time DB dependency); GET responses are CDN-cached
// via Cache-Control. PATCH/DELETE are admin-gated, never cached.
export const dynamic = "force-dynamic";

/** Resolve a court by Mongo _id or by slug. */
async function findCourt(idOrSlug: string) {
  const byId = mongoose.isValidObjectId(idOrSlug)
    ? await Court.findById(idOrSlug).lean()
    : null;
  return byId ?? (await Court.findOne({ slug: idOrSlug }).lean());
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  await connectDB();
  const court = await findCourt(params.id);
  if (!court) return NextResponse.json({ error: "Court not found" }, { status: 404 });
  return NextResponse.json(
    { court: serialize(court) },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  const target = await Court.findById(params.id).select("_id").lean<{ _id: unknown }>();
  if (!target) return NextResponse.json({ error: "Court not found" }, { status: 404 });
  // Platform admins may edit any court; owners only their own.
  if (!canAccessCourt(admin, params.id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const court = await Court.findByIdAndUpdate(params.id, body, {
    new: true,
    runValidators: true,
  }).lean();
  if (!court) return NextResponse.json({ error: "Court not found" }, { status: 404 });
  return NextResponse.json({ court: serialize(court) });
}

// Soft delete — sets isActive: false. Platform admins only.
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await connectDB();
  const court = await Court.findByIdAndUpdate(
    params.id,
    { isActive: false },
    { new: true }
  ).lean();
  if (!court) return NextResponse.json({ error: "Court not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
