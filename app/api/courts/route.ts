import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { connectDB } from "@/lib/db";
import Court from "@/models/Court";
import CourtUnit from "@/models/CourtUnit";
import { serialize } from "@/lib/serialize";
import { requirePlatformAdmin } from "@/lib/session";
import { escapeRegExp } from "@/lib/utils";

// Run per request (no build-time DB dependency). POST is admin-gated.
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
  const price: Record<string, number> = {};
  if (minPrice && Number.isFinite(Number(minPrice))) price.$gte = Number(minPrice);
  if (maxPrice && Number.isFinite(Number(maxPrice))) price.$lte = Number(maxPrice);
  if (Object.keys(price).length) query.pricePerHour = price;

  const q = sp.get("q");
  if (q) {
    // Escape + cap the user input so it can't inject a catastrophic regex (ReDoS).
    const safe = escapeRegExp(q.slice(0, 80));
    query.$or = [
      { name: { $regex: safe, $options: "i" } },
      { city: { $regex: safe, $options: "i" } },
      { municipality: { $regex: safe, $options: "i" } },
      { address: { $regex: safe, $options: "i" } },
    ];
  }

  let courts = serialize<any[]>(await Court.find(query).lean());

  // Distance annotation + radius filter + distance sort when a point is given.
  const lat = sp.get("lat");
  const lng = sp.get("lng");
  const origin =
    lat && lng && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
      ? { lat: Number(lat), lng: Number(lng) }
      : null;
  if (origin) {
    courts = courts.map((c) => ({
      ...c,
      distanceKm: Math.round(distanceKm(origin, c.coordinates) * 10) / 10,
    }));
    const radius = sp.get("radius");
    if (radius && Number.isFinite(Number(radius))) courts = courts.filter((c) => c.distanceKm <= Number(radius));
  }

  const sort = sp.get("sort") || (origin ? "distance" : "rating");
  courts.sort((a, b) => {
    if (sort === "distance" && origin) return (a.distanceKm ?? 0) - (b.distanceKm ?? 0);
    if (sort === "price") return a.pricePerHour - b.pricePerHour;
    if (sort === "price-desc") return b.pricePerHour - a.pricePerHour;
    return b.rating - a.rating;
  });

  // Deliberately NOT CDN-cached. This feeds the Find Courts cards, whose
  // Book Now / View Details button is driven by isBookable — and a shared cache
  // keyed only by the query string can't be purged when an owner flips that, so
  // s-maxage=120 + stale-while-revalidate=600 left an unbookable court showing
  // "Book Now" for up to ~12 minutes. Functions run in sin1 beside Atlas, so
  // this is one in-region indexed query.
  return NextResponse.json({ courts, count: courts.length });
}

// POST /api/courts — create a court (platform admin only).
export async function POST(req: NextRequest) {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await connectDB();
  const raw = await req.json();

  // Allow-list the writable fields (no mass assignment of e.g. rating/reviewCount).
  const ALLOWED = [
    "name", "slug", "description", "address", "city", "municipality", "coordinates",
    "pricePerHour", "surfaceType", "isIndoor", "operatingHours", "amenities", "photos",
    "contactName", "contactPhone", "contactEmail", "gcashNumber", "gcashName",
    "paymentMethods", "isBookable", "adminId", "isActive",
  ] as const;
  const body: Record<string, unknown> = {};
  for (const k of ALLOWED) if (raw[k] !== undefined) body[k] = raw[k];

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
  // Surface the new court on the public list + admin views right away.
  revalidatePath("/courts");
  revalidatePath("/");
  revalidatePath("/admin/courts");
  return NextResponse.json({ court: serialize(court) }, { status: 201 });
}
