import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { isCloudinaryConfigured, isGroqConfigured, isMailgunConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  let db = "disconnected";
  let error: string | undefined;
  try {
    const conn = await connectDB();
    db = conn.connection.readyState === 1 ? "connected" : "connecting";
  } catch (e) {
    db = "error";
    error = e instanceof Error ? e.message : String(e);
  }

  return NextResponse.json({
    ok: db === "connected",
    db,
    error,
    integrations: {
      cloudinary: isCloudinaryConfigured ? "live" : "stub",
      mailgun: isMailgunConfigured ? "live" : "stub",
      // OpenFreeMap needs no key, so the map is always live.
      maps: "live",
      ai: isGroqConfigured ? "live" : "stub",
    },
    time: new Date().toISOString(),
  });
}
