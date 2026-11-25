import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import PartnerApplication from "@/models/PartnerApplication";
import Court from "@/models/Court";
import User from "@/models/User";
import CourtUnit from "@/models/CourtUnit";
import { serialize } from "@/lib/serialize";
import { requirePlatformAdmin } from "@/lib/session";
import { createInviteToken } from "@/lib/invite";
import { env } from "@/lib/env";
import { logError } from "@/lib/logger";
import { sendOwnerInvite, sendApplicationRejected, sendOwnerCourtAdded } from "@/lib/mailgun";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  status: z.enum(["PENDING", "CONTACTED", "APPROVED", "REJECTED"]).optional(),
  // Approve: assign an existing unclaimed court OR create a fresh one from the application.
  courtId: z.string().optional(),
  createCourt: z.boolean().optional(),
  reason: z.string().optional(),
  // Restore a previously-archived application (soft delete is reversible).
  isArchived: z.boolean().optional(),
});

/** Unique slug from a venue name (append a short suffix on collision). */
async function uniqueSlug(name: string): Promise<string> {
  const base =
    name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "court";
  let slug = base;
  let n = 1;
  while (await Court.exists({ slug })) slug = `${base}-${++n}`;
  return slug;
}

/** Build a discovery court (not bookable yet) from an application's details. */
async function createCourtFromApplication(app: {
  venueName: string;
  city: string;
  address?: string;
  numberOfCourts?: number;
  contactName: string;
  email: string;
  phone: string;
}) {
  const court = await Court.create({
    name: app.venueName,
    slug: await uniqueSlug(app.venueName),
    address: app.address || app.city,
    city: app.city,
    municipality: app.city,
    // Owner refines the exact pin later in the Court Profile editor.
    coordinates: { lat: 10.3157, lng: 123.8854 },
    pricePerHour: 200,
    numberOfCourts: 1,
    contactName: app.contactName,
    contactEmail: app.email,
    contactPhone: app.phone,
    isBookable: false, // discovery until the owner finishes setup & opts in
    isActive: true,
  });
  await CourtUnit.create({
    courtId: court._id,
    label: "Court 1",
    surfaceType: court.surfaceType,
    isIndoor: court.isIndoor,
    pricing: { day: court.pricePerHour, night: court.pricePerHour, nightStart: 18 },
    isActive: true,
  });
  return court;
}

// PATCH /api/applications/[id] — move an application through the pipeline (admin only).
//   APPROVED → assign/create a court, generate a one-time owner invite, email it.
//   REJECTED → email the applicant.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
  }
  const { status, courtId, createCourt, reason, isArchived } = parsed.data;

  await connectDB();
  const application = await PartnerApplication.findById(id);
  if (!application) return NextResponse.json({ error: "Application not found" }, { status: 404 });

  // Restore (un-archive) — used by the "view archived" list.
  if (isArchived === false) {
    application.isArchived = false;
    application.archivedAt = undefined;
    await application.save();
    revalidatePath("/admin/applications");
    return NextResponse.json({ application: serialize(application.toObject()) });
  }

  if (!status) {
    return NextResponse.json({ error: "No action specified" }, { status: 400 });
  }

  if (status === "APPROVED") {
    if (application.onboardedAt) {
      return NextResponse.json({ error: "This owner has already completed setup." }, { status: 409 });
    }

    // Resolve the court to assign.
    let court;
    if (createCourt) {
      court = await createCourtFromApplication(application);
    } else if (courtId) {
      court = await Court.findById(courtId);
      if (!court) return NextResponse.json({ error: "Court not found" }, { status: 404 });
      if (court.adminId) {
        return NextResponse.json({ error: "That court already has an owner." }, { status: 409 });
      }
    } else {
      return NextResponse.json(
        { error: "Assign a court: pass courtId or createCourt." },
        { status: 400 }
      );
    }

    // An applicant who is ALREADY a court owner doesn't need a setup link —
    // they have an account and a password. Hand them the court directly and
    // tell them to switch to it, instead of making them "set up" a second time.
    const existingOwner = await User.findOne({
      email: application.email.toLowerCase(),
      role: "OWNER",
      isArchived: { $ne: true },
    });

    if (existingOwner) {
      court.adminId = existingOwner._id;
      await court.save();

      application.status = "APPROVED";
      application.courtId = court._id;
      // No invite token: nothing to set up, so nothing to expire or leak.
      application.inviteTokenHash = undefined;
      application.invitedAt = new Date();
      application.inviteExpiresAt = undefined;
      application.onboardedAt = new Date();
      application.status = "ONBOARDED";
      await application.save();

      const ownedCount = await Court.countDocuments({ adminId: existingOwner._id, isActive: true });
      sendOwnerCourtAdded({
        to: existingOwner.email,
        contactName: existingOwner.name,
        venueName: application.venueName,
        courtName: court.name,
        totalCourts: ownedCount,
        portalUrl: `${env.NEXTAUTH_URL}/admin`,
      }).catch((err) => logError("owner-court-added-email", err, { courtId: String(court._id) }));

      revalidatePath("/admin/applications");
      revalidatePath("/admin/owners");
      return NextResponse.json({
        application: serialize(application.toObject()),
        addedToExistingOwner: true,
      });
    }

    // Fresh single-use invite (also covers "resend" on an already-approved app).
    const { raw, hash, expiresAt } = createInviteToken();
    application.status = "APPROVED";
    application.courtId = court._id;
    application.inviteTokenHash = hash;
    application.invitedAt = new Date();
    application.inviteExpiresAt = expiresAt;
    await application.save();

    const setupUrl = `${env.NEXTAUTH_URL}/owner/setup?token=${raw}`;
    await sendOwnerInvite({
      to: application.email,
      contactName: application.contactName,
      venueName: application.venueName,
      courtName: court.name,
      setupUrl,
    });

    return NextResponse.json({ application: serialize(application.toObject()) });
  }

  if (status === "REJECTED") {
    application.status = "REJECTED";
    await application.save();
    await sendApplicationRejected({
      to: application.email,
      contactName: application.contactName,
      venueName: application.venueName,
      reason,
    });
    return NextResponse.json({ application: serialize(application.toObject()) });
  }

  // PENDING / CONTACTED — status-only, no email.
  application.status = status;
  await application.save();
  return NextResponse.json({ application: serialize(application.toObject()) });
}

// DELETE /api/applications/[id] — ARCHIVE an application (admin only).
// Soft delete: the application and its proof-of-ownership documents stay on
// file (they're the evidence a venue was vetted); it just leaves the inbox.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requirePlatformAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await connectDB();
  const archived = await PartnerApplication.findByIdAndUpdate(
    id,
    { isArchived: true, archivedAt: new Date() },
    { new: true }
  );
  if (!archived) return NextResponse.json({ error: "Application not found" }, { status: 404 });
  revalidatePath("/admin/applications");
  return NextResponse.json({ ok: true, archived: true });
}
