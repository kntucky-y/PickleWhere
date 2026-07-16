import { getAdminSession } from "@/lib/session";
import { getCourtPayments, getAllPayments } from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { AutoRefresh } from "@/components/shared/AutoRefresh";
import { PaymentVerifyCard } from "@/components/admin/PaymentVerifyCard";
import { Icon } from "@/components/shared/Icon";
import { peso, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const BADGE: Record<string, string> = {
  PENDING: "bg-surface-variant text-deep-ink",
  VERIFIED: "bg-court-green-fixed text-white",
  REJECTED: "bg-error-fixed text-white",
};

export default async function AdminPaymentsPage() {
  const session = await getAdminSession();
  const payments =
    session!.user.role === "ADMIN"
      ? await getAllPayments()
      : await getCourtPayments(session!.user.courtId!);
  // First come, first served: verify the earliest-placed booking first.
  const pending = payments
    .filter((p) => p.status === "PENDING")
    .sort(
      (a, b) =>
        new Date(a.bookingId?.createdAt ?? 0).getTime() - new Date(b.bookingId?.createdAt ?? 0).getTime()
    );
  const history = payments.filter((p) => p.status !== "PENDING");
  // Platform admins monitor payments across courts but don't verify them — that
  // is the court owner's responsibility.
  const canProcess = session!.user.role === "OWNER";

  return (
    <AdminShell>
      <AutoRefresh />
      <header>
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
          GCash Verification
        </span>
        <h1 className="font-headline-lg text-headline-lg text-deep-ink uppercase">Payments</h1>
      </header>

      <section className="flex flex-col gap-6">
        <h2 className="font-headline-md text-headline-md uppercase border-b-4 border-deep-ink pb-2">
          Awaiting Verification ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <div className="border-2 border-dashed border-outline p-10 text-center">
            <Icon name="task_alt" className="text-5xl text-court-green mb-2" />
            <p className="font-body-md text-on-surface-variant">No payments awaiting verification.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {pending.map((p) => (
              <PaymentVerifyCard key={p._id} payment={p} canProcess={canProcess} />
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-headline-md text-headline-md uppercase border-b-4 border-deep-ink pb-2">History</h2>
        {history.length === 0 ? (
          <p className="font-body-md text-on-surface-variant">No past payments yet.</p>
        ) : (
          <div className="border-2 border-deep-ink overflow-x-auto">
            <table className="w-full border-collapse min-w-[640px]">
              <thead className="bg-deep-ink-fixed text-white">
                <tr>
                  {["Player", "Booking", "GCash Ref", "Amount", "Date", "Status"].map((h) => (
                    <th key={h} className="p-3 text-left font-label-bold text-label-bold uppercase border-r border-white/10">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((p) => (
                  <tr key={p._id} className="border-t-2 border-deep-ink font-body-md text-body-md">
                    <td className="p-3 font-bold">{p.bookingId?.playerName ?? "—"}</td>
                    <td className="p-3">{p.bookingId?.bookingRef ?? "—"}</td>
                    <td className="p-3">{p.gcashRef}</td>
                    <td className="p-3">{peso(p.amount)}</td>
                    <td className="p-3">{formatDate(String(p.createdAt).slice(0, 10))}</td>
                    <td className="p-3">
                      <span className={`font-label-bold text-[10px] uppercase px-2 py-1 border border-deep-ink ${BADGE[p.status]}`}>
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminShell>
  );
}
