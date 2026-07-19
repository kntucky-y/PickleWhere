import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Blackout from "@/models/Blackout";
import CourtUnit from "@/models/CourtUnit";
import { serialize } from "@/lib/serialize";
import { requireAdmin, canAccessCourt } from "@/lib/session";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  unitId: z.string().min(1),
  date: z.string().min(8),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  reason: z.string().optional(),
});

// GET /api/blackouts?unitId=&date=  — list a unit's blackouts (operator only).
export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  const unitId = req.nextUrl.searchParams.get("unitId");
  const date = req.nextUrl.searchParams.get("date");
  if (!unitId) return NextResponse.json({ error: "unitId is required" }, { status: 400 });
  const unit = await CourtUnit.findById(unitId).select("courtId").lean<{ courtId: unknown }>();
  if (!unit || !canAccessCourt(admin, String(unit.courtId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const query: Record<string, any> = { unitId };
  if (date) query.date = date;
  // Archived (reopened) blackouts are history, not current closures.
  const blackouts = await Blackout.find({ ...query, isActive: { $ne: false } })
    .sort({ date: 1, startTime: 1 })
    .lean();
  return NextResponse.json({ blackouts: serialize(blackouts) });
}

// POST /api/blackouts — close a time range for a unit (operator of that court).
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  await connectDB();
  const unit = await CourtUnit.findById(parsed.data.unitId).select("courtId").lean<{ courtId: unknown }>();
  if (!unit) return NextResponse.json({ error: "Court not found" }, { status: 404 });
  if (!canAccessCourt(admin, String(unit.courtId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const blackout = await Blackout.create({ ...parsed.data, courtId: unit.courtId });
  return NextResponse.json({ blackout: serialize(blackout) }, { status: 201 });
}
