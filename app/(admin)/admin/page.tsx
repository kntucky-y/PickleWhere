import Link from "next/link";
import { getAdminSession } from "@/lib/session";
import {
  getAdminStats,
  getPendingPayments,
  getCourtBookings,
  getPlatformStats,
  getAllCourts,
  getPendingApplicationCount,
} from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { AutoRefresh } from "@/components/shared/AutoRefresh";
import { Icon } from "@/components/shared/Icon";
import { formatDate, formatTime, peso, todayStr } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-surface-variant text-deep-ink",
  CONFIRMED: "bg-court-green-fixed text-white",
  CANCELLED: "bg-error-fixed text-white",
  COMPLETED: "bg-deep-ink-fixed text-pickle-volt",
};

export default async function AdminDashboard() {
  const session = await getAdminSession();
  if (session!.user.role === "ADMIN") return <PlatformDashboard />;

  const courtId = session!.user.courtId!;
  const today = todayStr();

  const [stats, pending, todayBookings] = await Promise.all([
    getAdminStats(courtId),
    getPendingPayments(courtId),
    getCourtBookings(courtId, { date: today }),
  ]);
  // First come, first served: show the earliest-placed booking first.
  pending.sort(
    (a, b) =>
      new Date(a.bookingId?.createdAt ?? 0).getTime() - new Date(b.bookingId?.createdAt ?? 0).getTime()
  );

  return (
    <AdminShell>
      <AutoRefresh />
      <header>
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
          Operations Overview
        </span>
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Dashboard</h1>
      </header>

      {/* Stat cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
        <StatCard label="Pending Payments" value={stats.pendingPayments} icon="payments" accentClass="text-clay-orange" />
        <StatCard label="Today's Bookings" value={stats.todayBookings} icon="pickleball" accentClass="text-court-green" />
        <StatCard label="Utilization" value={`${stats.utilization}%`} icon="analytics" highlight />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-start">
        {/* Payments awaiting verification — a summary only. Approving/rejecting
            now lives on the Bookings tab (verifying a payment confirms the
            booking), so this points there instead of duplicating the action. */}
        <section className="lg:col-span-8 flex flex-col gap-4">
          <div className="flex justify-between items-end border-b-2 border-court-green pb-2">
            <h2 className="font-headline-md text-headline-md text-deep-ink uppercase">Action Required: Payments</h2>
            {pending.length > 0 && (
              <span className="bg-clay-orange text-white font-label-bold text-label-bold uppercase rounded-full px-3 py-1">
                {pending.length} awaiting
              </span>
            )}
          </div>
          {pending.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-outline-variant p-10 text-center">
              <Icon name="task_alt" className="text-5xl text-court-green mb-2" />
              <p className="font-body-md text-on-surface-variant">All caught up — no payments to verify.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                {pending.map((p) => (
                  <div
                    key={p._id}
                    className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-headline-md text-[16px] text-deep-ink truncate">
                        {p.bookingId?.playerName ?? "—"}
                      </p>
                      <p className="font-body-md text-sm text-on-surface-variant truncate">
                        {p.bookingId?.bookingRef}
                        {p.bookingId?.date ? ` · ${formatDate(p.bookingId.date)}` : ""}
                        {p.bookingId?.startTime
                          ? ` · ${formatTime(p.bookingId.startTime)}–${formatTime(p.bookingId.endTime)}`
                          : ""}
                      </p>
                    </div>
                    <span className="font-headline-md text-[16px] text-court-green whitespace-nowrap">
                      {peso(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
              <Link
                href="/admin/bookings"
                className="inline-flex items-center justify-center gap-1 self-start font-button-text text-button-text uppercase rounded-full bg-court-green-fixed text-white px-5 py-2.5 shadow-hard-sm hover:bg-primary transition-colors"
              >
                Review &amp; verify in Bookings <Icon name="arrow_forward" className="text-base" />
              </Link>
            </>
          )}
        </section>

        {/* Today's bookings */}
        <section className="lg:col-span-4 flex flex-col gap-4">
          <h2 className="font-headline-md text-headline-md text-deep-ink uppercase border-b-2 border-court-green pb-2">
            Today&apos;s Bookings
          </h2>
          {todayBookings.length === 0 ? (
            <p className="font-body-md text-on-surface-variant rounded-2xl border-2 border-dashed border-outline-variant p-6 text-center">
              No bookings today yet.
            </p>
          ) : (
            todayBookings.map((b) => (
              <div key={b._id} className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <b className="font-headline-md text-[18px]">{formatTime(b.startTime)}</b>
                  <span className="font-body-md text-sm text-on-surface-variant">{b.playerName}</span>
                </div>
                <span className={`font-label-bold text-[10px] uppercase px-2.5 py-1 rounded-full ${STATUS_BADGE[b.status]}`}>
                  {b.status}
                </span>
              </div>
            ))
          )}
          <Link
            href="/admin/bookings"
            className="text-center font-button-text text-button-text uppercase rounded-full border border-deep-ink py-2 hover:bg-surface-container transition-colors"
          >
            View All Bookings
          </Link>
        </section>
      </div>
    </AdminShell>
  );
}

async function PlatformDashboard() {
  const [stats, courts, pendingApplications] = await Promise.all([
    getPlatformStats(),
    getAllCourts(),
    getPendingApplicationCount(),
  ]);

  // "Discovered" = visible on the platform (isActive); "Active" = accepting
  // bookings (isBookable).
  const byCity = courts.reduce<Record<string, number>>((acc, c) => {
    acc[c.city] = (acc[c.city] ?? 0) + 1;
    return acc;
  }, {});
  const maxCity = Math.max(1, ...Object.values(byCity));

  return (
    <AdminShell>
      <header>
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
          Platform Overview
        </span>
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Admin Dashboard</h1>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
        <StatCard label="Discovered" value={stats.totalCourts} icon="stadium" accentClass="text-court-green" />
        <StatCard label="Court Owners" value={stats.totalOwners} icon="group" accentClass="text-clay-orange" />
        <StatCard label="Total Bookings" value={stats.totalBookings} icon="event_note" highlight />
        <StatCard label="Active" value={stats.bookableCourts} icon="pickleball" accentClass="text-court-green" />
        <StatCard label="Pending Payments" value={stats.pendingPayments} icon="payments" accentClass="text-clay-orange" />
        <Link href="/admin/applications" className="block">
          <StatCard label="Pending Applications" value={pendingApplications} icon="inbox" accentClass="text-clay-orange" />
        </Link>
      </section>

      {/* Analytics — lives here at the bottom of the dashboard, not a separate tab. */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6">
        <h2 className="font-headline-md text-headline-md text-deep-ink uppercase border-b-2 border-court-green pb-2 mb-6">
          Courts by City
        </h2>
        <div className="space-y-3">
          {Object.entries(byCity)
            .sort((a, b) => b[1] - a[1])
            .map(([city, count]) => (
              <div key={city} className="flex items-center gap-3">
                <span className="w-40 font-label-bold text-label-bold uppercase text-deep-ink">{city}</span>
                <div className="flex-1 bg-surface-variant rounded-full h-6 overflow-hidden">
                  <div
                    className="bg-pickle-volt h-full rounded-full"
                    style={{ width: `${(count / maxCity) * 100}%` }}
                  />
                </div>
                <span className="font-headline-md text-[16px] text-deep-ink w-8 text-right">{count}</span>
              </div>
            ))}
        </div>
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
  // Highlight cards sit on the fixed lime, so their text must use the
  // non-flipping ink — the flipping `text-deep-ink` turns near-white in dark
  // mode and washes out against the lime.
  const accent = highlight ? "text-deep-ink-fixed" : accentClass;
  return (
    <div className={`border border-outline-variant rounded-2xl shadow-hard p-6 flex flex-col justify-between min-h-[150px] relative overflow-hidden hover:-translate-y-1 transition-transform ${highlight ? "bg-pickle-volt" : "bg-surface-container-lowest"}`}>
      <div className="absolute top-2 right-2">
        <Icon name={icon} className={accent} fill />
      </div>
      <h2 className={`font-label-bold text-label-bold uppercase tracking-widest ${accent}`}>{label}</h2>
      <div className={`font-display-lg text-display-lg leading-none ${highlight ? "text-deep-ink-fixed" : "text-deep-ink"}`}>{value}</div>
    </div>
  );
}
