import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/session";
import { getApplications, getArchivedApplications, getUnclaimedCourts } from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { ApplicationsInbox } from "@/components/admin/ApplicationsInbox";

export const dynamic = "force-dynamic";

export default async function AdminApplicationsPage() {
  const session = await getAdminSession();
  if (session!.user.role !== "ADMIN") redirect("/admin");

  const [applications, archived, unclaimedCourts] = await Promise.all([
    getApplications(),
    getArchivedApplications(),
    getUnclaimedCourts(),
  ]);

  return (
    <AdminShell>
      <header>
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Applications</h1>
      </header>
      <ApplicationsInbox initial={applications} archived={archived} unclaimedCourts={unclaimedCourts} />
    </AdminShell>
  );
}
