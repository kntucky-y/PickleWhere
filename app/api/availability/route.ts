import { NextRequest, NextResponse } from "next/server";
import { getUnitAvailability } from "@/lib/availability";
import { serialize } from "@/lib/serialize";
import { apiHandler } from "@/lib/apiError";

export const dynamic = "force-dynamic";

// GET /api/availability?unitId=&date=  → virtual hourly slots for a court on a
// date (derived from operating hours minus bookings + blackouts).
export const GET = apiHandler(async (req: NextRequest) => {
  const unitId = req.nextUrl.searchParams.get("unitId");
  const date = req.nextUrl.searchParams.get("date");
  if (!unitId || !date) {
    return NextResponse.json({ error: "unitId and date are required" }, { status: 400 });
  }
  const slots = await getUnitAvailability(unitId, date);
  return NextResponse.json({ slots: serialize(slots) });
});
