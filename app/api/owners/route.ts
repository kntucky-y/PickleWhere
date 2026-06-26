import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Admin from "@/models/Admin";
import Court from "@/models/Court";
import { serialize } from "@/lib/serialize";
import { requirePlatformAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  courtId: z.string().min(1),
});

// GET /api/owners — list owners with their court (platform admin only).
export async function GET() {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await connectDB();
  const owners = await Admin.find({ role: "OWNER" })
    .select("-passwordHash")
    .populate("courtId", "name slug")
    .sort({ createdAt: 1 })
    .lean();
  return NextResponse.json({ owners: serialize(owners) });
}

// POST /api/owners — create a court-owner account and link it to a court.
export async function POST(req: NextRequest) {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  await connectDB();

  const court = await Court.findById(parsed.data.courtId);
  if (!court) return NextResponse.json({ error: "Court not found" }, { status: 404 });
  // Don't silently take over a court that already has an owner.
  if (court.adminId) {
    return NextResponse.json({ error: "That court already has an owner." }, { status: 409 });
  }

  const exists = await Admin.findOne({ email: parsed.data.email.toLowerCase() });
  if (exists) return NextResponse.json({ error: "Email already in use" }, { status: 409 });

  const created = await Admin.create({
    courtId: court._id,
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    role: "OWNER",
    passwordHash: await bcrypt.hash(parsed.data.password, 10),
  });

  // Claim the court for this owner. Their session reads courtId at login, so
  // they get access on sign-in — even if the listing was discovery-only.
  court.adminId = created._id;
  await court.save();

  const obj = created.toObject();
  delete (obj as any).passwordHash;
  return NextResponse.json({ owner: serialize(obj) }, { status: 201 });
}
