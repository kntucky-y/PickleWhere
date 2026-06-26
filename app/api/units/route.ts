import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import CourtUnit from "@/models/CourtUnit";
import { serialize } from "@/lib/serialize";
import { requireAdmin, canAccessCourt } from "@/lib/session";
import { syncCourtCount } from "@/lib/units";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  courtId: z.string().min(1),
  label: z.string().min(1),
  surfaceType: z.enum(["hard", "wood", "synthetic", "concrete", "acrylic"]).default("hard"),
  isIndoor: z.boolean().default(false),
  pricing: z.object({
    day: z.number().min(0),
    night: z.number().min(0),
    nightStart: z.number().int().min(0).max(23).default(18),
  }),
});

// GET /api/units?courtId= — public list of a venue's individual courts.
export async function GET(req: NextRequest) {
  await connectDB();
  const courtId = req.nextUrl.searchParams.get("courtId");
  if (!courtId) return NextResponse.json({ error: "courtId is required" }, { status: 400 });
  const units = await CourtUnit.find({ courtId, isActive: true }).sort({ label: 1 }).lean();
  return NextResponse.json({ units: serialize(units) });
}

// POST /api/units — add an individual court to a venue (owner of that venue / admin).
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  if (!canAccessCourt(admin, parsed.data.courtId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  await connectDB();
  const unit = await CourtUnit.create({ ...parsed.data, isActive: true });
  await syncCourtCount(parsed.data.courtId);
  return NextResponse.json({ unit: serialize(unit) }, { status: 201 });
}
