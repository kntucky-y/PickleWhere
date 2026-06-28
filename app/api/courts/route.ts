import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Court from "@/models/Court";
import CourtUnit from "@/models/CourtUnit";
import { serialize } from "@/lib/serialize";
import { requirePlatformAdmin } from "@/lib/session";

// Run per request (no build-time DB dependency); GET responses are still
// CDN-cached via the Cache-Control header. POST is admin-gated, never cached.
export const dynamic = "force-dynamic";

/** Haversine distance in km. */
function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// GET /api/courts — list active courts with optional filters.
//   ?q= &city= &isIndoor= &maxPrice= &minPrice= &lat=&lng=&radius= &sort=
export async function GET(req: NextRequest) {
  await connectDB();
  const sp = req.nextUrl.searchParams;

  const query: Record<string, any> = { isActive: true };
  const city = sp.get("city");
  if (city && city !== "All Metro Cebu") query.city = city;

  const isIndoor = sp.get("isIndoor");
  if (isIndoor === "true") query.isIndoor = true;
  if (isIndoor === "false") query.isIndoor = false;

  const maxPrice = sp.get("maxPrice");
  const minPrice = sp.get("minPrice");
  if (maxPrice || minPrice) {
    query.pricePerHour = {};
    if (minPrice) query.pricePerHour.$gte = Number(minPrice);
    if (maxPrice) query.pricePerHour.$lte = Number(maxPrice);
  }

  const q = sp.get("q");
  if (q) {
    query.$or = [
      { name: { $regex: q, $options: "i" } },
      { city: { $regex: q, $options: "i" } },
      { municipality: { $regex: q, $options: "i" } },
      { address: { $regex: q, $options: "i" } },
    ];
  }

  let courts = serialize<any[]>(await Court.find(query).lean());

  // Distance annotation + radius filter + distance sort when a point is given.
  const lat = sp.get("lat");
  const lng = sp.get("lng");
  const origin = lat && lng ? { lat: Number(lat), lng: Number(lng) } : null;
  if (origin) {
    courts = courts.map((c) => ({
      ...c,
      distanceKm: Math.round(distanceKm(origin, c.coordinates) * 10) / 10,
    }));
    const radius = sp.get("radius");
    if (radius) courts = courts.filter((c) => c.distanceKm <= Number(radius));
  }

  const sort = sp.get("sort") || (origin ? "distance" : "rating");
  courts.sort((a, b) => {
    if (sort === "distance" && origin) return (a.distanceKm ?? 0) - (b.distanceKm ?? 0);
    if (sort === "price") return a.pricePerHour - b.pricePerHour;
    if (sort === "price-desc") return b.pricePerHour - a.pricePerHour;
    return b.rating - a.rating;
  });

  return NextResponse.json(
    { courts, count: courts.length },
    { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } }
  );
}

// POST /api/courts — create a court (platform admin only).
export async function POST(req: NextRequest) {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await connectDB();
  const body = await req.json();
  if (!body.slug && body.name) {
    body.slug = String(body.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }
  // A venue needs at least one playing court, so create a default "Court 1"
  // from the chosen type/price (otherwise type would be stuck at the schema
  // default and the court couldn't take bookings).
  body.numberOfCourts = 1;
  const court = await Court.create(body);
  await CourtUnit.create({
    courtId: court._id,
    label: "Court 1",
    surfaceType: court.surfaceType,
    isIndoor: court.isIndoor,
    pricing: { day: court.pricePerHour, night: court.pricePerHour, nightStart: 18 },
    isActive: true,
  });
  return NextResponse.json({ court: serialize(court) }, { status: 201 });
}
