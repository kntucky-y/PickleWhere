import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/session";
import { connectDB } from "@/lib/db";
import Court from "@/models/Court";
import { serialize } from "@/lib/serialize";
import { CourtDTO } from "@/types";
import { getCourtUnits } from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { AvailabilityManager } from "@/components/admin/AvailabilityManager";

export const dynamic = "force-dynamic";

export default async function AdminSlotsPage() {
  const session = await getAdminSession();
  // Availability is a per-court page — platform admins manage courts elsewhere.
  if (session!.user.role !== "OWNER") redirect("/admin/courts");
  await connectDB();
  const court = serialize<CourtDTO>(await Court.findById(session!.user.courtId).lean());
  const units = await getCourtUnits(court._id);

  return (
    <AdminShell>
      <header>
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
          Schedule
        </span>
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Availability</h1>
      </header>
      <AvailabilityManager
        units={units}
        open={court.operatingHours.open}
        close={court.operatingHours.close}
      />
    </AdminShell>
  );
}
