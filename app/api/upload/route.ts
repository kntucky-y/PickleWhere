import { NextRequest, NextResponse } from "next/server";
import { uploadImage } from "@/lib/cloudinary";
import { requireAdmin } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rateLimit";
import { apiHandler, parseJson, ApiError } from "@/lib/apiError";
import { logError } from "@/lib/logger";

export const dynamic = "force-dynamic";

// POST /api/upload { image: dataUri } → { url } (operator only).
export const POST = apiHandler(async (req: NextRequest) => {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limited = await enforceRateLimit(req, "upload", { limit: 60, windowSec: 600 }, admin.id);
  if (limited) return limited;

  const { image } = (await parseJson(req)) as { image?: string };
  if (!image) return NextResponse.json({ error: "No image provided" }, { status: 400 });

  let url: string;
  try {
    url = await uploadImage(image, "picklewhere/courts");
  } catch (err) {
    logError("court-image-upload", err, { adminId: admin.id });
    throw new ApiError(502, "Couldn't upload your image. Please try again.");
  }
  return NextResponse.json({ url });
});
