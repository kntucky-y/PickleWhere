import { getAdminSession } from "@/lib/session";
import { getCourtPayments, getAllPayments } from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { AutoRefresh } from "@/components/shared/AutoRefresh";
import { PaymentsTable } from "@/components/admin/PaymentsTable";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const session = await getAdminSession();
  const isPlatformAdmin = session!.user.role === "ADMIN";
  const payments = isPlatformAdmin
    ? await getAllPayments()
    : await getCourtPayments(session!.user.courtId!);

  return (
    <AdminShell>
      <AutoRefresh />
      <header>
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
          Payment History
        </span>
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Payments</h1>
        <p className="font-body-md text-body-md text-on-surface-variant mt-2 max-w-2xl">
          A record of every payment for your court. To approve or reject a pending payment, open
          the <b>Bookings</b> tab — verifying a payment there confirms the booking.
        </p>
      </header>

      <PaymentsTable initial={payments} showCourt={isPlatformAdmin} />
    </AdminShell>
  );
}
