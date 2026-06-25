import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import Admin from "@/models/Admin";
import { serialize } from "@/lib/serialize";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(["OWNER", "STAFF"]).default("STAFF"),
});

// GET /api/staff — list accounts for the operator's court (OWNER only).
export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (admin.role !== "OWNER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await connectDB();
  const staff = await Admin.find({ courtId: admin.courtId })
    .select("-passwordHash")
    .sort({ createdAt: 1 })
    .lean();
  return NextResponse.json({ staff: serialize(staff) });
}

// POST /api/staff — create a staff/owner account for this court (OWNER only).
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (admin.role !== "OWNER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  await connectDB();
  const exists = await Admin.findOne({ email: parsed.data.email.toLowerCase() });
  if (exists) return NextResponse.json({ error: "Email already in use" }, { status: 409 });

  const created = await Admin.create({
    courtId: admin.courtId,
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    role: parsed.data.role,
    passwordHash: await bcrypt.hash(parsed.data.password, 10),
  });
  const obj = created.toObject();
  delete (obj as any).passwordHash;
  return NextResponse.json({ staff: serialize(obj) }, { status: 201 });
}
