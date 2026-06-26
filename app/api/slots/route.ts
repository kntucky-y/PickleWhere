import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Slot from "@/models/Slot";
import CourtUnit from "@/models/CourtUnit";
import { serialize } from "@/lib/serialize";
import { requireAdmin, canAccessCourt } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/slots?courtId=&date=  → slots for a court on a date (sorted by time).
export async function GET(req: NextRequest) {
  await connectDB();
  const courtId = req.nextUrl.searchParams.get("courtId");
  const unitId = req.nextUrl.searchParams.get("unitId");
  const date = req.nextUrl.searchParams.get("date");
  if (!courtId && !unitId) {
    return NextResponse.json({ error: "courtId or unitId is required" }, { status: 400 });
  }
  const query: Record<string, any> = {};
  if (courtId) query.courtId = courtId;
  if (unitId) query.unitId = unitId;
  if (date) query.date = date;
  const slots = await Slot.find(query).sort({ date: 1, startTime: 1 }).lean();
  return NextResponse.json({ slots: serialize(slots) });
}

// POST /api/slots — create one or many slots for an individual court (unit).
// Each slot must name its unitId; ownership is derived from the unit's venue.
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();
  const body = await req.json();
  const items = Array.isArray(body) ? body : [body];
  const docs = [];
  // Cache unit→court lookups so a 12-hour batch hits the DB once.
  const unitCourt = new Map<string, string>();
  for (const d of items) {
    if (!d.unitId) {
      return NextResponse.json({ error: "unitId is required" }, { status: 400 });
    }
    let courtId = unitCourt.get(String(d.unitId));
    if (!courtId) {
      const unit = await CourtUnit.findById(d.unitId).select("courtId").lean<{ courtId: unknown }>();
      if (!unit) return NextResponse.json({ error: "Court unit not found" }, { status: 404 });
      courtId = String(unit.courtId);
      unitCourt.set(String(d.unitId), courtId);
    }
    if (!canAccessCourt(admin, courtId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    docs.push({ ...d, courtId, unitId: d.unitId });
  }
  const created = await Slot.insertMany(docs);
  return NextResponse.json({ slots: serialize(created) }, { status: 201 });
}
