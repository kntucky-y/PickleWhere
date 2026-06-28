import { NextResponse } from "next/server";
import { getCities } from "@/lib/data";

// Run per request (no build-time DB dependency); the response is still cached at
// the edge via the Cache-Control header below.
export const dynamic = "force-dynamic";

// GET /api/cities — distinct LGUs that currently have active courts.
export async function GET() {
  const cities = await getCities();
  return NextResponse.json(
    { cities },
    { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
  );
}
