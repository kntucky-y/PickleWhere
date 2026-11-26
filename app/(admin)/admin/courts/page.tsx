import { getAdminSession } from "@/lib/session";
import { connectDB } from "@/lib/db";
import Court from "@/models/Court";
import { serialize } from "@/lib/serialize";
import { CourtDTO } from "@/types";
import { getAllCourts, getCourtUnits } from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { CourtProfileEditor } from "@/components/admin/CourtProfileEditor";
import { CourtsAdminList } from "@/components/admin/CourtsAdminList";
import { UnitsManager } from "@/components/admin/UnitsManager";

export const dynamic = "force-dynamic";

export default async function AdminCourtPage() {
  const session = await getAdminSession();

  // Platform admin → manage every court. Owner → edit their single court.
  if (session!.user.role === "ADMIN") {
    const courts = await getAllCourts();
    return (
      <AdminShell>
        <header>
          <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
            Platform Management
          </span>
          <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Courts</h1>
        </header>
        <CourtsAdminList initial={courts} />
      </AdminShell>
    );
  }

  await connectDB();
  const court = serialize<CourtDTO>(await Court.findById(session!.user.courtId).lean());
  const units = await getCourtUnits(court._id);

  return (
    <AdminShell>
      <header>
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
          Manage Listing
        </span>
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Court Profile Editor</h1>
      </header>
      <CourtProfileEditor court={court} />
      <UnitsManager
        courtId={court._id}
        initial={units}
        defaults={{ surfaceType: court.surfaceType, isIndoor: court.isIndoor, pricePerHour: court.pricePerHour }}
      />
    </AdminShell>
  );
}
