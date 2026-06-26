import Link from "next/link";
import { getAdminSession } from "@/lib/session";
import {
  getAdminStats,
  getPendingPayments,
  getCourtBookings,
  getPlatformStats,
} from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { PaymentVerifyCard } from "@/components/admin/PaymentVerifyCard";
import { Icon } from "@/components/shared/Icon";
import { formatTime, peso } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-surface-variant text-deep-ink",
  CONFIRMED: "bg-court-green text-white",
  CANCELLED: "bg-error text-white",
  COMPLETED: "bg-deep-ink text-pickle-volt",
};

export default async function AdminDashboard() {
  const session = await getAdminSession();
  if (session!.user.role === "ADMIN") return <PlatformDashboard />;

  const courtId = session!.user.courtId!;
  const today = new Date().toISOString().slice(0, 10);

  const [stats, pending, todayBookings] = await Promise.all([
    getAdminStats(courtId),
    getPendingPayments(courtId),
    getCourtBookings(courtId, { date: today }),
  ]);

  return (
    <AdminShell>
      <header>
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
          Operations Overview
        </span>
        <h1 className="font-headline-lg text-headline-lg text-deep-ink uppercase">Dashboard</h1>
      </header>

      {/* Stat cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
        <StatCard label="Pending Payments" value={stats.pendingPayments} icon="payments" accentClass="text-clay-orange" />
        <StatCard label="Today's Bookings" value={stats.todayBookings} icon="sports_tennis" accentClass="text-court-green" />
        <StatCard label="Utilization" value={`${stats.utilization}%`} icon="analytics" highlight />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-start">
        {/* Payment verifications */}
        <section className="lg:col-span-8 flex flex-col gap-6">
          <div className="flex justify-between items-end border-b-4 border-deep-ink pb-2">
            <h2 className="font-headline-md text-headline-md text-deep-ink uppercase">Action Required: Payments</h2>
            {pending.length > 0 && (
              <span className="bg-clay-orange text-white font-label-bold text-label-bold uppercase px-3 py-1 border-2 border-deep-ink">
                {pending.length} awaiting
              </span>
            )}
          </div>
          {pending.length === 0 ? (
            <div className="border-2 border-dashed border-outline p-10 text-center">
              <Icon name="task_alt" className="text-5xl text-court-green mb-2" />
              <p className="font-body-md text-on-surface-variant">All caught up — no payments to verify.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {pending.map((p) => (
                <PaymentVerifyCard key={p._id} payment={p} />
              ))}
            </div>
          )}
        </section>

        {/* Today's bookings */}
        <section className="lg:col-span-4 flex flex-col gap-4">
          <h2 className="font-headline-md text-headline-md text-deep-ink uppercase border-b-4 border-deep-ink pb-2">
            Today&apos;s Bookings
          </h2>
          {todayBookings.length === 0 ? (
            <p className="font-body-md text-on-surface-variant border-2 border-dashed border-outline p-6 text-center">
              No bookings today yet.
            </p>
          ) : (
            todayBookings.map((b) => (
              <div key={b._id} className="bg-surface border-2 border-deep-ink p-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <b className="font-headline-md text-[18px]">{formatTime(b.startTime)}</b>
                  <span className="font-body-md text-sm text-on-surface-variant">{b.playerName}</span>
                </div>
                <span className={`font-label-bold text-[10px] uppercase px-2 py-1 border border-deep-ink ${STATUS_BADGE[b.status]}`}>
                  {b.status}
                </span>
              </div>
            ))
          )}
          <Link
            href="/admin/bookings"
            className="text-center font-button-text text-button-text uppercase border-2 border-deep-ink py-2 hover:bg-surface-container transition-colors"
          >
            View All Bookings
          </Link>
        </section>
      </div>
    </AdminShell>
  );
}

async function PlatformDashboard() {
  const stats = await getPlatformStats();
  return (
    <AdminShell>
      <header>
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
          Platform Overview
        </span>
        <h1 className="font-headline-lg text-headline-lg text-deep-ink uppercase">Admin Dashboard</h1>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
        <StatCard label="Active Courts" value={stats.totalCourts} icon="stadium" accentClass="text-court-green" />
        <StatCard label="Court Owners" value={stats.totalOwners} icon="group" accentClass="text-clay-orange" />
        <StatCard label="Total Bookings" value={stats.totalBookings} icon="event_note" highlight />
        <StatCard label="Bookable Courts" value={stats.bookableCourts} icon="sports_tennis" accentClass="text-court-green" />
        <StatCard label="Pending Payments" value={stats.pendingPayments} icon="payments" accentClass="text-clay-orange" />
        <StatCard label="Verified Revenue" value={peso(stats.revenue)} icon="payments" highlight />
      </section>

      <section className="flex flex-wrap gap-4">
        <Link
          href="/admin/courts"
          className="font-button-text text-button-text uppercase border-2 border-deep-ink px-6 py-3 hover:bg-pickle-volt transition-colors"
        >
          Manage Courts
        </Link>
        <Link
          href="/admin/owners"
          className="font-button-text text-button-text uppercase border-2 border-deep-ink px-6 py-3 hover:bg-pickle-volt transition-colors"
        >
          Manage Owners
        </Link>
        <Link
          href="/admin/applications"
          className="font-button-text text-button-text uppercase border-2 border-deep-ink px-6 py-3 hover:bg-pickle-volt transition-colors"
        >
          Review Applications
        </Link>
        <Link
          href="/admin/analytics"
          className="font-button-text text-button-text uppercase border-2 border-deep-ink px-6 py-3 hover:bg-pickle-volt transition-colors"
        >
          View Analytics
        </Link>
      </section>
    </AdminShell>
  );
}

function StatCard({
  label,
  value,
  icon,
  accentClass = "text-deep-ink",
  highlight,
}: {
  label: string;
  value: string | number;
  icon: string;
  accentClass?: string;
  highlight?: boolean;
}) {
  const accent = highlight ? "text-deep-ink" : accentClass;
  return (
    <div className={`border-2 border-deep-ink p-6 flex flex-col justify-between min-h-[150px] relative overflow-hidden hover:-translate-y-1 transition-transform ${highlight ? "bg-pickle-volt" : "bg-surface"}`}>
      <div className="absolute top-2 right-2">
        <Icon name={icon} className={accent} fill />
      </div>
      <h2 className={`font-label-bold text-label-bold uppercase tracking-widest ${accent}`}>{label}</h2>
      <div className="font-display-lg text-display-lg text-deep-ink leading-none">{value}</div>
    </div>
  );
}
