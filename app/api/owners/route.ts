import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { serialize } from "@/lib/serialize";
import { requirePlatformAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/owners — list owners with their court (platform admin only).
// Owner *accounts* are created by owners themselves via the one-time invite link
// (see /api/owners/setup); admins only assign courts during application approval.
export async function GET() {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await connectDB();
  const owners = await User.find({ role: "OWNER", isArchived: { $ne: true } })
    .select("-passwordHash")
    .populate("courtId", "name slug")
    .sort({ createdAt: 1 })
    .lean();
  return NextResponse.json({ owners: serialize(owners) });
}
