import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import PartnerApplication from "@/models/PartnerApplication";
import { serialize } from "@/lib/serialize";
import { requirePlatformAdmin } from "@/lib/session";
import { sendPartnerApplicationAlert, sendPartnerApplicationAck } from "@/lib/mailgun";
import { phoneSchema } from "@/lib/validation";
import { enforceRateLimit } from "@/lib/rateLimit";
import { apiHandler, parseJson } from "@/lib/apiError";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  venueName: z.string().min(2, "Enter your venue name"),
  contactName: z.string().min(2, "Enter your name"),
  email: z.string().email("Enter a valid email"),
  phone: phoneSchema,
  city: z.string().min(2, "Enter your city"),
  address: z.string().min(5, "Enter your venue address"),
  numberOfCourts: z.coerce.number().int().positive().optional(),
  message: z.string().optional(),
  documents: z.array(z.string().url()).min(1, "Attach at least one proof document").max(3),
});

// POST /api/applications — a court owner applies to join (public, no login).
export const POST = apiHandler(async (req: NextRequest) => {
  const limited = await enforceRateLimit(req, "application", { limit: 5, windowSec: 3600 });
  if (limited) return limited;

  await connectDB();
  const parsed = createSchema.safeParse(await parseJson(req));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;
  const application = await PartnerApplication.create(data);

  // Notify the team and acknowledge the applicant (no-ops if Mailgun is stubbed).
  await Promise.allSettled([
    sendPartnerApplicationAlert(data),
    sendPartnerApplicationAck({ to: data.email, contactName: data.contactName, venueName: data.venueName }),
  ]);

  return NextResponse.json({ application: serialize(application) }, { status: 201 });
});

// GET /api/applications — review queue (platform admin only).
export const GET = apiHandler(async (req: NextRequest) => {
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await connectDB();
  const status = req.nextUrl.searchParams.get("status");
  const query: Record<string, any> = {};
  if (status) query.status = status;
  const applications = await PartnerApplication.find({ ...query, isArchived: { $ne: true } })
    .sort({ createdAt: -1 })
    .lean();
  return NextResponse.json({ applications: serialize(applications) });
});
