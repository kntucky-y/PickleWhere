import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/session";
import { AdminShell } from "@/components/admin/AdminShell";
import { StaffManager } from "@/components/admin/StaffManager";

export const dynamic = "force-dynamic";

export default async function AdminStaffPage() {
  const session = await getAdminSession();
  if (session!.user.role !== "OWNER") redirect("/admin");

  return (
    <AdminShell>
      <header>
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
          Owner Tools
        </span>
        <h1 className="font-headline-lg text-headline-lg text-deep-ink uppercase">Staff Accounts</h1>
      </header>
      <StaffManager currentUserId={session!.user.id} />
    </AdminShell>
  );
}
