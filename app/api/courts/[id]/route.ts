import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Court from "@/models/Court";
import CourtUnit from "@/models/CourtUnit";
import { serialize } from "@/lib/serialize";
import { requireAdmin, requirePlatformAdmin, canAccessCourt } from "@/lib/session";

// Run per request (no build-time DB dependency). PATCH/DELETE are admin-gated,
// never cached.
export const dynamic = "force-dynamic";

/** Purge every surface that renders a court's bookability/details.
 *  The detail page is prerendered + ISR'd (revalidate=60) and would otherwise
 *  keep showing a stale "Book Now" after an owner flips isBookable. Unlike a
 *  route handler's CDN Cache-Control, a page's ISR entry IS purged by
 *  revalidatePath — verified by toggling isBookable against a prod build. */
function revalidateCourt(slug?: string) {
  if (slug) revalidatePath(`/courts/${slug}`);
  revalidatePath("/courts");
  revalidatePath("/");
  revalidatePath("/admin/courts");
}

/** Resolve a court by Mongo _id or by slug. */
async function findCourt(idOrSlug: string) {
  const byId = mongoose.isValidObjectId(idOrSlug)
    ? await Court.findById(idOrSlug).lean()
    : null;
  return byId ?? (await Court.findOne({ slug: idOrSlug }).lean());
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await connectDB();
  const court = await findCourt(id);
  if (!court) return NextResponse.json({ error: "Court not found" }, { status: 404 });

  // Price RANGE across the venue's active units (day + night rates), so the
  // compare view can show e.g. ₱300–₱400 instead of a single "from" price.
  const units = await CourtUnit.find({ courtId: (court as { _id: unknown })._id, isActive: true })
    .select("pricing")
    .lean<{ pricing?: { day?: number; night?: number } }[]>();
  const rates = units
    .flatMap((u) => [u.pricing?.day, u.pricing?.night])
    .filter((v): v is number => typeof v === "number" && v > 0);
  const priceMin = rates.length ? Math.min(...rates) : (court as { pricePerHour: number }).pricePerHour;
  const priceMax = rates.length ? Math.max(...rates) : (court as { pricePerHour: number }).pricePerHour;

  // Not CDN-cached: /saved and the compare modal render Book Now off this, and a
  // shared cache can't be purged when an owner flips isBookable.
  return NextResponse.json({ court: { ...serialize(court), priceMin, priceMax } });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  const target = await Court.findById(id).select("_id").lean<{ _id: unknown }>();
  if (!target) return NextResponse.json({ error: "Court not found" }, { status: 404 });
  // Platform admins may edit any court; owners only their own.
  if (!canAccessCourt(admin, id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  // Allow-list the writable fields — never take the raw body. Otherwise an owner
  // could set `rating`/`reviewCount` (a derived cache — fake a 5.0), reassign
  // `adminId` (ownership is set only by the owner-setup flow), or change `slug`.
  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const ALLOWED = [
    "name", "description", "address", "city", "municipality", "coordinates",
    "pricePerHour", "surfaceType", "isIndoor", "operatingHours", "amenities", "photos",
    "contactName", "contactPhone", "contactEmail", "gcashNumber", "gcashName",
    "paymentMethods", "isBookable", "isActive",
  ] as const;
  const body: Record<string, unknown> = {};
  for (const k of ALLOWED) if (raw[k] !== undefined) body[k] = raw[k];

  const court = await Court.findByIdAndUpdate(id, body, {
    new: true,
    runValidators: true,
  }).lean<{ slug?: string }>();
  if (!court) return NextResponse.json({ error: "Court not found" }, { status: 404 });
  revalidateCourt(court.slug);
  return NextResponse.json({ court: serialize(court) });
}

// Soft delete — sets isActive: false. Platform admins only.
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await connectDB();
  const court = await Court.findByIdAndUpdate(
    id,
    { isActive: false },
    { new: true }
  ).lean<{ slug?: string }>();
  if (!court) return NextResponse.json({ error: "Court not found" }, { status: 404 });
  revalidateCourt(court.slug);
  return NextResponse.json({ ok: true });
}
