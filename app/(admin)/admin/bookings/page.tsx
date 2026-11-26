import { getAdminSession } from "@/lib/session";
import { getCourtBookings, getAllBookings } from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { AutoRefresh } from "@/components/shared/AutoRefresh";
import { BookingsTable } from "@/components/admin/BookingsTable";

export const dynamic = "force-dynamic";

export default async function AdminBookingsPage() {
  const session = await getAdminSession();
  const bookings =
    session!.user.role === "ADMIN"
      ? await getAllBookings()
      : await getCourtBookings(session!.user.courtId!);

  return (
    <AdminShell>
      <AutoRefresh />
      <header>
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Bookings</h1>
      </header>
      <BookingsTable initial={bookings} canProcess={session!.user.role === "OWNER"} />
    </AdminShell>
  );
}
