import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Slot from "@/models/Slot";
import { serialize } from "@/lib/serialize";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET /api/slots?courtId=&date=  → slots for a court on a date (sorted by time).
export async function GET(req: NextRequest) {
  await connectDB();
  const courtId = req.nextUrl.searchParams.get("courtId");
  const date = req.nextUrl.searchParams.get("date");
  if (!courtId) {
    return NextResponse.json({ error: "courtId is required" }, { status: 400 });
  }
  const query: Record<string, any> = { courtId };
  if (date) query.date = date;
  const slots = await Slot.find(query).sort({ date: 1, startTime: 1 }).lean();
  return NextResponse.json({ slots: serialize(slots) });
}

// POST /api/slots — create one or many slots. Owners are forced to their own
// court; platform admins must name a court in the payload.
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await connectDB();
  const body = await req.json();
  const items = Array.isArray(body) ? body : [body];
  const docs = [];
  for (const d of items) {
    const courtId = admin.role === "OWNER" ? admin.courtId : d.courtId;
    if (!courtId) {
      return NextResponse.json({ error: "courtId is required" }, { status: 400 });
    }
    docs.push({ ...d, courtId });
  }
  const created = await Slot.insertMany(docs);
  return NextResponse.json({ slots: serialize(created) }, { status: 201 });
}
