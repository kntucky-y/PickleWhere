import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getAdminSession } from "@/lib/session";
import { connectDB } from "@/lib/db";
import Court from "@/models/Court";
import { serialize } from "@/lib/serialize";
import { CourtDTO } from "@/types";
import { getCourtUnits } from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { CourtProfileEditor } from "@/components/admin/CourtProfileEditor";
import { UnitsManager } from "@/components/admin/UnitsManager";
import { Icon } from "@/components/shared/Icon";

export const dynamic = "force-dynamic";

export default async function AdminEditCourtPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getAdminSession();
  if (session!.user.role !== "ADMIN") redirect("/admin");

  await connectDB();
  const raw = await Court.findById(id).lean();
  if (!raw) notFound();
  const court = serialize<CourtDTO>(raw);
  const units = await getCourtUnits(court._id);

  return (
    <AdminShell>
      <header>
        <Link
          href="/admin/courts"
          className="inline-flex items-center gap-2 text-on-surface-variant hover:text-court-green transition-colors font-label-bold text-label-bold uppercase mb-2"
        >
          <Icon name="arrow_back" className="text-lg" /> All Courts
        </Link>
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">{court.name}</h1>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1">
          Edit profile, courts &amp; payment methods.
        </p>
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
