import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/session";
import { getOwners, getArchivedOwners } from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { OwnerManager } from "@/components/admin/OwnerManager";

export const dynamic = "force-dynamic";

export default async function AdminOwnersPage() {
  const session = await getAdminSession();
  if (session!.user.role !== "ADMIN") redirect("/admin");

  const [owners, archivedOwners] = await Promise.all([getOwners(), getArchivedOwners()]);

  return (
    <AdminShell>
      <header>
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
          Onboarding
        </span>
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Court Owners</h1>
      </header>
      <OwnerManager initial={owners} archived={archivedOwners} />
    </AdminShell>
  );
}
