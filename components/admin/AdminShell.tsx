import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/session";
import { connectDB } from "@/lib/db";
import Court from "@/models/Court";
import { AdminSidebar } from "./AdminSidebar";

/** Server shell for all operator pages: guards the session and renders the sidebar. */
export async function AdminShell({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();
  if (!session?.user) redirect("/admin/login");

  await connectDB();
  const court = await Court.findById(session.user.courtId).select("name").lean<{ name: string }>();

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-surface-off-white">
      <AdminSidebar
        user={{ name: session.user.name, role: session.user.role, courtName: court?.name }}
      />
      <main className="flex-1 overflow-x-hidden">
        <div className="max-w-container-max mx-auto p-margin-mobile md:p-margin-desktop flex flex-col gap-8">
          {children}
        </div>
      </main>
    </div>
  );
}
