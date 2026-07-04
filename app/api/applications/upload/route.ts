import { NextRequest, NextResponse } from "next/server";
import { uploadDocument } from "@/lib/cloudinary";
import { enforceRateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const MAX_BYTES = 8 * 1024 * 1024; // 8MB

// POST /api/applications/upload { file: dataUri } → { url }
// Public (applicants aren't logged in). Accepts images and PDFs only.
export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, "app-upload", { limit: 20, windowSec: 600 });
  if (limited) return limited;

  const { file } = await req.json();
  if (typeof file !== "string" || !file.startsWith("data:")) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }
  const mime = file.slice(5, file.indexOf(";"));
  if (!/^image\//.test(mime) && mime !== "application/pdf") {
    return NextResponse.json({ error: "Only images or PDF files are allowed." }, { status: 415 });
  }
  // Rough size check from the base64 payload.
  const b64 = file.slice(file.indexOf(",") + 1);
  if ((b64.length * 3) / 4 > MAX_BYTES) {
    return NextResponse.json({ error: "File too large (max 8MB)." }, { status: 413 });
  }
  const url = await uploadDocument(file);
  return NextResponse.json({ url });
}
