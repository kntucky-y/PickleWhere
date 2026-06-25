import { NextRequest, NextResponse } from "next/server";
import { uploadImage } from "@/lib/cloudinary";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

// POST /api/upload { image: dataUri } → { url } (operator only).
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { image } = await req.json();
  if (!image) return NextResponse.json({ error: "No image provided" }, { status: 400 });

  const url = await uploadImage(image, "picklewhere/courts");
  return NextResponse.json({ url });
}
