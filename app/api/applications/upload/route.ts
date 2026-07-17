import { NextRequest, NextResponse } from "next/server";
import { uploadPrivate } from "@/lib/cloudinary";
import { enforceRateLimit } from "@/lib/rateLimit";
import { apiHandler, parseJson, ApiError } from "@/lib/apiError";
import { logError } from "@/lib/logger";

export const dynamic = "force-dynamic";

const MAX_BYTES = 8 * 1024 * 1024; // 8MB

// POST /api/applications/upload { file: dataUri } → { id }
// Public (applicants aren't logged in). Accepts images and PDFs only.
// Returns a private asset id, not a URL: proof-of-ownership documents (IDs,
// permits) must not be readable by anyone holding the link. The applicant
// previews the file locally; only an admin gets a signed URL for it.
export const POST = apiHandler(async (req: NextRequest) => {
  const limited = await enforceRateLimit(req, "app-upload", { limit: 20, windowSec: 600 });
  if (limited) return limited;

  const { file } = (await parseJson(req)) as { file?: string };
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
  let id: string;
  try {
    id = await uploadPrivate(file);
  } catch (err) {
    logError("application-upload", err);
    throw new ApiError(502, "Couldn't upload your document. Please try again.");
  }
  return NextResponse.json({ id });
});
