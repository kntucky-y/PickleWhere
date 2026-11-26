import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/session";
import { connectDB } from "@/lib/db";
import Court from "@/models/Court";
import { getPendingApplicationCount, getOwnedCourts } from "@/lib/data";
import { AdminSidebar } from "./AdminSidebar";

/** Server shell for all operator pages: guards the session and renders the sidebar. */
export async function AdminShell({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();
  if (!session?.user) redirect("/admin/login");
  // Players have no operator portal.
  if (session.user.userType !== "admin") redirect("/account");

  await connectDB();
  // Court owners manage a court; platform admins are not tied to one.
  const court = session.user.courtId
    ? await Court.findById(session.user.courtId).select("name").lean<{ name: string }>()
    : null;

  // An owner may hold several courts (ownership = Court.adminId). The sidebar
  // shows a switcher when there's more than one to choose from.
  const ownedCourts =
    session.user.role === "OWNER" ? await getOwnedCourts(session.user.id) : [];

  // Pending partner applications drive the sidebar badge (admins only).
  const pendingApplications =
    session.user.role === "ADMIN" ? await getPendingApplicationCount() : 0;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-surface-off-white">
      <AdminSidebar
        user={{
          name: session.user.name,
          // AdminShell already redirects players away, so role is ADMIN | OWNER here.
          role: session.user.role as "ADMIN" | "OWNER",
          courtName: court?.name,
          activeCourtId: session.user.courtId,
        }}
        ownedCourts={ownedCourts.map((c) => ({ _id: c._id, name: c.name, city: c.city }))}
        badges={{ applications: pendingApplications }}
      />
      {/* `clip`, not `hidden`: overflow-x:hidden turns <main> into a scroll
          container, which silently breaks position:sticky for anything inside
          (the Court Profile's section menu). clip clips the same way without it. */}
      <main className="flex-1 overflow-x-clip">
        <div className="max-w-container-max mx-auto p-margin-mobile md:p-margin-desktop flex flex-col gap-8">
          {children}
        </div>
      </main>
    </div>
  );
}
