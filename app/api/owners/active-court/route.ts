import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Court from "@/models/Court";
import User from "@/models/User";
import { requireAdmin } from "@/lib/session";
import { apiHandler, parseJson } from "@/lib/apiError";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/owners/active-court { courtId } — an owner with several courts
 * picks which one they're managing.
 *
 * This only *remembers* the choice on the User; the session's `courtId` (which
 * actually scopes every operator query) is refreshed by the client calling
 * `useSession().update({ courtId })`, and the jwt callback re-checks ownership
 * independently. Both sides verify, so neither is a single point of failure.
 */
export const PATCH = apiHandler(async (req: NextRequest) => {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (admin.role !== "OWNER") {
    return NextResponse.json(
      { error: "Only a court owner switches courts." },
      { status: 403 }
    );
  }

  const { courtId } = (await parseJson(req)) as { courtId?: string };
  if (!courtId) return NextResponse.json({ error: "courtId is required" }, { status: 400 });

  await connectDB();
  // Ownership is Court.adminId — the client's claim is never trusted.
  const owns = await Court.exists({ _id: courtId, adminId: admin.id, isActive: true });
  if (!owns) {
    return NextResponse.json({ error: "You don't manage that court." }, { status: 403 });
  }

  await User.findByIdAndUpdate(admin.id, { courtId });
  return NextResponse.json({ ok: true, courtId });
});
