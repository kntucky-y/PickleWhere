import { NextResponse } from "next/server";
import { getCities } from "@/lib/data";

export const dynamic = "force-dynamic";

// GET /api/cities — distinct LGUs that currently have active courts.
export async function GET() {
  const cities = await getCities();
  return NextResponse.json({ cities });
}
